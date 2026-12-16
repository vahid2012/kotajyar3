/*
# Tighten anon grants on public_listings to read-only

1. Purpose
- The security posture review showed `anon` inherited table-wide INSERT, UPDATE and DELETE
  privileges on `public_listings` from the schema's default grants. RLS blocks every non-admin
  write today (the only write policies are gated on is_kotajyar_admin()), but grants are the
  first line of defense: a future policy mistake must not expose a public write path.

2. Security changes
- REVOKE INSERT, UPDATE, DELETE on `public.public_listings` from `anon`.
- Keep the SELECT grant: the public listings page reads active rows through the anon key.
- `authenticated` grants and all RLS policies are unchanged — admins keep full CRUD through
  the is_kotajyar_admin() policies.

3. Notes
- Idempotent: revoking an absent privilege succeeds silently. No data changes.
*/

REVOKE INSERT ON public.public_listings FROM anon;
REVOKE UPDATE ON public.public_listings FROM anon;
REVOKE DELETE ON public.public_listings FROM anon;
