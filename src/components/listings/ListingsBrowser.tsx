
import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { supabase, supabaseConfigured } from '@/lib/supabase';
import {
  PRICE_TYPE_LABELS,
  type PublicListing,
} from '@/lib/listings';

const TYPE_OPTIONS = [
  { value: 'all', label: 'همه انواع' },
  { value: 'export', label: 'درخواست کوتاژ صادراتی' },
  { value: 'import', label: 'درخواست کوتاژ وارداتی' },
] as const;

function formatDate(iso: string): string {
  if (!iso) return 'نامشخص';

  return new Date(iso).toLocaleDateString('fa-IR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function formatNumber(value: string | number): string {
  const number = Number(value);

  if (!Number.isFinite(number)) return String(value);

  return number.toLocaleString('fa-IR', {
    maximumFractionDigits: 4,
  });
}

interface Props {
  listings: PublicListing[];
}

export default function ListingsBrowser({ listings }: Props) {
  const [items, setItems] = useState<PublicListing[]>(listings);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [typeFilter, setTypeFilter] =
    useState<'all' | 'export' | 'import'>('all');

  const [product, setProduct] = useState('');
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [currency, setCurrency] = useState('all');
  const [activeOnly, setActiveOnly] = useState(true);
  const [visible, setVisible] = useState(12);

  async function refreshListings() {
    setRefreshing(true);
    setLoading(true);
    setLoadError('');

    if (!supabaseConfigured) {
      setLoadError('اتصال Supabase پیکربندی نشده است.');
      setLoading(false);
      setRefreshing(false);
      return;
    }

    const { data, error } = await supabase
      .from('public_listings')
      .select(
        'id, request_id, listing_code, slug, request_type, product_name, quantity, unit, price, currency, price_basis, price_type, origin_country, destination_country, payment_terms, description, status, is_indexable, published_at, updated_at, created_at'
      )
      .eq('status', 'active')
      .order('published_at', { ascending: false })
      .range(0, 199);

    if (error) {
      console.error('Public listings error:', error);
      setLoadError(error.message);
    } else {
      setItems((data ?? []) as PublicListing[]);
    }

    setLoading(false);
    setRefreshing(false);
  }

  useEffect(() => {
    let cancelled = false;

    async function initialLoad() {
      setRefreshing(true);
      setLoading(true);
      setLoadError('');

      if (!supabaseConfigured) {
        if (!cancelled) {
          setLoadError('اتصال Supabase پیکربندی نشده است.');
          setLoading(false);
          setRefreshing(false);
        }
        return;
      }

      const { data, error } = await supabase
        .from('public_listings')
        .select(
          'id, request_id, listing_code, slug, request_type, product_name, quantity, unit, price, currency, price_basis, price_type, origin_country, destination_country, payment_terms, description, status, is_indexable, published_at, updated_at, created_at'
        )
        .eq('status', 'active')
        .order('published_at', { ascending: false })
        .range(0, 199);

      if (cancelled) return;

      if (error) {
        console.error('Public listings error:', error);
        setLoadError(error.message);
      } else {
        setItems((data ?? []) as PublicListing[]);
      }

      setLoading(false);
      setRefreshing(false);
    }

    initialLoad();

    return () => {
      cancelled = true;
    };
  }, []);

  const currencies = useMemo(() => {
    const set = new Set<string>();

    for (const listing of items) {
      if (listing.currency) set.add(listing.currency);
    }

    return ['all', ...Array.from(set)];
  }, [items]);

  const filtered = useMemo(() => {
    const query = product.trim().toLowerCase();

    return items.filter((listing) => {
      if (
        typeFilter !== 'all' &&
        listing.request_type !== typeFilter
      ) {
        return false;
      }

      if (
        origin.trim() &&
        !(listing.origin_country ?? '').includes(origin.trim())
      ) {
        return false;
      }

      if (
        destination.trim() &&
        !(listing.destination_country ?? '').includes(destination.trim())
      ) {
        return false;
      }

      if (
        currency !== 'all' &&
        listing.currency !== currency
      ) {
        return false;
      }

      if (
        query &&
        !(listing.product_name ?? '').toLowerCase().includes(query)
      ) {
        return false;
      }

      return true;
    });
  }, [
    items,
    typeFilter,
    product,
    origin,
    destination,
    currency,
  ]);

  const shown = activeOnly
    ? filtered.filter((listing) => listing.status === 'active')
    : filtered;

  const paged = shown.slice(0, visible);

  return (
    <div className="space-y-8">

      {/* Filters */}
      <div className="rounded-2xl border border-navy-100 bg-white p-5 shadow-sm md:p-6">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">

          <div>
            <label htmlFor="f-type" className="mb-2 block text-sm font-semibold">
              نوع درخواست
            </label>

            <select
              id="f-type"
              value={typeFilter}
              onChange={(e) =>
                setTypeFilter(e.target.value as typeof typeFilter)
              }
              className="w-full rounded-lg border border-input bg-white px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/15"
            >
              {TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="f-product" className="mb-2 block text-sm font-semibold">
              کالا / محصول
            </label>

            <div className="relative">
              <Search
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />

              <input
                id="f-product"
                type="search"
                value={product}
                onChange={(e) => setProduct(e.target.value)}
                placeholder="جستجوی نام کالا…"
                className="w-full rounded-lg border border-input bg-white px-4 py-2.5 pr-10 text-sm outline-none focus:ring-2 focus:ring-primary/15"
              />
            </div>
          </div>

          <div>
            <label htmlFor="f-origin" className="mb-2 block text-sm font-semibold">
              کشور مبدأ
            </label>

            <input
              id="f-origin"
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              className="w-full rounded-lg border border-input bg-white px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/15"
            />
          </div>

          <div>
            <label htmlFor="f-dest" className="mb-2 block text-sm font-semibold">
              کشور مقصد
            </label>

            <input
              id="f-dest"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="w-full rounded-lg border border-input bg-white px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/15"
            />
          </div>

          <div>
            <label htmlFor="f-currency" className="mb-2 block text-sm font-semibold">
              واحد پول
            </label>

            <select
              id="f-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full rounded-lg border border-input bg-white px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/15"
            >
              <option value="all">همه واحدها</option>

              {currencies
                .filter((item) => item !== 'all')
                .map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
            </select>
          </div>

          <label className="flex cursor-pointer items-center gap-3 self-end text-sm font-semibold text-navy-900">
            <input
              type="checkbox"
              checked={activeOnly}
              onChange={(e) => setActiveOnly(e.target.checked)}
              className="h-5 w-5 rounded border-input accent-navy-800"
            />
            فقط آگهی‌های فعال
          </label>

        </div>
      </div>

      {/* Loading */}
      {loading && (
        <p className="py-6 text-center text-sm text-muted-foreground">
          در حال دریافت آگهی‌ها...
        </p>
      )}

      {/* Refreshing */}
      {refreshing && !loading && (
        <p className="text-center text-xs text-muted-foreground">
          در حال به‌روزرسانی فهرست…
        </p>
      )}

      {/* Error */}
      {loadError && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
          <h2 className="font-bold text-red-800">
            خطا در دریافت آگهی‌ها
          </h2>

          <p className="mt-3 text-sm text-red-700" dir="ltr">
            {loadError}
          </p>

          <button
            type="button"
            onClick={refreshListings}
            disabled={refreshing}
            className="mt-4 rounded-xl bg-red-700 px-6 py-2 text-sm font-bold text-white disabled:opacity-50"
          >
            تلاش مجدد
          </button>
        </div>
      )}

      {/* Empty state */}
      {!loading && !loadError && paged.length === 0 && (
        <div className="mx-auto max-w-2xl rounded-3xl border-2 border-dashed border-navy-200 bg-white p-10 text-center md:p-16">
          <h2 className="text-xl font-bold text-navy-900 md:text-2xl">
            {items.length === 0
              ? 'هنوز درخواستی منتشر نشده است'
              : 'نتیجه‌ای یافت نشد'}
          </h2>

          <p className="mx-auto mt-3 max-w-md leading-8 text-muted-foreground">
            {items.length === 0
              ? 'در حال حاضر درخواست تأییدشده‌ای برای نمایش عمومی وجود ندارد.'
              : 'با تغییر فیلترها دوباره تلاش کنید.'}
          </p>
        </div>
      )}

      {/* Cards */}
      {!loading && !loadError && paged.length > 0 && (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">

          {paged.map((listing) => (
            <article
              key={listing.id}
              className="flex flex-col rounded-3xl border border-navy-100 bg-white p-6 shadow-sm transition hover:shadow-md"
            >

              <div className="flex items-center justify-between gap-3">
                <span
                  className={`rounded-full border px-3 py-1 text-xs font-bold ${
                    listing.request_type === 'export'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-blue-200 bg-blue-50 text-blue-700'
                  }`}
                >
                  {listing.request_type === 'export'
                    ? 'درخواست کوتاژ صادراتی'
                    : 'درخواست کوتاژ وارداتی'}
                </span>

                <code
                  className="latin-nums text-xs font-bold text-muted-foreground"
                  dir="ltr"
                >
                  {listing.listing_code}
                </code>
              </div>

              <h3 className="mt-4 text-lg font-bold leading-8 text-navy-900">
                {listing.product_name}
              </h3>

              <dl className="mt-4 flex-1 space-y-2 text-sm">

                {listing.quantity !== null &&
                  listing.quantity !== undefined && (
                    <div className="flex gap-2">
                      <dt className="shrink-0 font-semibold text-navy-800">
                        تعداد:
                      </dt>

                      <dd className="latin-nums text-foreground/80">
                        {formatNumber(listing.quantity)}
                        {listing.unit ? ` ${listing.unit}` : ''}
                      </dd>
                    </div>
                  )}

                {listing.price !== null &&
                  listing.price !== undefined && (
                    <div className="flex gap-2">
                      <dt className="shrink-0 font-semibold text-navy-800">
                        قیمت:
                      </dt>

                      <dd className="latin-nums text-foreground/80">
                        {formatNumber(listing.price)}
                        {listing.currency ? ` ${listing.currency}` : ''}

                        {listing.price_type && (
                          <span className="ms-2 rounded-full bg-navy-50 px-2 py-0.5 text-[11px] font-bold text-navy-700">
                            {PRICE_TYPE_LABELS[listing.price_type]}
                          </span>
                        )}
                      </dd>
                    </div>
                  )}

                {listing.price_basis && (
                  <div className="flex gap-2">
                    <dt className="shrink-0 font-semibold text-navy-800">
                      مبنای قیمت:
                    </dt>
                    <dd className="text-foreground/80">
                      {listing.price_basis}
                    </dd>
                  </div>
                )}

                {listing.origin_country && (
                  <div className="flex gap-2">
                    <dt className="shrink-0 font-semibold text-navy-800">
                      مبدأ:
                    </dt>
                    <dd className="text-foreground/80">
                      {listing.origin_country}
                    </dd>
                  </div>
                )}

                {listing.destination_country && (
                  <div className="flex gap-2">
                    <dt className="shrink-0 font-semibold text-navy-800">
                      مقصد:
                    </dt>
                    <dd className="text-foreground/80">
                      {listing.destination_country}
                    </dd>
                  </div>
                )}

                {listing.payment_terms && (
                  <div className="flex gap-2">
                    <dt className="shrink-0 font-semibold text-navy-800">
                      شرایط پرداخت:
                    </dt>
                    <dd className="text-foreground/80">
                      {listing.payment_terms}
                    </dd>
                  </div>
                )}

              </dl>

              <div className="mt-5 flex items-center justify-between border-t border-navy-50 pt-4 text-xs text-muted-foreground">
                <span>
                  انتشار: {formatDate(listing.published_at ?? listing.created_at)}
                </span>

                <a
                  href={`/requests/${listing.slug}`}
                  className="font-bold text-gold-600 transition hover:text-gold-500"
                >
                  مشاهده جزئیات درخواست
                </a>
              </div>

            </article>
          ))}

        </div>
      )}

      {/* Load More */}
      {!loading && !loadError && shown.length > visible && (
        <div className="text-center">
          <button
            type="button"
            onClick={() => setVisible((value) => value + 12)}
            className="rounded-xl border border-navy-200 bg-white px-8 py-3 text-sm font-bold text-navy-800 transition hover:bg-navy-50"
          >
            نمایش بیشتر
          </button>
        </div>
      )}

    </div>
  );
}
