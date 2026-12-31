-- Keep the upload-validation helper outside PostgREST's exposed public schema.
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO anon, authenticated;

CREATE OR REPLACE FUNCTION private.is_pending_barter_listing(p_listing_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS 'SELECT EXISTS (SELECT 1 FROM public.barter_listings l WHERE l.id = p_listing_id AND l.status = ''pending'')';

REVOKE ALL ON FUNCTION private.is_pending_barter_listing(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_pending_barter_listing(uuid) TO anon, authenticated;

DROP POLICY IF EXISTS "Visitors can submit private barter contacts" ON public.barter_listing_contacts;
CREATE POLICY "Visitors can submit private barter contacts"
ON public.barter_listing_contacts FOR INSERT TO anon, authenticated
WITH CHECK ((SELECT private.is_pending_barter_listing(listing_id)));

DROP POLICY IF EXISTS "Visitors can upload barter listing images" ON storage.objects;
CREATE POLICY "Visitors can upload barter listing images"
ON storage.objects FOR INSERT TO anon, authenticated
WITH CHECK (
  bucket_id = 'barter-images'
  AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89aAbB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$'
  AND (storage.extension(name)) IN ('jpg','jpeg','png','webp')
  AND (SELECT private.is_pending_barter_listing(((storage.foldername(name))[1])::uuid))
);

DROP FUNCTION IF EXISTS public.is_pending_barter_listing(uuid);
