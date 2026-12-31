-- The barter marketplace is text-only: remove all user media upload infrastructure.
DROP POLICY IF EXISTS "Public can view barter listing images" ON storage.objects;
DROP POLICY IF EXISTS "Visitors can upload barter listing images" ON storage.objects;
DROP POLICY IF EXISTS "Admins can delete barter listing images" ON storage.objects;

DELETE FROM storage.objects WHERE bucket_id = 'barter-images';
DELETE FROM storage.buckets WHERE id = 'barter-images';

ALTER TABLE public.barter_listings DROP COLUMN IF EXISTS images;
