/** Listing statuses stored in public_listings. */
export const LISTING_STATUSES = ['draft', 'active', 'completed', 'expired', 'rejected'] as const;
export type ListingStatus = (typeof LISTING_STATUSES)[number];

export const LISTING_STATUS_LABELS: Record<ListingStatus, string> = {
  draft: 'پیش‌نویس',
  active: 'منتشرشده',
  completed: 'تکمیل‌شده',
  expired: 'منقضی‌شده',
  rejected: 'ردشده',
};

export const PRICE_TYPE_LABELS: Record<'fixed' | 'indicative' | 'negotiable', string> = {
  fixed: 'قیمت قطعی',
  indicative: 'قیمت تقریبی (قطعی نیست)',
  negotiable: 'قیمت قابل مذاکره',
};

/** Public listing row as read through the anon key (active only) or as admin. */
export interface PublicListing {
  id: string;
  request_id: string;
  listing_code: string;
  slug: string;
  request_type: 'export' | 'import';
  product_name: string;
  quantity: number | null;
  unit: string | null;
  price: number | null;
  currency: string | null;
  price_basis: string | null;
  price_type: 'fixed' | 'indicative' | 'negotiable' | null;
  origin_country: string | null;
  destination_country: string | null;
  payment_terms: string | null;
  description: string | null;
  status: ListingStatus;
  is_indexable: boolean;
  published_at: string | null;
  updated_at: string;
  created_at: string;
}

/** Produces a URL-safe slug like `پسته` -> not allowed, so uses transliteration-free fallback. */
export function slugifyListing(input: string): string {
  // Keep Persian/letters: replace spaces with dashes, drop URL-unsafe punctuation.
  const base = input
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/[^\p{L}\p{N}-]+/gu, '')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return base || 'listing';
}

export const WHATSAPP_NUMBER = '989143403431';

/** Builds the wa.me link with the listing code prefilled. */
export function listingWhatsAppLink(listingCode: string): string {
  const text = `درخواست ارتباط با کوتاژیار — کد آگهی: ${listingCode}`;
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}
