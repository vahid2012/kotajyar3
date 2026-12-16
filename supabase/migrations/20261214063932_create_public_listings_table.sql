/*
# Create public_listings table for admin-curated public marketplace

1. Purpose
- The `requests` table holds private requester data (name, phone, email, company) and must
  never be exposed to public visitors. This migration creates a separate, admin-curated
  `public_listings` table that holds ONLY fields an administrator explicitly approved for
  publication. Listings are never created automatically — every row starts as a draft that
  an administrator fills, previews, and publishes.

2. New Table: `public_listings`
- `id` (uuid, primary key, default gen_random_uuid())
- `request_id` (uuid, NOT NULL, UNIQUE, references public.requests(id)) — links the public
  listing back to the private request it was derived from; one listing per request.
- `listing_code` (text, NOT NULL, UNIQUE) — public reference code, e.g. LST-XXXX-XXXX.
- `slug` (text, NOT NULL, UNIQUE) — URL segment for the detail page /requests/{slug}.
- `request_type` (text, NOT NULL, CHECK in 'export','import') — public-facing type.
- `product_name` (text, NOT NULL) — public product name.
- `quantity` (numeric, nullable) — public quantity figure.
- `unit` (text, nullable) — unit label for the quantity.
- `price` (numeric, nullable) — nullable; omitted when the requester did not share a price.
- `currency` (text, nullable)
- `price_basis` (text, nullable) — e.g. FOB, CIF, EXW.
- `price_type` (text, nullable, CHECK in 'fixed','indicative','negotiable') — distinguishes
  confirmed prices from indicative ones so an indicative price is never presented as final.
- `origin_country` (text, nullable)
- `destination_country` (text, nullable)
- `payment_terms` (text, nullable)
- `description` (text, nullable) — admin-approved public description only.
- `status` (text, NOT NULL, DEFAULT 'draft', CHECK in 'draft','active','completed','expired','rejected')
- `is_indexable` (boolean, NOT NULL, DEFAULT false) — only indexable+active listings appear
  in the sitemap; search engines get noindex otherwise.
- `published_at` (timestamptz, nullable)
- `updated_at` (timestamptz, NOT NULL, DEFAULT now()) — kept current by trigger.
- `created_at` (timestamptz, NOT NULL, DEFAULT now())

3. Indexes
- Unique indexes back the UNIQUE constraints on request_id, listing_code and slug.
- B-tree indexes on `status`, `request_type`, and `created_at DESC` for the public list query.

4. Updated-at trigger
- `set_public_listings_updated_at()` sets `updated_at = now()` before every UPDATE.

5. Security (RLS)
- RLS enabled. Public visitors (anon, authenticated non-admins):
  - SELECT only rows with `status = 'active'` (published listings only).
  - NO insert, update or delete — a visitor can never modify listings.
- Administrators (authenticated passing `is_kotajyar_admin()`, the existing SECURITY DEFINER
  function): full SELECT, INSERT, UPDATE, DELETE for the publishing workflow.
- Grants: `anon` gets SELECT only; `authenticated` gets SELECT, INSERT, UPDATE, DELETE
  (RLS gates every verb on admin status). No service_role grants (no edge function reads).
- Private requester data (full_name, phone, email, company, payload) never enters this
  table, so even a full read of it leaks nothing private.

6. Notes
- Fully idempotent: IF NOT EXISTS / DROP POLICY IF EXISTS / OR REPLACE trigger function.
- No data migration: the table starts empty; administrators create listings from the panel.
*/

CREATE TABLE IF NOT EXISTS public.public_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL UNIQUE REFERENCES public.requests(id) ON DELETE CASCADE,
  listing_code text NOT NULL UNIQUE,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]{3,120}$'),
  request_type text NOT NULL CHECK (request_type IN ('export','import')),
  product_name text NOT NULL CHECK (char_length(product_name) <= 200),
  quantity numeric CHECK (quantity IS NULL OR quantity >= 0),
  unit text CHECK (unit IS NULL OR char_length(unit) <= 50),
  price numeric CHECK (price IS NULL OR price >= 0),
  currency text CHECK (currency IS NULL OR char_length(currency) <= 10),
  price_basis text CHECK (price_basis IS NULL OR char_length(price_basis) <= 50),
  price_type text CHECK (price_type IS NULL OR price_type IN ('fixed','indicative','negotiable')),
  origin_country text CHECK (origin_country IS NULL OR char_length(origin_country) <= 100),
  destination_country text CHECK (destination_country IS NULL OR char_length(destination_country) <= 100),
  payment_terms text CHECK (payment_terms IS NULL OR char_length(payment_terms) <= 300),
  description text CHECK (description IS NULL OR char_length(description) <= 5000),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','completed','expired','rejected')),
  is_indexable boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_public_listings_status ON public.public_listings (status);
CREATE INDEX IF NOT EXISTS idx_public_listings_request_type ON public.public_listings (request_type);
CREATE INDEX IF NOT EXISTS idx_public_listings_created_at ON public.public_listings (created_at DESC);

CREATE OR REPLACE FUNCTION public.set_public_listings_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_public_listings_updated_at ON public.public_listings;
CREATE TRIGGER trg_public_listings_updated_at
BEFORE UPDATE ON public.public_listings
FOR EACH ROW
EXECUTE FUNCTION public.set_public_listings_updated_at();

ALTER TABLE public.public_listings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view active listings" ON public.public_listings;
CREATE POLICY "Public can view active listings"
ON public.public_listings FOR SELECT
TO anon, authenticated
USING (status = 'active');

DROP POLICY IF EXISTS "Admins can view all listings" ON public.public_listings;
CREATE POLICY "Admins can view all listings"
ON public.public_listings FOR SELECT
TO authenticated
USING (is_kotajyar_admin());

DROP POLICY IF EXISTS "Admins can create listings" ON public.public_listings;
CREATE POLICY "Admins can create listings"
ON public.public_listings FOR INSERT
TO authenticated
WITH CHECK (is_kotajyar_admin());

DROP POLICY IF EXISTS "Admins can update listings" ON public.public_listings;
CREATE POLICY "Admins can update listings"
ON public.public_listings FOR UPDATE
TO authenticated
USING (is_kotajyar_admin())
WITH CHECK (is_kotajyar_admin());

DROP POLICY IF EXISTS "Admins can delete listings" ON public.public_listings;
CREATE POLICY "Admins can delete listings"
ON public.public_listings FOR DELETE
TO authenticated
USING (is_kotajyar_admin());

GRANT SELECT ON public.public_listings TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.public_listings TO authenticated;
