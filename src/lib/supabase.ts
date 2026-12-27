
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = String(
  import.meta.env.PUBLIC_SUPABASE_URL || ''
).trim();

const supabaseAnonKey = String(
  import.meta.env.PUBLIC_SUPABASE_ANON_KEY ||
  import.meta.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  ''
).trim();

const urlIsValid = /^https:\/\/[a-zA-Z0-9.-]+$/.test(supabaseUrl);
const keyIsValid = /^[\x21-\x7E]+$/.test(supabaseAnonKey);

export const supabaseConfigured = Boolean(urlIsValid && keyIsValid);

if (!urlIsValid) {
  console.error('Supabase URL is missing or invalid.');
}

if (!keyIsValid) {
  console.error('Supabase publishable key is missing or invalid.');
}

export const supabase = createClient(
  urlIsValid ? supabaseUrl : 'https://placeholder.supabase.co',
  keyIsValid ? supabaseAnonKey : 'placeholder-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: 'kotajyar-admin-auth',
    },
    global: {
      headers: {
        'X-Client-Info': 'kotajyar-web',
      },
    },
  }
);

export type DbRequestType = 'seller' | 'buyer';

export const REQUEST_TYPE_MAP: Record<'export' | 'import', DbRequestType> = {
  export: 'seller',
  import: 'buyer',
};

export const REQUEST_STATUSES = [
  'new',
  'reviewing',
  'introduced',
  'successful',
  'rejected',
] as const;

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
