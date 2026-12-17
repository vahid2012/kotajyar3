
import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, ChevronDown, Copy, FileText, Loader2, ShieldAlert } from 'lucide-react';
import { supabase, supabaseConfigured, REQUEST_TYPE_MAP } from '@/lib/supabase';
import { generateUniqueRequestCode } from '@/lib/request-code';

export type RequestKind = 'export' | 'import';

export interface RequestFormProps {
  kind: RequestKind;
}

const KIND_TEXT: Record<RequestKind, { title: string; service: string }> = {
  export: { title: 'درخواست کوتاژ صادراتی', service: 'کوتاژ صادراتی' },
  import: { title: 'درخواست کوتاژ وارداتی', service: 'کوتاژ وارداتی' },
};

const COUNTRIES = [
  'ترکیه',
  'امارات متحده عربی',
  'عراق',
  'روسیه',
  'چین',
  'هند',
  'آلمان',
  'ایتالیا',
  'عمان',
  'قطر',
  'ترکمنستان',
  'آذربایجان',
  'سایر کشورها',
];

const INCOTERMS = ['EXW', 'FOB', 'CFR', 'CIF', 'DAP', 'DDP', 'نمی‌دانم / مشاوره می‌خواهم'];
const CURRENCIES = ['تومان', 'دلار آمریکا', 'یورو', 'درهم', 'سایر'];
const TRANSPORT = ['زمینی (کامیون)', 'دریایی (کانتینر)', 'دریایی (فله / ترافیکی)', 'هوایی', 'ریلی', 'هنوز مشخص نیست'];

type Errors = Partial<Record<string, string>>;

function getErrorDetails(error: unknown): string {
  if (error instanceof Error) {
    const e = error as Error & {
      code?: string;
      details?: string;
      hint?: string;
    };

    return [
      e.message,
      e.code ? `کد خطا: ${e.code}` : '',
      e.details ? `جزئیات: ${e.details}` : '',
      e.hint ? `راهنما: ${e.hint}` : '',
    ].filter(Boolean).join(' | ');
  }

  if (typeof error === 'object' && error !== null) {
    const e = error as {
      message?: string;
      code?: string;
      details?: string;
      hint?: string;
    };

    return [
      e.message || '',
      e.code ? `کد خطا: ${e.code}` : '',
      e.details ? `جزئیات: ${e.details}` : '',
      e.hint ? `راهنما: ${e.hint}` : '',
    ].filter(Boolean).join(' | ') || 'خطای نامشخص از سامانه دریافت شد.';
  }

  return String(error || 'خطای نامشخص');
}

