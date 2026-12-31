import { useEffect, useMemo, useState } from 'react';
import { Loader2, Printer, Search, ShieldAlert } from 'lucide-react';
import AdminLogin, { AdminLogoutButton } from '@/components/admin/AdminAuth';
import ListingManager from '@/components/admin/ListingManager';
import BarterAdminManager from '@/components/admin/BarterAdminManager';
import {
  supabase,
  supabaseConfigured,
  REQUEST_STATUSES,
  STATUS_LABELS,
  type RequestRow,
  type RequestStatus,
} from '@/lib/supabase';

const TYPE_LABELS = {
  seller: 'کوتاژ صادراتی',
  buyer: 'کوتاژ وارداتی',
} as const;

const STATUS_STYLES: Record<RequestStatus, string> = {
  new: 'bg-blue-50 text-blue-700 border-blue-200',
  reviewing: 'bg-amber-50 text-amber-700 border-amber-200',
  introduced: 'bg-violet-50 text-violet-700 border-violet-200',
  successful: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rejected: 'bg-red-50 text-red-700 border-red-200',
};

const PAYLOAD_LABELS: Record<string, string> = {
  email: 'ایمیل',
  productName: 'نام کالا',
  productCategory: 'دسته‌بندی کالا',
  counterpartCountry: 'کشور',
  quantity: 'تعداد / حجم',
  budget: 'ارزش تقریبی',
  budgetCurrency: 'واحد پول',
  incoterm: 'شرایط تحویل',
  transportMode: 'نوع حمل',
  description: 'توضیحات',
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('fa-IR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AdminDashboard() {
  const [session, setSession] = useState<'checking' | 'out' | 'in' | 'forbidden'>('checking');
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'seller' | 'buyer'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | RequestStatus>('all');
  const [detail, setDetail] = useState<RequestRow | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [tab, setTab] = useState<'requests' | 'listings' | 'barter'>('requests');
  const [listPrint, setListPrint] = useState(false);

  // Session check: verify authorization both on initial load and after every auth change.
  useEffect(() => {
    if (!supabaseConfigured) {
      setSession('out');
      return;
    }

    let active = true;
    const verifyAdmin = async (hasSession: boolean) => {
      if (!active) return;
      if (!hasSession) {
        setSession('out');
        return;
      }
      setSession('checking');
      const { data: isAdmin, error } = await supabase.rpc('is_kotajyar_admin');
      if (active) setSession(!error && isAdmin ? 'in' : 'forbidden');
    };

    supabase.auth.getSession().then(({ data, error }) => {
      if (error) {
        if (active) setSession('out');
        return;
      }
      void verifyAdmin(Boolean(data.session));
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      void verifyAdmin(Boolean(session));
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  // Data loading
  async function loadRequests() {
    setLoading(true);
    setLoadError(null);
    const { data, error } = await supabase
      .from('requests')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) {
      setLoadError('خواندن درخواست‌ها ناموفق بود. دسترسی مدیریتی را بررسی کنید.');
      setRequests([]);
    } else {
      setRequests(data ?? []);
    }
    setLoading(false);
  }

  useEffect(() => {
    if (session === 'in') loadRequests();
  }, [session]);

  async function updateStatus(row: RequestRow, newStatus: RequestStatus) {
    setUpdatingId(row.id);
    const { error } = await supabase
      .from('requests')
      .update({ status: newStatus })
      .eq('id', row.id);
    if (!error) {
      setRequests((prev) =>
        prev.map((r) => (r.id === row.id ? { ...r, status: newStatus } : r)),
      );
      setDetail((d) => (d && d.id === row.id ? { ...d, status: newStatus } : d));
    }
    setUpdatingId(null);
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (typeFilter !== 'all' && r.request_type !== typeFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.request_code.toLowerCase().includes(q) ||
        r.full_name.toLowerCase().includes(q) ||
        r.phone.includes(q)
      );
    });
  }, [requests, search, typeFilter, statusFilter]);

  const stats = useMemo(
    () => ({
      total: requests.length,
      new: requests.filter((r) => r.status === 'new').length,
      reviewing: requests.filter((r) => r.status === 'reviewing').length,
      successful: requests.filter((r) => r.status === 'successful').length,
      rejected: requests.filter((r) => r.status === 'rejected').length,
    }),
    [requests],
  );

  if (session === 'checking') {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-navy-700" aria-hidden="true" />
      </div>
    );
  }

  if (session === 'out') {
    return <AdminLogin onLogin={() => setSession('checking')} />;
  }

  if (session === 'forbidden') {
    return (
      <div className="mx-auto max-w-md rounded-3xl border border-red-200 bg-red-50 p-8 text-center">
        <ShieldAlert className="mx-auto h-12 w-12 text-red-600" aria-hidden="true" />
        <h2 className="mt-4 text-lg font-bold text-red-900">دسترسی غیرمجاز</h2>
        <p className="mt-2 text-sm leading-7 text-red-800/90">
          حساب شما اجازه دسترسی به پنل مدیریت را ندارد.
        </p>
        <div className="mt-5">
          <AdminLogoutButton onLogout={() => setSession('out')} />
        </div>
      </div>
    );
  }

  const statCards = [
    { label: 'کل درخواست‌ها', value: stats.total, cls: 'text-navy-900' },
    { label: 'جدید', value: stats.new, cls: 'text-blue-700' },
    { label: 'در حال بررسی', value: stats.reviewing, cls: 'text-amber-700' },
    { label: 'موفق', value: stats.successful, cls: 'text-emerald-700' },
    { label: 'ردشده', value: stats.rejected, cls: 'text-red-700' },
  ];

  return (
    <div className="space-y-8">
      <div className="admin-topbar flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-xl font-bold text-navy-900">پنل مدیریت درخواست‌ها</h2>
        <AdminLogoutButton onLogout={() => setSession('out')} />
      </div>

      <div className="admin-topbar flex gap-2 rounded-2xl border border-navy-100 bg-white p-2 shadow-sm">
        <button
          type="button"
          onClick={() => setTab('requests')}
          className={`flex-1 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
            tab === 'requests' ? 'bg-navy-800 text-white' : 'text-navy-800 hover:bg-navy-50'
          }`}
        >
          درخواست‌ها
        </button>
        <button
          type="button"
          onClick={() => setTab('barter')}
          className={`flex-1 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
            tab === 'barter' ? 'bg-navy-800 text-white' : 'text-navy-800 hover:bg-navy-50'
          }`}
        >
          بازار تهاتر
        </button>
        <button
          type="button"
          onClick={() => setTab('listings')}
          className={`flex-1 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
            tab === 'listings' ? 'bg-navy-800 text-white' : 'text-navy-800 hover:bg-navy-50'
          }`
        }
        >
          آگهی‌های عمومی
        </button>
      </div>

      {tab === 'barter' ? (
        <BarterAdminManager />
      ) : tab === 'listings' ? (
        <ListingManager requests={requests} onListingSaved={loadRequests} />
      ) : (
      <>

      {/* Stats */}
      <div className="admin-main-content grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {statCards.map((card) => (
          <div key={card.label} className="rounded-2xl border border-navy-100 bg-white p-5 text-center shadow-sm">
            <p className="text-xs font-semibold text-muted-foreground">{card.label}</p>
            <p className={`mt-2 text-2xl font-bold ${card.cls}`}>{card.value.toLocaleString('fa-IR')}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="admin-main-content flex flex-col gap-3 rounded-2xl border border-navy-100 bg-white p-5 shadow-sm md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="جستجو بر اساس کد پیگیری، نام یا شماره تماس…"
            className="w-full rounded-lg border border-input bg-white px-4 py-2.5 pr-10 text-sm outline-none transition focus:border-primary/60 focus:ring-2 focus:ring-primary/15"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
          className="rounded-lg border border-input bg-white px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/15"
          aria-label="فیلتر نوع درخواست"
        >
          <option value="all">همه انواع</option>
          <option value="seller">{TYPE_LABELS.seller}</option>
          <option value="buyer">{TYPE_LABELS.buyer}</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          className="rounded-lg border border-input bg-white px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/15"
          aria-label="فیلتر وضعیت"
        >
          <option value="all">همه وضعیت‌ها</option>
          {REQUEST_STATUSES.map((s) => (
            <option key={s} value={s}>{STATUS_LABELS[s]}</option>
          ))}
        </select>
      </div>

      {loadError && (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700" role="alert">{loadError}</p>
      )}

      <div className="admin-main-content flex justify-start">
        <button
          type="button"
          onClick={() => setListPrint(true)}
          disabled={loading || filtered.length === 0}
          className="inline-flex items-center gap-2 rounded-xl border border-navy-200 bg-white px-4 py-2.5 text-sm font-bold text-navy-800 transition hover:bg-navy-50 disabled:opacity-50"
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          چاپ فهرست درخواست‌ها
        </button>
      </div>

      {/* Table */}
      <div className="admin-main-content overflow-x-auto rounded-2xl border border-navy-100 bg-white shadow-sm">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="border-b border-navy-100 bg-navy-50/60 text-right text-xs text-navy-800">
              <th className="px-5 py-4 font-bold">کد پیگیری</th>
              <th className="px-5 py-4 font-bold">نام</th>
              <th className="px-5 py-4 font-bold">تلفن</th>
              <th className="px-5 py-4 font-bold">نوع</th>
              <th className="px-5 py-4 font-bold">تاریخ</th>
              <th className="px-5 py-4 font-bold">وضعیت</th>
              <th className="px-5 py-4 font-bold">اقدام</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-navy-50">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-12 text-center">
                  <Loader2 className="mx-auto h-7 w-7 animate-spin text-navy-600" aria-hidden="true" />
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-12 text-center text-muted-foreground">
                  {requests.length === 0
                    ? 'هنوز درخواستی ثبت نشده است.'
                    : 'نتیجه‌ای برای این فیلترها یافت نشد.'}
                </td>
              </tr>
            ) : (
              filtered.map((row) => (
                <tr key={row.id} className="transition hover:bg-navy-50/50">
                  <td className="px-5 py-4">
                    <code className="latin-nums font-bold text-navy-900" dir="ltr">{row.request_code}</code>
                  </td>
                  <td className="px-5 py-4 font-semibold text-foreground/85">{row.full_name}</td>
                  <td className="latin-nums px-5 py-4 text-muted-foreground" dir="ltr">{row.phone}</td>
                  <td className="px-5 py-4">{TYPE_LABELS[row.request_type]}</td>
                  <td className="px-5 py-4 text-xs text-muted-foreground">{formatDate(row.created_at)}</td>
                  <td className="px-5 py-4">
                    <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold ${STATUS_STYLES[row.status]}`}>
                      {STATUS_LABELS[row.status]}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <button
                      type="button"
                      onClick={() => setDetail(row)}
                      className="rounded-lg border border-navy-200 px-3 py-1.5 text-xs font-bold text-navy-800 transition hover:bg-navy-50"
                    >
                      جزئیات
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Detail drawer */}
      {detail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetail(null);
          }}
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl md:p-8">
            <div id="admin-print-area">
              <div className="flex items-start justify-between gap-4 border-b border-navy-100 pb-5">
                <div>
                  <p className="text-xs text-muted-foreground">کد پیگیری</p>
                  <code className="latin-nums text-lg font-bold text-navy-900" dir="ltr">{detail.request_code}</code>
                </div>
                <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold ${STATUS_STYLES[detail.status]}`}>
                  {STATUS_LABELS[detail.status]}
                </span>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div><p className="text-xs text-muted-foreground">نام متقاضی</p><p className="font-bold text-navy-900">{detail.full_name}</p></div>
                <div><p className="text-xs text-muted-foreground">شماره تماس</p><p className="latin-nums font-bold text-navy-900" dir="ltr">{detail.phone}</p></div>
                <div><p className="text-xs text-muted-foreground">شرکت</p><p className="font-bold text-navy-900">{detail.company}</p></div>
                <div><p className="text-xs text-muted-foreground">نوع درخواست</p><p className="font-bold text-navy-900">{TYPE_LABELS[detail.request_type]}</p></div>
                <div className="sm:col-span-2"><p className="text-xs text-muted-foreground">تاریخ ثبت</p><p className="font-bold text-navy-900">{formatDate(detail.created_at)}</p></div>
              </div>

              <div className="mt-6 rounded-2xl border border-navy-100 bg-navy-50/50 p-5">
                <h3 className="text-sm font-bold text-navy-900">مشخصات معامله</h3>
                <dl className="mt-3 space-y-2">
                  {Object.entries(PAYLOAD_LABELS).map(([key, label]) => {
                    const value = detail.payload?.[key];
                    if (value === null || value === undefined || value === '') return null;
                    return (
                      <div key={key} className="flex gap-2 text-sm">
                        <dt className="shrink-0 font-semibold text-navy-800">{label}:</dt>
                        <dd className="text-foreground/80">{String(value)}</dd>
                      </div>
                    );
                  })}
                </dl>
              </div>
            </div>

            <div className="mt-6 border-t border-navy-100 pt-5 print:hidden">
              <label htmlFor={`status-${detail.id}`} className="mb-2 block text-sm font-semibold">تغییر وضعیت</label>
              <div className="flex flex-wrap items-center gap-3">
                <select
                  id={`status-${detail.id}`}
                  value={detail.status}
                  disabled={updatingId === detail.id}
                  onChange={(e) => updateStatus(detail, e.target.value as RequestStatus)}
                  className="rounded-lg border border-input bg-white px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/15"
                >
                  {REQUEST_STATUSES.map((s) => (
                    <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                  ))}
                </select>
                {updatingId === detail.id && (
                  <Loader2 className="h-5 w-5 animate-spin text-navy-600" aria-hidden="true" />
                )}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between gap-3 border-t border-navy-100 pt-5 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-xl border border-navy-200 px-4 py-2.5 text-sm font-bold text-navy-800 transition hover:bg-navy-50"
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                چاپ جزئیات
              </button>
              <button
                type="button"
                onClick={() => setDetail(null)}
                className="rounded-xl bg-navy-800 px-6 py-2.5 text-sm font-bold text-white transition hover:bg-navy-700"
              >
                بستن
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable list modal */}
      {listPrint && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setListPrint(false);
          }}
        >
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl md:p-8">
            <div id="admin-print-list">
              <div className="flex items-center justify-between border-b border-navy-100 pb-4">
                <h3 className="text-lg font-bold text-navy-900">فهرست درخواست‌ها — کوتاژیار</h3>
                <span className="text-xs text-muted-foreground">{formatDate(new Date().toISOString())}</span>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">تعداد: {filtered.length.toLocaleString('fa-IR')} درخواست</p>
              <table className="mt-4 w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-navy-100 text-navy-800">
                    <th className="px-3 py-2 font-bold">کد پیگیری</th>
                    <th className="px-3 py-2 font-bold">نام</th>
                    <th className="px-3 py-2 font-bold">تلفن</th>
                    <th className="px-3 py-2 font-bold">شرکت</th>
                    <th className="px-3 py-2 font-bold">نوع</th>
                    <th className="px-3 py-2 font-bold">تاریخ</th>
                    <th className="px-3 py-2 font-bold">وضعیت</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-50">
                  {filtered.map((row) => (
                    <tr key={row.id}>
                      <td className="latin-nums px-3 py-2 font-bold" dir="ltr">{row.request_code}</td>
                      <td className="px-3 py-2">{row.full_name}</td>
                      <td className="latin-nums px-3 py-2" dir="ltr">{row.phone}</td>
                      <td className="px-3 py-2">{row.company}</td>
                      <td className="px-3 py-2">{TYPE_LABELS[row.request_type]}</td>
                      <td className="px-3 py-2">{formatDate(row.created_at)}</td>
                      <td className="px-3 py-2">{STATUS_LABELS[row.status]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-6 flex items-center justify-between gap-3 border-t border-navy-100 pt-5 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-xl border border-navy-200 px-4 py-2.5 text-sm font-bold text-navy-800 transition hover:bg-navy-50"
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                چاپ
              </button>
              <button
                type="button"
                onClick={() => setListPrint(false)}
                className="rounded-xl bg-navy-800 px-6 py-2.5 text-sm font-bold text-white transition hover:bg-navy-700"
              >
                بستن
              </button>
            </div>
          </div>
        </div>
      )}
      </>
      )}
    </div>
  );
}
