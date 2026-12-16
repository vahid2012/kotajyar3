/*
# Tighten anon grants on requests to insert-only

1. Purpose
- The `requests` table holds personal contact information (name, phone, company, email in payload).
- The security posture review showed the `anon` role holds table-wide SELECT, UPDATE and DELETE
  privileges inherited from the schema's default grants. RLS currently blocks anon from reading
  (no anon SELECT policy exists), but defense-in-depth requires the grants themselves to be
  restricted so a future policy mistake can never expose this data publicly.

2. Security changes
- REVOKE SELECT, UPDATE, DELETE on `public.requests` from `anon` — the public site only ever
  inserts new requests; it never reads or modifies them.
- Keep the existing column-scoped INSERT grant for `anon` (full_name, phone, company,
  request_code, request_type, payload, status, created_at) unchanged.
- `authenticated` grants and all RLS policies are unchanged: admins read/update through the
  `is_kotajyar_admin()` policies, and no anon SELECT policy exists, so the table stays
  read-protected for the public.

3. Notes
- This change is idempotent: revoking privileges that are already absent succeeds silently.
- No data is modified; only role privileges change.
*/

REVOKE SELECT ON public.requests FROM anon;
REVOKE UPDATE ON public.requests FROM anon;
REVOKE DELETE ON public.requests FROM anon;