export default function RequestForm({ kind }: RequestFormProps) {
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [errors, setErrors] = useState<Errors>({});
  const [trackingCode, setTrackingCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [debugError, setDebugError] = useState('');

  // مرجع کادر پیام موفقیت برای اسکرول خودکار
  const successRef = useRef<HTMLDivElement>(null);

  // اسکرول خودکار پس از ثبت موفق درخواست
  useEffect(() => {
    if (status === 'success') {
      successRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [status]);

  const countries = useMemo(() => [...COUNTRIES].sort((a, b) => a.localeCompare(b, 'fa')), []);
  const text = KIND_TEXT[kind];

  function validate(form: HTMLFormElement): Errors {
    const data = new FormData(form);
    const errs: Errors = {};
    const get = (name: string) => String(data.get(name) ?? '').trim();

    if (!get('fullName')) errs.fullName = 'نام و نام خانوادگی الزامی است.';
    if (!/^0\d{10}$/.test(get('phone'))) errs.phone = 'شماره موبایل باید ۱۱ رقم و با ۰ شروع شود (مثال: 09123456789).';
    if (get('email') && !/^\S+@\S+\.\S+$/.test(get('email'))) errs.email = 'ایمیل وارد شده معتبر نیست.';
    if (!get('companyName')) errs.companyName = 'نام شرکت یا نام تجاری الزامی است.';
    if (!get('productName')) errs.productName = 'نام کالا الزامی است.';
    if (!get('productCategory')) errs.productCategory = 'دسته‌بندی کالا را انتخاب کنید.';
    if (!get('counterpartCountry')) errs.counterpartCountry = 'کشور را انتخاب کنید.';
    if (!get('quantity')) errs.quantity = 'تعداد / حجم تقریبی را وارد کنید.';
    if (!get('incoterm')) errs.incoterm = 'شرایط تحویل را انتخاب کنید.';
    if (!get('description') || get('description').length < 20)
      errs.description = 'لطفاً توضیحات را کامل‌تر بنویسید (حداقل ۲۰ کاراکتر).';
    if (!data.get('consent')) errs.consent = 'پذیرش قوانین سامانه الزامی است.';
    return errs;
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const errs = validate(form);
    setErrors(errs);

    if (Object.keys(errs).length > 0) {
      const firstError = form.querySelector<HTMLElement>('[data-invalid="true"]');
      firstError?.focus();
      return;
    }

    setStatus('submitting');
    setDebugError('');

    try {
      if (!supabaseConfigured) {
        throw new Error('supabase_not_configured: متغیرهای اتصال Supabase در زمان اجرا تنظیم نشده‌اند.');
      }

      const data = new FormData(form);
      const get = (name: string) => String(data.get(name) ?? '').trim();

      const requestCode = await generateUniqueRequestCode(async (code) => {
        const { data: existing, error: checkErr } = await supabase
          .from('requests')
          .select('id')
          .eq('request_code', code)
          .maybeSingle();

        if (checkErr) {
          console.warn('Request code check warning:', checkErr);
          return false;
        }

        return existing !== null;
      });

      const { error: insertError } = await supabase.from('requests').insert({
        request_code: requestCode,
        request_type: REQUEST_TYPE_MAP[kind],
        full_name: get('fullName'),
        phone: get('phone'),
        company: get('companyName'),
        payload: {
          email: get('email') || null,
          productName: get('productName'),
          productCategory: get('productCategory'),
          counterpartCountry: get('counterpartCountry'),
          counterpartRole: kind === 'export' ? 'country_destination' : 'country_origin',
          quantity: get('quantity'),
          budget: get('budget') || null,
          budgetCurrency: get('budgetCurrency'),
          incoterm: get('incoterm'),
          transportMode: get('transportMode'),
          description: get('description'),
          consentAccepted: true,
        },
      });

      if (insertError) {
        throw insertError;
      }

      setTrackingCode(requestCode);
      setStatus('success');
      setValues({});
      setDebugError('');
      form.reset();
    } catch (submitError) {
      console.error('Request submission failed:', submitError);

      const data = new FormData(form);
      const snapshot: Record<string, string> = {};

      data.forEach((v, k) => {
        if (typeof v === 'string') snapshot[k] = v;
      });

      setValues(snapshot);
      setDebugError(getErrorDetails(submitError));
      setStatus('error');
    }
  }

  if (status === 'success') {
    return (
      <div
        ref={successRef}
        className="rounded-2xl border border-emerald-200 bg-emerald-50 p-8 text-center md:p-12"
      >
        <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-600" aria-hidden="true" />
        <h2 className="mt-4 text-xl font-bold text-emerald-900 md:text-2xl">
          درخواست شما با موفقیت ثبت شد
        </h2>

        {trackingCode && (
          <div className="mx-auto mt-5 max-w-md rounded-2xl border border-emerald-300 bg-white p-5">
            <p className="text-xs font-semibold text-emerald-700">کد پیگیری درخواست شما</p>
            <div className="mt-2 flex items-center justify-center gap-3">
              <code className="latin-nums rounded-lg bg-navy-50 px-4 py-2 text-lg font-bold text-navy-900" dir="ltr">
                {trackingCode}
              </code>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(trackingCode);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 px-3 py-2 text-xs font-bold text-emerald-700 transition hover:bg-emerald-50"
                aria-label="کپی کد پیگیری"
              >
                <Copy className="h-4 w-4" aria-hidden="true" />
                {copied ? 'کپی شد' : 'کپی'}
              </button>
            </div>
            <p className="mt-3 text-xs leading-6 text-emerald-800/80">
              این کد را نگه دارید و هنگام تماس یا پیگیری از آن استفاده کنید.
            </p>
          </div>
        )}

        <p className="mx-auto mt-5 max-w-lg leading-8 text-emerald-800/90">
          کارشناسان ما پس از بررسی اولیه، از طریق شماره تماس اعلام‌شده با شما هماهنگ می‌کنند.
          ثبت این درخواست به معنای تضمین نتیجه تجاری نیست و صرفاً آغاز فرایند بررسی اولیه است.
        </p>

        <button
          type="button"
          onClick={() => {
            setTrackingCode(null);
            setCopied(false);
            setStatus('idle');
          }}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-bold text-white transition hover:bg-emerald-600"
        >
          ثبت درخواست جدید
        </button>
      </div>
    );
  }

  const err = (name: string) => errors[name] as string | undefined;

  const fieldCls = (name: string) =>
    `w-full rounded-lg border bg-white px-4 py-3 text-sm text-foreground shadow-sm outline-none transition placeholder:text-muted-foreground/70 focus:ring-2 ${
      err(name)
        ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
        : 'border-input focus:border-primary/60 focus:ring-primary/15'
    }`;

  function FieldError({ name }: { name: string }) {
    const message = err(name);
    if (!message) return null;

    return (
      <p className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-red-600" role="alert">
        <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
        {message}
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-8">
      {/* بخش ۱: اطلاعات تماس */}
      <fieldset className="rounded-2xl border border-navy-100 bg-white p-6 shadow-sm md:p-8">
        <legend className="flex items-center gap-2 rounded-lg bg-navy-800 px-4 py-1.5 text-sm font-bold text-white">
          <FileText className="h-4 w-4" aria-hidden="true" />
          اطلاعات تماس متقاضی
        </legend>

        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <div>
            <label htmlFor="fullName" className="mb-2 block text-sm font-semibold">نام و نام خانوادگی <span className="text-red-500">*</span></label>
            <input id="fullName" name="fullName" type="text" autoComplete="name" defaultValue={values.fullName || ''} placeholder="مثال: علی محمدی" className={fieldCls('fullName')} data-invalid={!!err('fullName')} aria-invalid={!!err('fullName')} />
            <FieldError name="fullName" />
          </div>

          <div>
            <label htmlFor="phone" className="mb-2 block text-sm font-semibold">شماره موبایل <span className="text-red-500">*</span></label>
            <input id="phone" name="phone" type="tel" inputMode="numeric" autoComplete="tel" defaultValue={values.phone || ''} placeholder="09123456789" dir="ltr" className={`${fieldCls('phone')} text-right`} data-invalid={!!err('phone')} aria-invalid={!!err('phone')} />
            <FieldError name="phone" />
          </div>

          <div>
            <label htmlFor="email" className="mb-2 block text-sm font-semibold">ایمیل <span className="text-muted-foreground">(اختیاری)</span></label>
            <input id="email" name="email" type="email" autoComplete="email" defaultValue={values.email || ''} placeholder="example@mail.com" dir="ltr" className={`${fieldCls('email')} text-right`} data-invalid={!!err('email')} aria-invalid={!!err('email')} />
            <FieldError name="email" />
          </div>

          <div>
            <label htmlFor="companyName" className="mb-2 block text-sm font-semibold">نام شرکت / نام تجاری <span className="text-red-500">*</span></label>
            <input id="companyName" name="companyName" type="text" autoComplete="organization" defaultValue={values.companyName || ''} placeholder="مثال: بازرگانی نمونه" className={fieldCls('companyName')} data-invalid={!!err('companyName')} aria-invalid={!!err('companyName')} />
            <FieldError name="companyName" />
          </div>
        </div>
      </fieldset>

      {/* بخش ۲: مشخصات کالا */}
      <fieldset className="rounded-2xl border border-navy-100 bg-white p-6 shadow-sm md:p-8">
        <legend className="flex items-center gap-2 rounded-lg bg-navy-800 px-4 py-1.5 text-sm font-bold text-white">
          <FileText className="h-4 w-4" aria-hidden="true" />
          مشخصات کالا و معامله
        </legend>

        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <div>
            <label htmlFor="productName" className="mb-2 block text-sm font-semibold">نام کالا <span className="text-red-500">*</span></label>
            <input id="productName" name="productName" type="text" defaultValue={values.productName || ''} placeholder="مثال: پیستاچ، خشکبار، لوازم صنعتی" className={fieldCls('productName')} data-invalid={!!err('productName')} aria-invalid={!!err('productName')} />
            <FieldError name="productName" />
          </div>

          <div>
            <label htmlFor="productCategory" className="mb-2 block text-sm font-semibold">دسته‌بندی کالا <span className="text-red-500">*</span></label>
            <div className="relative">
              <select id="productCategory" name="productCategory" className={`${fieldCls('productCategory')} appearance-none pl-10`} defaultValue={values.productCategory || ''} data-invalid={!!err('productCategory')} aria-invalid={!!err('productCategory')}>
                <option value="" disabled>انتخاب کنید…</option>
                <option value="کشاورزی و خشکبار">کشاورزی و خشکبار</option>
                <option value="مواد غذایی">مواد غذایی</option>
                <option value="صنعتی و ماشین‌آلات">صنعتی و ماشین‌آلات</option>
                <option value="شیمیایی و پلیمری">شیمیایی و پلیمری</option>
                <option value="ساختمانی">ساختمانی</option>
                <option value="مصرفی و عمومی">مصرفی و عمومی</option>
                <option value="سایر">سایر</option>
              </select>
              <ChevronDown className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            </div>
            <FieldError name="productCategory" />
          </div>

          <div>
            <label htmlFor="counterpartCountry" className="mb-2 block text-sm font-semibold">
              {kind === 'export' ? 'کشور مقصد' : 'کشور مبدأ'} <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <select id="counterpartCountry" name="counterpartCountry" className={`${fieldCls('counterpartCountry')} appearance-none pl-10`} defaultValue={values.counterpartCountry || ''} data-invalid={!!err('counterpartCountry')} aria-invalid={!!err('counterpartCountry')}>
                <option value="" disabled>انتخاب کنید…</option>
                {countries.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            </div>
            <FieldError name="counterpartCountry" />
          </div>

          <div>
            <label htmlFor="quantity" className="mb-2 block text-sm font-semibold">تعداد / حجم تقریبی <span className="text-red-500">*</span></label>
            <input id="quantity" name="quantity" type="text" defaultValue={values.quantity || ''} placeholder="مثال: ۲۰ کانتینر ۴۰ فوت" className={fieldCls('quantity')} data-invalid={!!err('quantity')} aria-invalid={!!err('quantity')} />
            <FieldError name="quantity" />
          </div>

          <div>
            <label htmlFor="budgetCurrency" className="mb-2 block text-sm font-semibold">واحد پول ارزش تقریبی</label>
            <div className="relative">
              <select id="budgetCurrency" name="budgetCurrency" className={`${fieldCls('budgetCurrency')} appearance-none pl-10`} defaultValue={values.budgetCurrency || CURRENCIES[0]}>
                {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            </div>
          </div>

          <div>
            <label htmlFor="budget" className="mb-2 block text-sm font-semibold">ارزش تقریبی معامله <span className="text-muted-foreground">(اختیاری)</span></label>
            <input id="budget" name="budget" type="text" defaultValue={values.budget || ''} placeholder="مثال: ۵۰۰ میلیون" className={fieldCls('budget')} />
          </div>

          <div>
            <label htmlFor="incoterm" className="mb-2 block text-sm font-semibold">شرایط تحویل (اینکوترمز) <span className="text-red-500">*</span></label>
            <div className="relative">
              <select id="incoterm" name="incoterm" className={`${fieldCls('incoterm')} appearance-none pl-10`} defaultValue={values.incoterm || ''} data-invalid={!!err('incoterm')} aria-invalid={!!err('incoterm')}>
                <option value="" disabled>انتخاب کنید…</option>
                {INCOTERMS.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            </div>
            <FieldError name="incoterm" />
          </div>

          <div>
            <label htmlFor="transportMode" className="mb-2 block text-sm font-semibold">نوع حمل</label>
            <div className="relative">
              <select id="transportMode" name="transportMode" className={`${fieldCls('transportMode')} appearance-none pl-10`} defaultValue={values.transportMode || TRANSPORT[5]}>
                {TRANSPORT.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            </div>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="description" className="mb-2 block text-sm font-semibold">
              توضیحات تکمیلی <span className="text-red-500">*</span>
              <span className="font-normal text-muted-foreground">— مشخصات فنی، بسته‌بندی، زمان‌بندی مورد نظر و سایر نکات</span>
            </label>
            <textarea id="description" name="description" rows={5} defaultValue={values.description || ''} placeholder="توضیحات خود را اینجا بنویسید…" className={fieldCls('description')} data-invalid={!!err('description')} aria-invalid={!!err('description')} />
            <FieldError name="description" />
          </div>
        </div>
      </fieldset>

      {/* رضایت و ارسال */}
      <div className="rounded-2xl border border-navy-100 bg-white p-6 shadow-sm md:p-8">
        <label className="flex cursor-pointer items-start gap-3" data-invalid={!!err('consent')}>
          <input type="checkbox" name="consent" value="accepted" defaultChecked={values.consent === 'accepted'} className="mt-1.5 h-5 w-5 shrink-0 rounded border-input accent-navy-800" aria-invalid={!!err('consent')} />
          <span className="text-sm leading-7 text-foreground/85">
            <a href="/terms" className="font-bold text-navy-800 underline underline-offset-4 hover:text-navy-600">قوانین و حریم خصوصی</a> کوتاژیار را می‌پذیرم و می‌دانم که ثبت درخواست به معنای تأیید اصالت مدارک، تضمین امکان‌پذیری معامله یا تضمین نتیجه تجاری نیست.
          </span>
        </label>
        <FieldError name="consent" />

        {status === 'error' && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
            <p className="font-bold">
              {supabaseConfigured
                ? 'ثبت درخواست انجام نشد. اطلاعات واردشده حفظ شده است.'
                : 'تنظیمات اتصال سامانه کامل نیست.'}
            </p>

            <p className="mt-2 text-xs leading-6" dir="ltr">
              {debugError || 'جزئیات خطا دریافت نشد.'}
            </p>

            <p className="mt-2 text-xs leading-6">
              لطفاً از متن خطای بالا عکس بگیرید و برای بررسی ارسال کنید. تا مشخص شدن علت، درخواست شما ثبت‌شده محسوب نمی‌شود.
            </p>
          </div>
        )}

        <div className="mt-6 flex flex-col-reverse items-stretch justify-between gap-4 sm:flex-row sm:items-center">
          <p className="text-xs leading-6 text-muted-foreground sm:max-w-md">
            اطلاعات شما فقط برای بررسی اولیه و هماهنگی استفاده می‌شود و در اختیار اشخاص ثالث قرار نمی‌گیرد.
          </p>

          <button
            type="submit"
            disabled={status === 'submitting'}
            data-submitting={status === 'submitting'}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gold-500 px-8 py-4 text-sm font-bold text-navy-950 shadow-md shadow-gold-700/25 transition hover:bg-gold-400 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {status === 'submitting' ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                در حال ثبت…
              </>
            ) : (
              `ثبت ${text.title}`
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
