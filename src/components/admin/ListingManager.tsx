import { useEffect, useMemo, useState } from 'react';
import { Copy, ExternalLink, Loader2, ShieldAlert } from 'lucide-react';
import {
  supabase,
  supabaseConfigured,
} from '@/lib/supabase';
import {
  LISTING_STATUSES,
  LISTING_STATUS_LABELS,
  slugifyListing,
  type ListingStatus,
  type PublicListing,
} from '@/lib/listings';
import type { RequestRow } from '@/lib/supabase';

const TYPE_LABELS: Record<PublicListing['request_type'], string> = {
  export: 'درخواست کوتاژ صادراتی',
  import: 'درخواست کوتاژ وارداتی',
};

const PRICE_TYPES = ['fixed', 'indicative', 'negotiable'] as const;

const STATUS_STYLES: Record<ListingStatus, string> = {
  draft: 'bg-slate-100 text-slate-700 border-slate-200',
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  completed: 'bg-blue-50 text-blue-700 border-blue-200',
  expired: 'bg-amber-50 text-amber-700 border-amber-200',
  rejected: 'bg-red-50 text-red-700 border-red-200',
};

interface DraftState {
  requestId: string;
  id: string | null;
  listingCode: string;
  slug: string;
  requestType: PublicListing['request_type'];
  productName: string;
  quantity: string;
  unit: string;
  price: string;
  currency: string;
  priceBasis: string;
  priceType: '' | (typeof PRICE_TYPES)[number];
  originCountry: string;
  destinationCountry: string;
  paymentTerms: string;
  description: string;
  isIndexable: boolean;
  status: ListingStatus;
}

function draftFromRequest(row: RequestRow): DraftState {
  const p = row.payload ?? {};
  const isExport = row.request_type === 'seller';
  return {
    requestId: row.id,
    id: null,
    listingCode: '',
    slug: '',
    requestType: isExport ? 'export' : 'import',
    productName: typeof p.productName === 'string' ? p.productName : '',
    quantity: '',
    unit: '',
    price: '',
    currency: '',
    priceBasis: '',
    priceType: '',
    originCountry: !isExport && typeof p.counterpartCountry === 'string' ? p.counterpartCountry : '',
    destinationCountry: isExport && typeof p.counterpartCountry === 'string' ? p.counterpartCountry : '',
    paymentTerms: typeof p.incoterm === 'string' ? p.incoterm : '',
    description: typeof p.description === 'string' ? p.description : '',
    isIndexable: false,
    status: 'draft',
  };
}

function draftFromListing(l: PublicListing): DraftState {
  return {
    requestId: l.request_id,
    id: l.id,
    listingCode: l.listing_code,
    slug: l.slug,
    requestType: l.request_type,
    productName: l.product_name,
    quantity: l.quantity === null ? '' : String(l.quantity),
    unit: l.unit ?? '',
    price: l.price === null ? '' : String(l.price),
    currency: l.currency ?? '',
    priceBasis: l.price_basis ?? '',
    priceType: l.price_type ?? '',
    originCountry: l.origin_country ?? '',
    destinationCountry: l.destination_country ?? '',
    paymentTerms: l.payment_terms ?? '',
    description: l.description ?? '',
    isIndexable: l.is_indexable,
    status: l.status,
  };
}

/** Strips empty strings to null so unused public fields are never rendered as empty text. */
function toRow(d: DraftState) {
  const num = (v: string) => (v.trim() === '' ? null : Number(v.replace(/[^\d.-]/g, '')));
  return {
    request_id: d.requestId,
    listing_code: d.listingCode.trim(),
    slug: d.slug.trim(),
    request_type: d.requestType,
    product_name: d.productName.trim(),
    quantity: num(d.quantity),
    unit: d.unit.trim() || null,
    price: num(d.price),
    currency: d.currency.trim() || null,
    price_basis: d.priceBasis.trim() || null,
    price_type: d.priceType === '' ? null : d.priceType,
    origin_country: d.originCountry.trim() || null,
    destination_country: d.destinationCountry.trim() || null,
    payment_terms: d.paymentTerms.trim() || null,
    description: d.description.trim() || null,
    is_indexable: d.isIndexable,
    status: d.status,
  };
}

interface ListingManagerProps {
  requests: RequestRow[];
  onListingSaved: () => void;
}

