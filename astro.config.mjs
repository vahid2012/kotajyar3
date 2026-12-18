import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import react from '@astrojs/react';
import tailwind from '@astrojs/tailwind';

function customSitemap() {
  return {
    name: 'custom-sitemap',
    hooks: {
      'astro:build:done': ({ dir, routes = [] }) => {
        const site = 'https://kotajyar.ir';
        const seen = new Set();
        const urls = [];

        for (const r of routes) {
          const path = typeof r === 'string' ? r : r.pathname;
          if (!path) continue;
          if (path.includes('/admin')) continue;
          if (path.includes('/knowledge/')) continue;
          if (path.startsWith('/_') || path.includes('/_astro/')) continue;
          if (path.endsWith('.xml') || path.endsWith('.json') || path.endsWith('.html')) continue;
          if (path === '/404' || path === '/404/') continue;

          let cleanPath = path.startsWith('/') ? path : `/${path}`;
          if (!cleanPath.endsWith('/')) cleanPath += '/';

          const fullUrl = cleanPath === '/' ? `${site}/` : `${site}${cleanPath}`;
          const encodedUrl = encodeURI(fullUrl);

          if (!seen.has(encodedUrl)) {
            seen.add(encodedUrl);
            urls.push(`  <url><loc>${encodedUrl}</loc></url>`);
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
          '</sitemapindex>',
          '',
        ].join('\n');

        const outDir = fileURLToPath(dir);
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
    customSitemap(),
  ],
});
