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
const PAGE_SIZE = 1000;
const MAX_SITEMAP_URLS = 50_000;

async function collectEntries(): Promise<Entry[]> {
  if (!supabaseConfigured) return [];

  const listings: Pick<PublicListing, 'slug' | 'updated_at'>[] = [];

  // Supabase/PostgREST responses are commonly capped at 1,000 rows.
  // Page through the full eligible set instead of silently omitting
  // every public listing after the first 1,000.
  for (let offset = 0; offset < MAX_SITEMAP_URLS; offset += PAGE_SIZE) {
    const end = Math.min(offset + PAGE_SIZE, MAX_SITEMAP_URLS) - 1;
    const { data, error } = await supabase
      .from('public_listings')
      .select('slug, updated_at')
      .eq('status', 'active')
      .eq('is_indexable', true)
      .order('slug', { ascending: true })
      .range(offset, end);

    if (error || !data) return [];

    listings.push(...(data as Pick<PublicListing, 'slug' | 'updated_at'>[]));

    if (data.length < PAGE_SIZE || listings.length >= MAX_SITEMAP_URLS) break;
  }

  return listings.map((listing) => {
    const parsedLastmod = listing.updated_at ? new Date(listing.updated_at) : null;
    const lastmod =
      parsedLastmod && !Number.isNaN(parsedLastmod.getTime())
        ? parsedLastmod.toISOString()
        : undefined;

    return {
      loc: `https://kotajyar.ir/requests/${encodeURIComponent(listing.slug)}`,
      lastmod,
    };
  });
}

export const GET: APIRoute = async () => {
  const entries = await collectEntries();
  const urls = entries
    .map((entry) => `  <url><loc>${escapeXml(entry.loc)}</loc>${entry.lastmod ? `<lastmod>${new Date(entry.lastmod).toISOString()}</lastmod>` : ''}</url>`)
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
