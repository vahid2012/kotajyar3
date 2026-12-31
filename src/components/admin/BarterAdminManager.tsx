import { useEffect, useState } from 'react';
import { Loader2, RefreshCw, ExternalLink } from 'lucide-react';
import { supabase } from '@/lib/supabase';

type Row = {
  id: string; title: string; category: string; description: string;
  wanted_items: string; province: string; city: string; images: string[];
  status: 'pending' | 'active' | 'rejected' | 'completed'; created_at: string;
};
type Contact = { listing_id: string; contact_name: string; phone: string };

export default function BarterAdminManager() {
  const [rows,setRows]=useState<Row[]>([]);
  const [contacts,setContacts]=useState<Record<string,Contact>>({});
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState<string|null>(null);
  const [error,setError]=useState('');

  async function load() {
    setLoading(true); setError('');
    const [listingResult,contactResult]=await Promise.all([
      supabase.from('barter_listings').select('*').order('created_at',{ascending:false}).limit(200),
      supabase.from('barter_listing_contacts').select('*'),
    ]);
    if(listingResult.error || contactResult.error) {
      setError('دریافت پیشنهادهای تهاتر ممکن نشد؛ مجوز مدیر و اجرای migration را بررسی کنید.');
    } else {
      setRows((listingResult.data||[]) as Row[]);
      setContacts(Object.fromEntries(((contactResult.data||[]) as Contact[]).map(x=>[x.listing_id,x])));
    }
    setLoading(false);
  }
  useEffect(()=>{void load();},[]);

  async function setStatus(row:Row,status:Row['status']) {
    setBusy(row.id);
    const {error}=await supabase.from('barter_listings').update({status}).eq('id',row.id);
    if(error) setError('تغییر وضعیت انجام نشد.');
    else setRows(current=>current.map(item=>item.id===row.id?{...item,status}:item));
    setBusy(null);
  }

  if(loading) return <div className="py-16 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin" /></div>;
  return <div className="space-y-5">
    <div className="flex items-center justify-between gap-3"><div><h3 className="text-lg font-bold text-navy-900">مدیریت بازار تهاتر ایران</h3><p className="mt-1 text-xs text-muted-foreground">آگهی‌های تازه با وضعیت «در انتظار بررسی» منتشر نمی‌شوند.</p></div><button onClick={load} className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-bold"><RefreshCw className="h-4 w-4" />به‌روزرسانی</button></div>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
    {rows.length===0 && <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">هنوز پیشنهاد تهاتری ثبت نشده است.</p>}
    {rows.map(row=><article key={row.id} className="rounded-2xl border border-navy-100 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h4 className="font-bold text-navy-900">{row.title}</h4><p className="mt-1 text-xs text-muted-foreground">{row.category} · {row.city}، {row.province} · {new Date(row.created_at).toLocaleDateString('fa-IR')}</p></div><span className={'rounded-full px-3 py-1 text-xs font-bold '+(row.status==='active'?'bg-emerald-50 text-emerald-700':row.status==='pending'?'bg-amber-50 text-amber-800':'bg-slate-100 text-slate-700')}>{row.status==='active'?'منتشرشده':row.status==='pending'?'در انتظار بررسی':row.status==='rejected'?'ردشده':'تکمیل‌شده'}</span></div>
      <p className="mt-3 text-sm leading-7">{row.description}</p><p className="mt-2 text-sm"><b>کالای درخواستی:</b> {row.wanted_items}</p>
      {row.images?.length>0 && <div className="mt-3 flex flex-wrap gap-2">{row.images.map(src=><a key={src} href={src} target="_blank" rel="noreferrer"><img src={src} alt={row.title} className="h-20 w-24 rounded-lg object-cover" /></a>)}</div>}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4"><div className="text-sm"><b>تماس خصوصی:</b> {contacts[row.id] ? contacts[row.id].contact_name+' · '+contacts[row.id].phone : 'اطلاعات تماس ثبت نشده'}</div><div className="flex flex-wrap gap-2">
        {row.status!=='active' && <button disabled={busy===row.id} onClick={()=>setStatus(row,'active')} className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{busy===row.id?'...':'تأیید و انتشار'}</button>}
        {row.status!=='rejected' && <button disabled={busy===row.id} onClick={()=>setStatus(row,'rejected')} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-700 disabled:opacity-50">رد آگهی</button>}
        {row.status==='active' && <button disabled={busy===row.id} onClick={()=>setStatus(row,'completed')} className="rounded-lg border px-3 py-2 text-xs font-bold">تکمیل‌شده</button>}
      </div></div>
    </article>)}
  </div>;
}
