import { useMemo, useState } from 'react';
import { ImagePlus, Loader2, X, CheckCircle2 } from 'lucide-react';
import { supabase, supabaseConfigured } from '@/lib/supabase';

const PROVINCES = ['آذربایجان شرقی','آذربایجان غربی','اردبیل','اصفهان','البرز','ایلام','بوشهر','تهران','چهارمحال و بختیاری','خراسان جنوبی','خراسان رضوی','خراسان شمالی','خوزستان','زنجان','سمنان','سیستان و بلوچستان','فارس','قزوین','قم','کردستان','کرمان','کرمانشاه','کهگیلویه و بویراحمد','گلستان','گیلان','لرستان','مازندران','مرکزی','هرمزگان','همدان','یزد'];
const CATEGORIES = ['کشاورزی و مواد غذایی','صنعتی و ماشین‌آلات','مواد اولیه و شیمیایی','ساختمانی و معدنی','لوازم و تجهیزات','خدمات','سایر'];
const field = 'w-full rounded-xl border border-input bg-white px-4 py-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15';

export default function BarterSubmissionForm() {
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const previews = useMemo(() => files.map(file => ({ file, url: URL.createObjectURL(file) })), [files]);

  function addFiles(list: FileList | null) {
    if (!list) return;
    setError('');
    const incoming = Array.from(list);
    if (files.length + incoming.length > 5) return setError('حداکثر ۵ تصویر می‌توانید انتخاب کنید.');
    if (incoming.some(file => !['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024)) {
      return setError('فقط تصویر JPG، PNG یا WebP تا حجم ۵ مگابایت مجاز است.');
    }
    setFiles(current => [...current, ...incoming]);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (!supabaseConfigured) return setError('اتصال پایگاه داده تنظیم نشده است.');
    if (files.length > 5) return setError('حداکثر ۵ تصویر مجاز است.');
    setBusy(true);
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const toEnglishDigits = (input: string) => input.replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit))).replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
    const value = toEnglishDigits(String(form.get('estimated_value_toman') || '')).replace(/[^0-9]/g, '');
    const phone = toEnglishDigits(String(form.get('phone') || '')).replace(/\s/g, '');
    try {
      if (!/^09\d{9}$/.test(phone)) throw new Error('شماره موبایل باید با ۰۹ شروع شود و ۱۱ رقم باشد.');
      if (value && (!Number.isSafeInteger(Number(value)) || Number(value) < 0)) throw new Error('ارزش تقریبی باید عدد معتبر و کوچک‌تری باشد.');\n      const listingId = crypto.randomUUID();
      const imagePaths = files.map(file => {
        const ext = file.type === 'image/jpeg' ? 'jpg' : file.type === 'image/png' ? 'png' : 'webp';
        return listingId + '/' + crypto.randomUUID() + '.' + ext;
      });
      const imageUrls = imagePaths.map(path => supabase.storage.from('barter-images').getPublicUrl(path).data.publicUrl);
      const { error: listingError } = await supabase.from('barter_listings').insert({
        id: listingId,
        title: String(form.get('title')).trim(),
        category: String(form.get('category')),
        description: String(form.get('description')).trim(),
        offered_quantity: form.get('offered_quantity') ? Number(form.get('offered_quantity')) : null,
        offered_unit: String(form.get('offered_unit') || '').trim() || null,
        wanted_items: String(form.get('wanted_items')).trim(),
        estimated_value_toman: value ? Number(value) : null,
        province: String(form.get('province')),
        city: String(form.get('city')).trim(),
        country: 'ایران',
        images: imageUrls,
        status: 'pending',
      });
      if (listingError) throw listingError;

      for (let index = 0; index < files.length; index += 1) {
        const { error: uploadError } = await supabase.storage.from('barter-images').upload(imagePaths[index], files[index], {
          contentType: files[index].type, cacheControl: '31536000', upsert: false,
        });
        if (uploadError) throw uploadError;
      }

      const { error: contactError } = await supabase.from('barter_listing_contacts').insert({
        listing_id: listingId,
        contact_name: String(form.get('contact_name')).trim(),
        phone,
      });
      if (contactError) throw contactError;
      setSuccess(true);
      setFiles([]);
      formElement.reset();
    } catch (err) {
      console.error('Barter submission failed:', err);
      setError(err instanceof Error ? err.message : 'ثبت آگهی انجام نشد. لطفاً دوباره تلاش کنید.');
    } finally {
      setBusy(false);
    }
  }

  if (success) return <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-8 text-center">
    <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
    <h3 className="mt-4 text-xl font-bold text-emerald-900">پیشنهاد شما ثبت شد</h3>
    <p className="mt-2 leading-8 text-emerald-800">پس از بررسی و تأیید، آگهی همراه با تصاویر در بازار تهاتر نمایش داده می‌شود. اطلاعات تماس شما عمومی نخواهد شد.</p>
    <button type="button" onClick={() => setSuccess(false)} className="mt-5 rounded-xl bg-navy-800 px-5 py-3 text-sm font-bold text-white">ثبت پیشنهاد دیگر</button>
  </div>;

  return <form onSubmit={submit} className="space-y-6">
    <div className="grid gap-5 md:grid-cols-2">
      <label className="block text-sm font-semibold">عنوان آگهی *
        <input name="title" required minLength={3} maxLength={160} className={field + ' mt-2'} placeholder="مثلاً تهاتر ۵ تن برنج با روغن" />
      </label>
      <label className="block text-sm font-semibold">دسته‌بندی *
        <select name="category" required className={field + ' mt-2'}><option value="">انتخاب کنید</option>{CATEGORIES.map(item => <option key={item}>{item}</option>)}</select>
      </label>
      <label className="block text-sm font-semibold">کالای قابل عرضه / مقدار
        <div className="mt-2 flex gap-2"><input name="offered_quantity" type="number" min="0.001" step="any" className={field} placeholder="مقدار" /><input name="offered_unit" maxLength={30} className={field} placeholder="واحد (تن، عدد...)" /></div>
      </label>
      <label className="block text-sm font-semibold">ارزش تقریبی کالا (تومان)
        <input name="estimated_value_toman" inputMode="numeric" pattern="[0-9۰-۹٠-٩,]*" className={field + ' mt-2'} placeholder="مثلاً ۲۵۰۰۰۰۰۰۰" />
      </label>
      <label className="block text-sm font-semibold">استان *
        <select name="province" required className={field + ' mt-2'}><option value="">انتخاب استان</option>{PROVINCES.map(item => <option key={item}>{item}</option>)}</select>
      </label>
      <label className="block text-sm font-semibold">شهر *
        <input name="city" required minLength={2} maxLength={80} className={field + ' mt-2'} placeholder="نام شهر" />
      </label>
      <label className="block text-sm font-semibold md:col-span-2">در ازای آن چه کالایی می‌خواهید؟ *
        <input name="wanted_items" required minLength={3} maxLength={500} className={field + ' mt-2'} placeholder="مثلاً میلگرد، مواد اولیه یا کالای توافقی" />
      </label>
      <label className="block text-sm font-semibold md:col-span-2">شرح کالا، کیفیت و شرایط مبادله *
        <textarea name="description" required minLength={20} maxLength={4000} rows={5} className={field + ' mt-2'} placeholder="مشخصات، کیفیت، زمان و شرایط تحویل را بنویسید..." />
      </label>
      <label className="block text-sm font-semibold">نام و نام خانوادگی *
        <input name="contact_name" required minLength={2} maxLength={100} className={field + ' mt-2'} placeholder="نام مسئول پاسخ‌گو" />
      </label>
      <label className="block text-sm font-semibold">شماره موبایل *
        <input name="phone" required inputMode="numeric" dir="ltr" pattern="[0-9۰-۹٠-٩]{11}" maxLength={11} className={field + ' mt-2 text-left'} placeholder="09123456789" />
      </label>
    </div>
    <div>
      <label className="flex cursor-pointer items-center gap-3 rounded-2xl border-2 border-dashed border-navy-200 p-5 hover:bg-navy-50">
        <ImagePlus className="h-8 w-8 text-gold-600" />
        <span><strong className="block text-sm">تصاویر کالا (اختیاری)</strong><small className="mt-1 block text-muted-foreground">تا ۵ تصویر JPG، PNG یا WebP؛ حداکثر ۵ مگابایت برای هر تصویر</small></span>
        <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={e => addFiles(e.target.files)} />
      </label>
      {previews.length > 0 && <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">{previews.map(({file,url}, index) => <div key={url} className="relative overflow-hidden rounded-xl border"><img src={url} alt={file.name} className="h-28 w-full object-cover" /><button type="button" onClick={() => setFiles(current => current.filter((_,i) => i !== index))} className="absolute left-1 top-1 rounded-full bg-black/70 p-1 text-white" aria-label="حذف تصویر"><X className="h-4 w-4" /></button></div>)}</div>}
    </div>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
    <p className="text-xs leading-6 text-muted-foreground">آگهی پس از بررسی مدیر منتشر می‌شود. نام و شماره تماس شما در صفحه عمومی نمایش داده نمی‌شود.</p>
    <button disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-gold-500 px-8 py-4 font-bold text-navy-950 disabled:opacity-60">{busy && <Loader2 className="h-4 w-4 animate-spin" />}ثبت پیشنهاد تهاتر</button>
  </form>;
}
