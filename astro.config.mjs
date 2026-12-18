import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import react from '@astrojs/react';
import tailwind from '@astrojs/tailwind';

function workingSitemap() {
  return {
    name: 'working-sitemap',
    hooks: {
      'astro:build:done': ({ dir, routes = [], pages = [] }) => {
        const site = 'https://kotajyar.ir';
        const allRoutes = [...(routes || []), ...(pages || [])];
        const seen = new Set();
        const urls = [];

        for (const r of allRoutes) {
          const raw = typeof r === 'string' ? r : r?.pathname || r?.path || '';
          if (!raw) continue;
          if (raw.includes('/admin')) continue;
          if (raw.includes('/knowledge/')) continue;
          if (raw.startsWith('/_') || raw.includes('/_astro/')) continue;
          if (raw.endsWith('.xml') || raw.endsWith('.json') || raw.endsWith('.html')) continue;
          if (raw === '/404' || raw === '/404/') continue;

          let path = raw.startsWith('/') ? raw : `/${raw}`;
          if (!path.endsWith('/')) path += '/';

          const fullUrl = path === '/' ? `${site}/` : `${site}${path}`;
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
    workingSitemap(),
  ],
});
