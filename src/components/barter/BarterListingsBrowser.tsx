import { useEffect, useMemo, useState } from 'react';
import { Search, MapPin, RefreshCw } from 'lucide-react';
import { supabase, supabaseConfigured } from '@/lib/supabase';

type Listing = {
  id: string; title: string; category: string; description: string;
  offered_quantity: number | null; offered_unit: string | null;
  wanted_items: string; estimated_value_toman: number | null;
  province: string; city: string; images: string[]; created_at: string;
};
const number = (n: number) => n.toLocaleString('fa-IR');
const field = 'w-full rounded-xl border border-input bg-white px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/15';

export default function BarterListingsBrowser() {
  const [items, setItems] = useState<Listing[]>([]);
  const [query, setQuery] = useState('');
  const [province, setProvince] = useState('');
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true); setError('');
    if (!supabaseConfigured) { setError('اتصال پایگاه داده تنظیم نشده است.'); setLoading(false); return; }
    const { data, error } = await supabase.from('barter_listings')
      .select('id,title,category,description,offered_quantity,offered_unit,wanted_items,estimated_value_toman,province,city,images,created_at')
      .eq('status','active').order('created_at',{ascending:false}).limit(100);
    if (error) setError('دریافت آگهی‌ها ناموفق بود. لطفاً بعداً تلاش کنید.');
    else setItems((data || []) as Listing[]);
    setLoading(false);
  }
  useEffect(() => { void load(); }, []);

  const categories = useMemo(() => Array.from(new Set(items.map(x => x.category))).sort(), [items]);
  const shown = items.filter(item => {
    const q = query.trim().toLocaleLowerCase('fa');
    return (!q || [item.title,item.wanted_items,item.description].some(v => v.toLocaleLowerCase('fa').includes(q)))
      && (!province || item.province === province)
      && (!category || item.category === category);
  });

  return <div className="space-y-7">
    <div className="grid gap-3 rounded-2xl border border-navy-100 bg-white p-4 md:grid-cols-3">
      <label className="relative"><Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><input value={query} onChange={e=>setQuery(e.target.value)} className={field+' pr-10'} placeholder="جستجوی کالا یا کالای درخواستی" /></label>
      <select value={province} onChange={e=>setProvince(e.target.value)} className={field}><option value="">همه استان‌ها</option>{['آذربایجان شرقی','آذربایجان غربی','اردبیل','اصفهان','البرز','ایلام','بوشهر','تهران','چهارمحال و بختیاری','خراسان جنوبی','خراسان رضوی','خراسان شمالی','خوزستان','زنجان','سمنان','سیستان و بلوچستان','فارس','قزوین','قم','کردستان','کرمان','کرمانشاه','کهگیلویه و بویراحمد','گلستان','گیلان','لرستان','مازندران','مرکزی','هرمزگان','همدان','یزد'].map(x=><option key={x}>{x}</option>)}</select>
      <select value={category} onChange={e=>setCategory(e.target.value)} className={field}><option value="">همه دسته‌ها</option>{categories.map(x=><option key={x}>{x}</option>)}</select>
    </div>
    {loading && <p className="py-10 text-center text-muted-foreground">در حال دریافت پیشنهادها...</p>}
    {error && <div className="rounded-xl bg-red-50 p-5 text-center text-sm text-red-700">{error}<button onClick={load} className="mr-3 inline-flex items-center gap-1 font-bold"><RefreshCw className="h-4 w-4" />تلاش دوباره</button></div>}
    {!loading && !error && shown.length === 0 && <div className="rounded-2xl border border-dashed p-10 text-center"><h3 className="font-bold text-navy-900">هنوز آگهی تأییدشده‌ای وجود ندارد</h3><p className="mt-2 text-sm text-muted-foreground">پس از ثبت و تأیید پیشنهادها، تصاویر و جزئیات آن‌ها در این بخش نمایش داده می‌شود.</p></div>}
    {!loading && !error && shown.length > 0 && <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{shown.map(item=><article key={item.id} className="overflow-hidden rounded-2xl border border-navy-100 bg-white shadow-sm">
      {item.images?.length ? <div className="grid aspect-[16/9] grid-cols-2 gap-1 overflow-hidden bg-navy-50">{item.images.slice(0,4).map((src,i)=><img key={src} src={src} alt={item.title+' - تصویر '+(i+1)} loading="lazy" className={'h-full min-h-0 w-full object-cover '+(item.images.length===1?'col-span-2':'')} />)}</div> : <div className="flex aspect-[16/9] items-center justify-center bg-navy-50 text-sm text-muted-foreground">تصویری ثبت نشده است</div>}
      <div className="space-y-3 p-5"><div className="flex items-center justify-between gap-2"><span className="rounded-full bg-gold-50 px-3 py-1 text-xs font-bold text-gold-800">{item.category}</span><span className="flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3.5 w-3.5" />{item.city}، {item.province}</span></div>
        <h3 className="text-lg font-bold text-navy-900">{item.title}</h3><p className="text-sm leading-7 text-foreground/75">{item.description}</p>
        {item.offered_quantity && <p className="text-sm"><b>مقدار قابل عرضه:</b> {number(item.offered_quantity)} {item.offered_unit || ''}</p>}
        <div className="rounded-xl bg-emerald-50 p-3"><p className="text-xs font-bold text-emerald-800">کالای موردنیاز در مقابل</p><p className="mt-1 text-sm text-emerald-900">{item.wanted_items}</p></div>
        {item.estimated_value_toman !== null && <p className="text-sm"><b>ارزش تقریبی:</b> {number(item.estimated_value_toman)} تومان</p>}
        <p className="border-t pt-3 text-xs text-muted-foreground">ایران · {new Date(item.created_at).toLocaleDateString('fa-IR')}</p>
      </div>
    </article>)}</div>}
  </div>;
}
