-- The barter marketplace is text-only: disable user media uploads and remove image metadata.
DROP POLICY IF EXISTS "Public can view barter listing images" ON storage.objects;
DROP POLICY IF EXISTS "Visitors can upload barter listing images" ON storage.objects;
DROP POLICY IF EXISTS "Admins can delete barter listing images" ON storage.objects;

-- Keep any pre-existing objects private rather than deleting storage data directly.
UPDATE storage.buckets
SET public = false
WHERE id = 'barter-images';

ALTER TABLE public.barter_listings DROP COLUMN IF EXISTS images;
