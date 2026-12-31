-- Avoid invoking the admin SECURITY DEFINER helper for anonymous listing reads.
DROP POLICY IF EXISTS "Public can read active barter listings" ON public.barter_listings;
CREATE POLICY "Public can read active barter listings"
ON public.barter_listings FOR SELECT TO anon, authenticated
USING (
  status = 'active'
  OR ((SELECT auth.role()) = 'authenticated' AND (SELECT public.is_kotajyar_admin()))
);