export default function ListingManager({ requests, onListingSaved }: ListingManagerProps) {
  const [listings, setListings] = useState<PublicListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftState | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    if (!supabaseConfigured) {
      setLoadError('اتصال به سامانه پیکربندی نشده است.');
      setLoading(false);
      return;
    }
    supabase
      .from('public_listings')
      .select('*')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (error) setLoadError('خواندن آگهی‌های عمومی ناموفق بود. دسترسی مدیریتی را بررسی کنید.');
        else setListings(data ?? []);
        setLoading(false);
      });
  }, []);

  const listingByRequest = useMemo(() => {
    const map = new Map<string, PublicListing>();
    for (const l of listings) map.set(l.request_id, l);
    return map;
  }, [listings]);

  async function saveDraft() {
    if (!draft) return;
    setSaving(true);
    setSaveError(null);
    const row = toRow(draft);
    if (!row.product_name || !row.listing_code || !row.slug) {
      setSaveError('نام کالا، کد آگهی و نشانی اینترنتی الزامی است.');
      setSaving(false);
      return;
    }
    const { error } = draft.id
      ? await supabase.from('public_listings').update(row).eq('id', draft.id)
      : await supabase.from('public_listings').insert(row);
    if (error) {
      setSaveError('ذخیره ناموفق بود. کد آگهی و نشانی باید یکتا باشند.');
    } else {
      setDraft(null);
      onListingSaved();
      const { data } = await supabase.from('public_listings').select('*').order('created_at', { ascending: false });
      if (data) setListings(data);
    }
    setSaving(false);
  }

  async function setListingStatus(l: PublicListing, status: ListingStatus) {
    const patch: Record<string, unknown> = { status };
    if (status === 'active') patch.published_at = l.published_at ?? new Date().toISOString();
    await supabase.from('public_listings').update(patch).eq('id', l.id);
    setListings((prev) => prev.map((x) => (x.id === l.id ? { ...x, ...patch } as PublicListing : x)));
  }

  async function deleteListing(l: PublicListing) {
    await supabase.from('public_listings').delete().eq('id', l.id);
    setListings((prev) => prev.filter((x) => x.id !== l.id));
    onListingSaved();
  }

  function startDraftFromRequest(row: RequestRow) {
    const base = draftFromRequest(row);
    // Codes follow the private request code so admins can trace them side by side.
    base.listingCode = row.request_code;
    base.slug = slugifyListing(base.productName || row.request_code);
    setDraft(base);
  }

  if (loading) {
    return (
      <div className="py-16 text-center">
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-navy-700" aria-hidden="true" />
      </div>
    );
  }

  if (loadError) {
    return (
      <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700" role="alert">{loadError}</p>
    );
  }

  const requestsWithoutListing = requests.filter((r) => !listingByRequest.has(r.id));

  return (
    <div className="space-y-8">
      {/* Draft / edit form */}
      {draft && (
        <div className="rounded-3xl border border-navy-100 bg-white p-6 shadow-sm md:p-8">
          <h3 className="text-lg font-bold text-navy-900">
            {draft.id ? 'ویرایش آگهی عمومی' : 'ایجاد آگهی عمومی جدید'}
          </h3>
          <p className="mt-2 text-sm leading-7 text-muted-foreground">
            فقط فیلدهایی که در این فرم پر می‌کنید عمومی می‌شوند. اطلاعات تماس متقاضی هرگز به آگهی منتقل نمی‌شود.
          </p>

          <div className="mt-6 grid gap-5 md:grid-cols-2">
            <div>
              <label htmlFor="d-code" className="mb-2 block text-sm font-semibold">کد آگهی <span className="text-red-500">*</span></label>
              <input id="d-code" dir="ltr" value={draft.listingCode}
                onChange={(e) => setDraft({ ...draft, listingCode: e.target.value })}
                className="latin-nums w-full rounded-lg border border-input px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/15" />
            </div>
            <div>
              <label htmlFor="d-slug" className="mb-2 block text-sm font-semibold">نشانی صفحه (slug) <span className="text-red-500">*</span></label>
              <input id="d-slug" dir="ltr" value={draft.slug}
                onChange={(e) => setDraft({ ...draft, slug: e.target.value })}
                className="latin-nums w-full rounded-lg border border-input px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/15" />
              <p className="mt-1 text-xs text-muted-foreground">آدرس نهایی: /requests/{draft.slug || '…'}</p>
            </div>
            <div>
              <label htmlFor="d-type" className="mb-2 block text-sm font-semibold">نوع درخواست</label>
              <select id="d-type" value={draft.requestType}
                onChange={(e) => setDraft({ ...draft, requestType: e.target.value as PublicListing['request_type'] })}
                className="w-full rounded-lg border border-input px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/15">
                <option value="export">{TYPE_LABELS.export}</option>
                <option value="import">{TYPE_LABELS.import}</option>
              </select>
            </div>
            <div>
              <label htmlFor="d-product" className="mb-2 block text-sm font-semibold">نام کالا <span className="text-red-500">*</span></label>
              <input id="d-product" value={draft.productName}
                onChange={(e) => setDraft({ ...draft, productName: e.target.value })}
                className="w-full rounded-lg border border-input px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/15" />
            </div>
            <div>
              <label htmlFor="d-qty" className="mb-2 block text-sm font-semibold">تعداد / حجم</label>
              <input id="d-qty" value={draft.quantity} onChange={(e) => setDraft({ ...draft, quantity: e.target.value })}
                className="w-full rounded-lg border border-input px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/15" />
            </div>
            <div>
              <label htmlFor="d-unit" className="mb-2 block text-sm font-semibold">واحد</label>
              <input id="d-unit" value={draft.unit} onChange={(e) => setDraft({ ...draft, unit: e.target.value })}
                className="w-full rounded-lg border border-input px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/15" />
            </div>
            <div>
              <label htmlFor="d-price" className="mb-2 block text-sm font-semibold">قیمت <span className="font-normal text-muted-foreground">(اختیاری)</span></label>
              <input id="d-price" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })}
                className="w-full rounded-lg border border-input px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/15" />
            </div>
            <div>
              <label htmlFor="d-currency" className="mb-2 block text-sm font-semibold">واحد پول</label>
              <input id="d-currency" value={draft.currency} onChange={(e) => setDraft({ ...draft, currency: e.target.value })}
                className="w-full rounded-lg border border-input px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/15" />
            </div>
            <div>
              <label htmlFor="d-basis" className="mb-2 block text-sm font-semibold">مبنای قیمت</label>
              <input id="d-basis" value={draft.priceBasis} onChange={(e) => setDraft({ ...draft, priceBasis: e.target.value })}
                className="w-full rounded-lg border border-input px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/15" />
            </div>
            <div>
              <label htmlFor="d-ptype" className="mb-2 block text-sm font-semibold">نوع قیمت</label>
              <select id="d-ptype" value={draft.priceType}
                onChange={(e) => setDraft({ ...draft, priceType: e.target.value as DraftState['priceType'] })}
                className="w-full rounded-lg border border-input px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/15">
                <option value="">—</option>
                <option value="fixed">قیمت قطعی</option>
                <option value="indicative">قیمت تقریبی (قطعی نیست)</option>
                <option value="negotiable">قیمت قابل مذاکره</option>
              </select>
            </div>
            <div>
              <label htmlFor="d-origin" className="mb-2 block text-sm font-semibold">کشور مبدأ</label>
              <input id="d-origin" value={draft.originCountry} onChange={(e) => setDraft({ ...draft, originCountry: e.target.value })}
                className="w-full rounded-lg border border-input px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/15" />
            </div>
            <div>
              <label htmlFor="d-dest" className="mb-2 block text-sm font-semibold">کشور مقصد</label>
              <input id="d-dest" value={draft.destinationCountry} onChange={(e) => setDraft({ ...draft, destinationCountry: e.target.value })}
                className="w-full rounded-lg border border-input px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/15" />
            </div>
            <div className="md:col-span-2">
              <label htmlFor="d-pay" className="mb-2 block text-sm font-semibold">شرایط پرداخت</label>
              <input id="d-pay" value={draft.paymentTerms} onChange={(e) => setDraft({ ...draft, paymentTerms: e.target.value })}
                className="w-full rounded-lg border border-input px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/15" />
            </div>
            <div className="md:col-span-2">
              <label htmlFor="d-desc" className="mb-2 block text-sm font-semibold">توضیحات عمومی</label>
              <textarea id="d-desc" rows={4} value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                className="w-full rounded-lg border border-input px-4 py-2.5 text-sm leading-7 outline-none focus:ring-2 focus:ring-primary/15" />
            </div>
            <div className="md:col-span-2">
              <label className="flex cursor-pointer items-center gap-3 text-sm">
                <input type="checkbox" checked={draft.isIndexable}
                  onChange={(e) => setDraft({ ...draft, isIndexable: e.target.checked })}
                  className="h-5 w-5 rounded border-input accent-navy-800" />
                این آگهی برای موتورهای جستجو قابل فهرست باشد (پس از انتشار)
              </label>
            </div>
            <div>
              <label htmlFor="d-status" className="mb-2 block text-sm font-semibold">وضعیت</label>
              <select id="d-status" value={draft.status}
                onChange={(e) => setDraft({ ...draft, status: e.target.value as ListingStatus })}
                className="w-full rounded-lg border border-input px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/15">
                {LISTING_STATUSES.map((s) => (
                  <option key={s} value={s}>{LISTING_STATUS_LABELS[s]}</option>
                ))}
              </select>
            </div>
          </div>

          {saveError && (
            <p className="mt-4 flex items-center gap-2 rounded-lg bg-red-50 px-4 py-3 text-sm font-semibold text-red-700" role="alert">
              <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              {saveError}
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-navy-100 pt-5">
            <p className="text-xs leading-6 text-muted-foreground">
              پس از انتشار، آگهی در صفحه درخواست‌های منتشرشده نمایش داده می‌شود.
            </p>
            <div className="flex gap-3">
              <button type="button" onClick={() => setDraft(null)}
                className="rounded-xl border border-navy-200 px-5 py-2.5 text-sm font-bold text-navy-800 transition hover:bg-navy-50">
                انصراف
              </button>
              <button type="button" onClick={saveDraft} disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-navy-800 px-6 py-2.5 text-sm font-bold text-white transition hover:bg-navy-700 disabled:opacity-70">
                {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                ذخیره
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Requests ready for a listing */}
      <div className="overflow-x-auto rounded-2xl border border-navy-100 bg-white shadow-sm">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-navy-100 bg-navy-50/60 text-right text-xs text-navy-800">
              <th className="px-5 py-4 font-bold">کد پیگیری</th>
              <th className="px-5 py-4 font-bold">کالا</th>
              <th className="px-5 py-4 font-bold">نوع</th>
              <th className="px-5 py-4 font-bold">آگهی عمومی</th>
              <th className="px-5 py-4 font-bold">اقدام</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-navy-50">
            {requests.length === 0 ? (
              <tr><td colSpan={5} className="px-5 py-10 text-center text-muted-foreground">هنوز درخواستی ثبت نشده است.</td></tr>
            ) : requestsWithoutListing.length === 0 ? (
              <tr><td colSpan={5} className="px-5 py-10 text-center text-muted-foreground">برای همه درخواست‌ها آگهی عمومی ایجاد شده است.</td></tr>
            ) : (
              requestsWithoutListing.map((r) => (
                <tr key={r.id} className="transition hover:bg-navy-50/50">
                  <td className="px-5 py-4"><code className="latin-nums font-bold text-navy-900" dir="ltr">{r.request_code}</code></td>
                  <td className="px-5 py-4 font-semibold text-foreground/85">
                    {typeof r.payload?.productName === 'string' ? r.payload.productName : '—'}
                  </td>
                  <td className="px-5 py-4">{r.request_type === 'seller' ? 'کوتاژ صادراتی' : 'کوتاژ وارداتی'}</td>
                  <td className="px-5 py-4 text-xs text-muted-foreground">بدون آگهی</td>
                  <td className="px-5 py-4">
                    <button type="button" onClick={() => startDraftFromRequest(r)}
                      className="rounded-lg bg-gold-500 px-3 py-1.5 text-xs font-bold text-navy-950 transition hover:bg-gold-400">
                      ایجاد آگهی
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Existing listings */}
      {listings.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-navy-100 bg-white shadow-sm">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="border-b border-navy-100 bg-navy-50/60 text-right text-xs text-navy-800">
                <th className="px-5 py-4 font-bold">کد آگهی</th>
                <th className="px-5 py-4 font-bold">کالا</th>
                <th className="px-5 py-4 font-bold">وضعیت</th>
                <th className="px-5 py-4 font-bold">فهرست‌پذیر</th>
                <th className="px-5 py-4 font-bold">اقدام‌ها</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-50">
              {listings.map((l) => (
                <tr key={l.id} className="transition hover:bg-navy-50/50">
                  <td className="px-5 py-4"><code className="latin-nums font-bold text-navy-900" dir="ltr">{l.listing_code}</code></td>
                  <td className="px-5 py-4 font-semibold text-foreground/85">{l.product_name}</td>
                  <td className="px-5 py-4">
                    <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold ${STATUS_STYLES[l.status]}`}>
                      {LISTING_STATUS_LABELS[l.status]}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-xs">{l.is_indexable ? 'بله' : 'خیر'}</td>
                  <td className="px-5 py-4">
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => setDraft(draftFromListing(l))}
                        className="rounded-lg border border-navy-200 px-3 py-1.5 text-xs font-bold text-navy-800 transition hover:bg-navy-50">
                        ویرایش
                      </button>
                      {l.status !== 'active' ? (
                        <button type="button" onClick={() => setListingStatus(l, 'active')}
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-500">
                          انتشار
                        </button>
                      ) : (
                        <button type="button" onClick={() => setListingStatus(l, 'draft')}
                          className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-amber-400">
                          لغو انتشار
                        </button>
                      )}
                      <a href={`/requests/${l.slug}`} target="_blank" rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-navy-200 px-3 py-1.5 text-xs font-bold text-navy-800 transition hover:bg-navy-50">
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        پیش‌نمایش
                      </a>
                      <button type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(`${window.location.origin}/requests/${l.slug}`);
                          setCopied(l.id);
                          setTimeout(() => setCopied(null), 1500);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-navy-200 px-3 py-1.5 text-xs font-bold text-navy-800 transition hover:bg-navy-50">
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        {copied === l.id ? 'کپی شد' : 'کپی نشانی'}
                      </button>
                      <button type="button" onClick={() => deleteListing(l)}
                        className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-bold text-red-600 transition hover:bg-red-50">
                        حذف
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
