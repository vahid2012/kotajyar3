/*
# Create requests table + admin authorization for Kotajyar

1. New Tables
- `public.requests` — trade declaration (کوتاژ) requests submitted from the public forms
  - `id` (uuid, primary key, default gen_random_uuid())
  - `request_code` (text, unique, not null) — public tracking code, e.g. KTY-260101-AB12
  - `request_type` (text, not null) — internal value: 'seller' (export form) or 'buyer' (import form)
  - `full_name` (text, not null) — applicant name
  - `phone` (text, not null) — applicant phone
  - `company` (text, not null) — company / trade name
  - `payload` (jsonb, not null) — all remaining form fields (product, country, incoterm, fees snapshot, ...)
  - `status` (text, not null, default 'new') — one of: new | reviewing | introduced | successful | rejected
  - `created_at` (timestamptz, default now())

2. New Functions
- `public.is_kotajyar_admin()` — SECURITY DEFINER, STABLE; returns true only when the caller
  is authenticated and their auth.users email is the authorized admin email.

3. Security (RLS + grants)
- RLS enabled on `requests`.
- anon: INSERT-only on the submission columns; NO SELECT, UPDATE or DELETE (public visitors
  can submit a request but can never read back private data).
- authenticated: SELECT (all columns) and UPDATE (status, payload) only when
  `is_kotajyar_admin()` is true. Everyone else sees zero rows.
- `is_kotajyar_admin()` is revoked from PUBLIC/anon and granted to authenticated only.

4. Important notes
- The existing business constraint is preserved: request_type accepts 'buyer' and 'seller'.
  Export form → 'seller', import form → 'buyer' (Persian labels unchanged).
- No refund rules or payment deadlines are modeled; payment status lives inside `payload`.
*/

CREATE TABLE IF NOT EXISTS public.requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_code text NOT NULL UNIQUE,
  request_type text NOT NULL CHECK (request_type IN ('buyer', 'seller')),
  full_name text NOT NULL,
  phone text NOT NULL,
  company text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewing', 'introduced', 'successful', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS requests_request_code_idx ON public.requests (request_code);
CREATE INDEX IF NOT EXISTS requests_status_idx ON public.requests (status);
CREATE INDEX IF NOT EXISTS requests_request_type_idx ON public.requests (request_type);

ALTER TABLE public.requests ENABLE ROW LEVEL SECURITY;

-- Admin authorization function (checked by policies and by the admin UI)
CREATE OR REPLACE FUNCTION public.is_kotajyar_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM auth.users
    WHERE id = auth.uid()
      AND lower((email)::text) = 'sanat.abr@gmail.com'
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_kotajyar_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_kotajyar_admin() TO authenticated;

-- Public form submissions: insert-only, restricted columns, no read-back
GRANT INSERT (request_code, request_type, full_name, phone, company, payload) ON public.requests TO anon;

DROP POLICY IF EXISTS "Public can submit requests" ON public.requests;
CREATE POLICY "Public can submit requests"
ON public.requests FOR INSERT
TO anon
WITH CHECK (
  request_type IN ('buyer', 'seller')
  AND char_length(full_name) BETWEEN 2 AND 120
  AND phone ~ '^0[0-9]{10}$'
);

-- Admin: full read
GRANT SELECT ON public.requests TO authenticated;

DROP POLICY IF EXISTS "Admins can view requests" ON public.requests;
CREATE POLICY "Admins can view requests"
ON public.requests FOR SELECT
TO authenticated
USING (public.is_kotajyar_admin());

-- Admin: may update only the workflow columns (status + payload), never identity columns
GRANT UPDATE (status, payload) ON public.requests TO authenticated;

DROP POLICY IF EXISTS "Admins can update requests" ON public.requests;
CREATE POLICY "Admins can update requests"
ON public.requests FOR UPDATE
TO authenticated
USING (public.is_kotajyar_admin())
WITH CHECK (public.is_kotajyar_admin());
