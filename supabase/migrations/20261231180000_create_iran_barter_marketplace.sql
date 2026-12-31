-- Iran-only barter marketplace. Public rows contain no personal contact data.
CREATE TABLE IF NOT EXISTS public.barter_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 160),
  category text NOT NULL CHECK (char_length(category) <= 80),
  description text NOT NULL CHECK (char_length(description) BETWEEN 20 AND 4000),
  offered_quantity numeric CHECK (offered_quantity IS NULL OR offered_quantity > 0),
  offered_unit text CHECK (offered_unit IS NULL OR char_length(offered_unit) <= 30),
  wanted_items text NOT NULL CHECK (char_length(wanted_items) BETWEEN 3 AND 500),
  estimated_value_toman bigint CHECK (estimated_value_toman IS NULL OR estimated_value_toman >= 0),
  province text NOT NULL CHECK (char_length(province) BETWEEN 2 AND 60),
  city text NOT NULL CHECK (char_length(city) BETWEEN 2 AND 80),
  country text NOT NULL DEFAULT 'ایران' CHECK (country = 'ایران'),
  images text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','rejected','completed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_barter_listings_public ON public.barter_listings (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_barter_listings_category ON public.barter_listings (category, province);

CREATE TABLE IF NOT EXISTS public.barter_listing_contacts (
  listing_id uuid PRIMARY KEY REFERENCES public.barter_listings(id) ON DELETE CASCADE,
  contact_name text NOT NULL CHECK (char_length(contact_name) BETWEEN 2 AND 100),
  phone text NOT NULL CHECK (phone ~ '^09[0-9]{9}$'),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.barter_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.barter_listing_contacts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read active barter listings" ON public.barter_listings;
CREATE POLICY "Public can read active barter listings"
ON public.barter_listings FOR SELECT TO anon, authenticated
USING (status = 'active' OR (auth.role() = 'authenticated' AND public.is_kotajyar_admin()));

DROP POLICY IF EXISTS "Visitors can submit pending barter listings" ON public.barter_listings;
CREATE POLICY "Visitors can submit pending barter listings"
ON public.barter_listings FOR INSERT TO anon, authenticated
WITH CHECK (status = 'pending' AND country = 'ایران');

DROP POLICY IF EXISTS "Admins manage barter listings" ON public.barter_listings;
CREATE POLICY "Admins manage barter listings"
ON public.barter_listings FOR ALL TO authenticated
USING (public.is_kotajyar_admin())
WITH CHECK (public.is_kotajyar_admin());

CREATE OR REPLACE FUNCTION public.is_pending_barter_listing(p_listing_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS 'SELECT EXISTS (SELECT 1 FROM public.barter_listings l WHERE l.id = p_listing_id AND l.status = ''pending'')';
REVOKE ALL ON FUNCTION public.is_pending_barter_listing(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_pending_barter_listing(uuid) TO anon, authenticated;

DROP POLICY IF EXISTS "Visitors can submit private barter contacts" ON public.barter_listing_contacts;
CREATE POLICY "Visitors can submit private barter contacts"
ON public.barter_listing_contacts FOR INSERT TO anon, authenticated
WITH CHECK (public.is_pending_barter_listing(listing_id));

DROP POLICY IF EXISTS "Admins can read private barter contacts" ON public.barter_listing_contacts;
CREATE POLICY "Admins can read private barter contacts"
ON public.barter_listing_contacts FOR SELECT TO authenticated
USING (public.is_kotajyar_admin());

DROP POLICY IF EXISTS "Admins manage private barter contacts" ON public.barter_listing_contacts;
CREATE POLICY "Admins manage private barter contacts"
ON public.barter_listing_contacts FOR ALL TO authenticated
USING (public.is_kotajyar_admin())
WITH CHECK (public.is_kotajyar_admin());

GRANT SELECT, INSERT ON public.barter_listings TO anon;
GRANT SELECT, INSERT ON public.barter_listings TO authenticated;
GRANT UPDATE, DELETE ON public.barter_listings TO authenticated;
GRANT INSERT ON public.barter_listing_contacts TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.barter_listing_contacts TO authenticated;

-- Public bucket: images are intentionally public once uploaded, but listing visibility
-- is still controlled by the table's moderation status.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('barter-images', 'barter-images', true, 5242880, ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp'];

DROP POLICY IF EXISTS "Public can view barter listing images" ON storage.objects;
CREATE POLICY "Public can view barter listing images"
ON storage.objects FOR SELECT TO anon, authenticated
USING (bucket_id = 'barter-images');

DROP POLICY IF EXISTS "Visitors can upload barter listing images" ON storage.objects;
CREATE POLICY "Visitors can upload barter listing images"
ON storage.objects FOR INSERT TO anon, authenticated
WITH CHECK (
  bucket_id = 'barter-images'
  AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89aAbB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}

DROP POLICY IF EXISTS "Admins can delete barter listing images" ON storage.objects;
CREATE POLICY "Admins can delete barter listing images"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'barter-images' AND public.is_kotajyar_admin());

  AND (storage.extension(name)) IN ('jpg','jpeg','png','webp')
  AND public.is_pending_barter_listing(((storage.foldername(name))[1])::uuid)
);

DROP POLICY IF EXISTS "Admins can delete barter listing images" ON storage.objects;
CREATE POLICY "Admins can delete barter listing images"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'barter-images' AND public.is_kotajyar_admin());
