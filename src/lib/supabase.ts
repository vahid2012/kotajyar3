import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.PUBLIC_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const supabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

// During the static build the PUBLIC_ env vars are absent; createClient throws on an
// empty URL, so fall back to placeholders. Every runtime code path is gated on
// supabaseConfigured, so the placeholder client is never actually used.
export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  },
);

/** Internal request_type values stored in the database (existing constraint). */
export type DbRequestType = 'seller' | 'buyer';

export const REQUEST_TYPE_MAP: Record<'export' | 'import', DbRequestType> = {
  export: 'seller',
  import: 'buyer',
};

export const REQUEST_STATUSES = ['new', 'reviewing', 'introduced', 'successful', 'rejected'] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const STATUS_LABELS: Record<RequestStatus, string> = {
  new: 'جدید',
  reviewing: 'در حال بررسی',
  introduced: 'معرفی‌شده',
  successful: 'موفق',
  rejected: 'ردشده',
};

export interface RequestRow {
  id: string;
  request_code: string;
  request_type: DbRequestType;
  full_name: string;
  phone: string;
  company: string;
  payload: Record<string, unknown>;
  status: RequestStatus;
  created_at: string;
}
