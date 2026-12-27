import { defineConfig } from 'astro/config';
import { loadEnv } from 'vite';
import { fileURLToPath } from 'node:url';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

import react from '@astrojs/react';
import tailwind from '@astrojs/tailwind';

const mode = process.env.NODE_ENV || 'production';
const fileEnv = loadEnv(mode, process.cwd(), '');

const supabaseUrl =
  process.env.PUBLIC_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  fileEnv.PUBLIC_SUPABASE_URL ||
  fileEnv.SUPABASE_URL ||
  fileEnv.VITE_SUPABASE_URL ||
  'https://iisfpfoeunrqmhpzjskv.supabase.co';

const supabaseAnonKey =
  process.env.PUBLIC_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.PUBLIC_SUPABASE_KEY ||
  process.env.SUPABASE_KEY ||
  process.env.ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  fileEnv.PUBLIC_SUPABASE_ANON_KEY ||
  fileEnv.SUPABASE_ANON_KEY ||
  fileEnv.PUBLIC_SUPABASE_KEY ||
  fileEnv.SUPABASE_KEY ||
  fileEnv.ANON_KEY ||
  fileEnv.VITE_SUPABASE_ANON_KEY ||
  '';

function walkHtml(dir, baseDir = dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (name === '_astro' || name === 'admin') continue;
      walkHtml(full, baseDir, out);
    } else if (name.endsWith('.html')) {
      out.push(relative(baseDir, full));
    }
  }
  return out;
}

function workingSitemap() {
  return {
    name: 'working-sitemap',
    hooks: {
      'astro:build:done': ({ dir }) => {
        const site = 'https://kotajyar.ir';
        const outDir = fileURLToPath(dir);
        const files = walkHtml(outDir);
        const seen = new Set();
        const urls = [];

        for (const rel of files) {
          if (rel === '404.html' || rel.endsWith('/404.html')) continue;
          let p = '/' + rel.split(sep).join('/');
          if (p.includes('/admin')) continue;
          if (p.endsWith('/index.html')) {
            p = p.slice(0, -'index.html'.length);
          } else if (p.endsWith('.html')) {
            p = p.slice(0, -'.html'.length) + '/';
          }
          if (!p.startsWith('/')) p = '/' + p;
          if (!p.endsWith('/')) p += '/';
          // Public listing pages are controlled by the dedicated indexable-listings sitemap.
          if (p.startsWith('/requests/')) continue;

          const fullUrl = encodeURI(p === '/' ? `${site}/` : `${site}${p}`);
          const html = readFileSync(join(outDir, rel), 'utf8');
          const robotsMatch = html.match(/<meta\s+name=["']robots["']\s+content=["']([^"']+)["']/i);
          if (robotsMatch?.[1].toLowerCase().includes('noindex')) continue;

          const canonicalMatch = html.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i);
          const canonicalUrl = canonicalMatch?.[1] ?? fullUrl;
          const normalizeUrl = (value) => {
            const parsed = new URL(value, site);
            const pathname = parsed.pathname.replace(/\/$/, '') || '/';
            return `${parsed.origin}${pathname}`;
          };

          // Include only indexable pages whose canonical points to themselves.
          if (normalizeUrl(canonicalUrl) !== normalizeUrl(fullUrl)) continue;

          if (!seen.has(canonicalUrl)) {
            seen.add(canonicalUrl);
            urls.push(`  <url><loc>${canonicalUrl}</loc></url>`);
          }
        }

        const sitemapXml = [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          ...urls,
          '</urlset>',
          '',
        ].join('\n');

        const indexXml = [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          `  <sitemap><loc>${site}/sitemap-0.xml</loc></sitemap>`,
          `  <sitemap><loc>${site}/sitemap-listings.xml</loc></sitemap>`,
          '</sitemapindex>',
          '',
        ].join('\n');

        writeFileSync(join(outDir, 'sitemap-0.xml'), sitemapXml, 'utf8');
        writeFileSync(join(outDir, 'sitemap-index.xml'), indexXml, 'utf8');
      },
    },
  };
}

export default defineConfig({
  site: 'https://kotajyar.ir',
  trailingSlash: 'ignore',
  integrations: [
    react(),
    tailwind({
      applyBaseStyles: false,
    }),
    workingSitemap(),
  ],
  vite: {
    define: {
      'import.meta.env.PUBLIC_SUPABASE_URL': JSON.stringify(supabaseUrl),
      'import.meta.env.PUBLIC_SUPABASE_ANON_KEY': JSON.stringify(supabaseAnonKey),
      'import.meta.env.SUPABASE_URL': JSON.stringify(supabaseUrl),
      'import.meta.env.SUPABASE_ANON_KEY': JSON.stringify(supabaseAnonKey),
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(supabaseUrl),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(supabaseAnonKey),
    },
  },
});
