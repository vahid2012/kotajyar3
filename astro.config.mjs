import { defineConfig } from 'astro/config';
import { loadEnv } from 'vite';

import react from '@astrojs/react';
import tailwind from '@astrojs/tailwind';
import sitemap from '@astrojs/sitemap';

const mode = process.env.NODE_ENV || 'production';
const fileEnv = loadEnv(mode, process.cwd(), '');

const supabaseUrl =
  process.env.PUBLIC_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  fileEnv.PUBLIC_SUPABASE_URL ||
  fileEnv.SUPABASE_URL ||
  'https://iisfpfoeunrqmhpzjskv.supabase.co';

const supabaseAnonKey =
  process.env.PUBLIC_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.PUBLIC_SUPABASE_KEY ||
  process.env.SUPABASE_KEY ||
  fileEnv.PUBLIC_SUPABASE_ANON_KEY ||
  fileEnv.SUPABASE_ANON_KEY ||
  fileEnv.PUBLIC_SUPABASE_KEY ||
  fileEnv.SUPABASE_KEY ||
  '';

// https://astro.build/config
export default defineConfig({
  site: 'https://kotajyar.ir',
  trailingSlash: 'ignore',
  integrations: [
    react(),
    tailwind({
      applyBaseStyles: false,
    }),
    sitemap({
      filter: (page) =>
        !page.includes('/knowledge/') &&
        !page.includes('/admin'),
    }),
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
