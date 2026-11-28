/**
 * Article view counter, kept in Supabase (supabase/003–005_article_views*.sql).
 * Visitors never see the numbers: only the admin panel reads them. An article
 * page counts one view per browser per day, with the page language (ru / en).
 * Plain fetch to the REST endpoint, so pages don't load the Supabase client.
 */
import { SUPABASE } from '~/site.config';

const URL_ = (import.meta.env.PUBLIC_SUPABASE_URL as string | undefined) || SUPABASE.url;
const KEY = (import.meta.env.PUBLIC_SUPABASE_ANON_KEY as string | undefined) || SUPABASE.anonKey;

async function rpc(fn: string, body: unknown): Promise<boolean> {
  if (!URL_ || !KEY) return false;
  try {
    const res = await fetch(`${URL_}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** On an article page: count this view, once a day per browser. */
export async function hitArticle(slug: string) {
  if (navigator.webdriver) return;
  const key = `atlas-view-${slug}`;
  const today = new Date().toISOString().slice(0, 10);
  try { if (localStorage.getItem(key) === today) return; } catch {}
  const lang = document.documentElement.lang.slice(0, 2);
  if (await rpc('hit_article', { p_slug: slug, p_lang: lang })) {
    try { localStorage.setItem(key, today); } catch {}
  }
}
