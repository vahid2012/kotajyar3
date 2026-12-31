import { useState } from 'react';
import { KeyRound, Loader2, LogIn, ShieldAlert, LogOut } from 'lucide-react';
import { supabase, supabaseConfigured } from '@/lib/supabase';

export default function AdminLogin({ onLogin }: { onLogin?: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!supabaseConfigured) {
      setError('اتصال به سامانه پیکربندی نشده است. با مدیر سامانه در تماس باشید.');
      return;
    }
    if (!email || !password) {
      setError('ایمیل و گذرواژه الزامی است.');
      return;
    }

    setLoading(true);
    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (authError) throw authError;

      // Authorization: only a user registered in admin_users passes; RLS enforces it too.
      const { data: isAdmin, error: rpcError } = await supabase.rpc('is_kotajyar_admin');
      if (rpcError || !isAdmin) {
        await supabase.auth.signOut();
        throw new Error('not_admin');
      }

      onLogin?.();
    } catch (err) {
      if (err instanceof Error && err.message === 'not_admin') {
        setError('این حساب دسترسی مدیریتی ندارد.');
      } else {
        setError('ورود ناموفق بود. ایمیل یا گذرواژه را بررسی کنید.');
      }
      setPassword('');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mx-auto max-w-md rounded-3xl border border-navy-100 bg-white p-8 shadow-sm md:p-10">
      <div className="text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-navy-800 text-gold-400">
          <KeyRound className="h-7 w-7" aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-xl font-bold text-navy-900">ورود مدیر سامانه</h2>
        <p className="mt-2 text-sm leading-7 text-muted-foreground">
          این بخش مخصوص کارشناسان کوتاژیار است.
        </p>
      </div>

      <div className="mt-8 space-y-5">
        <div>
          <label htmlFor="admin-email" className="mb-2 block text-sm font-semibold">ایمیل</label>
          <input
            id="admin-email"
            type="email"
            dir="ltr"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-input bg-white px-4 py-3 text-sm outline-none transition focus:border-primary/60 focus:ring-2 focus:ring-primary/15"
            placeholder="admin@example.com"
          />
        </div>
        <div>
          <label htmlFor="admin-password" className="mb-2 block text-sm font-semibold">گذرواژه</label>
          <input
            id="admin-password"
            type="password"
            dir="ltr"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg border border-input bg-white px-4 py-3 text-sm outline-none transition focus:border-primary/60 focus:ring-2 focus:ring-primary/15"
            placeholder="••••••••"
          />
        </div>

        {error && (
          <p className="flex items-center gap-2 rounded-lg bg-red-50 px-4 py-3 text-sm font-semibold text-red-700" role="alert">
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-navy-800 px-6 py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-navy-700 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {loading ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              در حال ورود…
            </>
          ) : (
            <>
              <LogIn className="h-5 w-5" aria-hidden="true" />
              ورود به پنل مدیریت
            </>
          )}
        </button>
      </div>
    </form>
  );
}

export function AdminLogoutButton({ onLogout }: { onLogout: () => void }) {
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    setLoading(true);
    try {
      await supabase.auth.signOut();
    } finally {
      setLoading(false);
      onLogout();
    }
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={loading}
      className="inline-flex items-center gap-2 rounded-xl border border-navy-200 bg-white px-4 py-2 text-sm font-bold text-navy-800 transition hover:bg-navy-50 disabled:opacity-60"
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : (
        <LogOut className="h-4 w-4" aria-hidden="true" />
      )}
      خروج
    </button>
  );
}
