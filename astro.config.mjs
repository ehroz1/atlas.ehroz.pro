// @ts-check
import { defineConfig } from 'astro/config';
import { loadEnv } from 'vite';
import csp from './integrations/csp.mjs';
import { analytics } from './src/analytics.config.ts';
import { SUPABASE, GOOGLE } from './src/site.config.ts';

// On GitHub Pages without a custom domain the site lives in a sub-folder
// (ehroz1.github.io/atlas.ehroz.pro/). The deploy workflow passes that in;
// locally, on Vercel and on the custom domain both are unset.
const site = process.env.SITE_URL || 'https://atlas.ehroz.pro';
const base = process.env.BASE_PATH || '/';
// PUBLIC_* from .env / the environment; the Supabase host goes into the CSP
const env = { ...loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), 'PUBLIC_'), ...process.env };
const supabaseUrl = env.PUBLIC_SUPABASE_URL || SUPABASE.url;
const supabase = supabaseUrl && (env.PUBLIC_SUPABASE_ANON_KEY || SUPABASE.anonKey) ? supabaseUrl : '';
const google = !!supabase && !!(env.PUBLIC_GOOGLE_CLIENT_ID || GOOGLE.clientId);
const preview = process.env.VERCEL_ENV === 'preview' || process.env.VERCEL_ENV === 'development';

export default defineConfig({
  site,
  base,
  // every page URL ends with "/" (vercel.json redirects /page → /page/)
  trailingSlash: 'always',
  // CSS goes inline into each page: no render-blocking request before the
  // first paint (PageSpeed: "render-blocking requests")
  build: { assets: 'assets', format: 'directory', inlineStylesheets: 'always' },
  // languages are routed by hand: src/pages/[...lang]/, see src/i18n/index.ts
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  integrations: [csp({ ga4: analytics.ga4, metrika: analytics.metrika, goatcounter: analytics.goatcounter, preview, supabase, google })],
});
