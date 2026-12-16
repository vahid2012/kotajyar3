import type { APIRoute } from 'astro';
import { supabase, supabaseConfigured } from '@/lib/supabase';
import type { PublicListing } from '@/lib/listings';

interface Entry {
  loc: string;
  lastmod?: string;
}

/**
 * Lists sitemap entries for static pages plus active, indexable listing pages.
 * Inactive, expired, draft, rejected and non-indexable listings are excluded.
 */
async function collectEntries(): Promise<Entry[]> {
  const staticPages: Entry[] = [
    '',
    '/how-it-works',
    '/services',
    '/fees',
    '/requests',
    '/document-review',
    '/about',
    '/contact',
    '/terms',
  ].map((p) => ({ loc: `https://kotajyar.com${p}` }));

  if (!supabaseConfigured) return staticPages;

  const { data, error } = await supabase
    .from('public_listings')
    .select('slug, updated_at')
    .eq('status', 'active')
    .eq('is_indexable', true)
    .range(0, 999);

  if (error || !data) return staticPages;

  const listingPages: Entry[] = (data as Pick<PublicListing, 'slug' | 'updated_at'>[]).map((l) => ({
    loc: `https://kotajyar.com/requests/${l.slug}`,
    lastmod: l.updated_at,
  }));

  return [...staticPages, ...listingPages];
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export const GET: APIRoute = async () => {
  const entries = await collectEntries();
  const urls = entries
    .map(
      (e) =>
        `  <url><loc>${escapeXml(e.loc)}</loc>${
          e.lastmod ? `<lastmod>${new Date(e.lastmod).toISOString()}</lastmod>` : ''
        }</url>`,
    )
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
