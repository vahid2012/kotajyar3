import type { APIRoute } from 'astro';
import { supabase, supabaseConfigured } from '@/lib/supabase';
import type { PublicListing } from '@/lib/listings';

interface Entry {
  loc: string;
  lastmod?: string;
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

/**
 * Lists only active, explicitly indexable public listings.
 * Static pages are maintained by the build-time sitemap generator.
 */
async function collectEntries(): Promise<Entry[]> {
  if (!supabaseConfigured) return [];

  const { data, error } = await supabase
    .from('public_listings')
    .select('slug, updated_at')
    .eq('status', 'active')
    .eq('is_indexable', true)
    .range(0, 999);

  if (error || !data) return [];

  return (data as Pick<PublicListing, 'slug' | 'updated_at'>[]).map((listing) => ({
    loc: `https://kotajyar.ir/requests/${encodeURIComponent(listing.slug)}`,
    lastmod: listing.updated_at,
  }));
}

export const GET: APIRoute = async () => {
  const entries = await collectEntries();
  const urls = entries
    .map((entry) => `  <url><loc>${escapeXml(entry.loc)}</loc>${entry.lastmod ? `<lastmod>${new Date(entry.lastmod).toISOString()}</lastmod>` : ''}</url>`)
    .join('\\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
