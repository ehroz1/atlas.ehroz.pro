// Admin → someone who submitted a site: sends a letter from hello@ehroz.pro.
//
// The admin panel (public/admin) calls this with the admin's own Supabase
// session. The function checks that the caller is an admin, then sends the
// letter through Resend. The Resend key never reaches the browser.
//
// Setup (Supabase dashboard → Edge Functions → Deploy a new function → Via editor):
//   name: send-reply, paste this file, leave "Verify JWT" ON.
//   Secrets (Edge Functions → Secrets):
//     RESEND_API_KEY  = the Resend key (domain ehroz.pro must be verified there)
//     REPLY_FROM      = optional, default "Atlas <hello@ehroz.pro>"
//     REPLY_TO        = optional, default ehrozbekisharifzoda@gmail.com
//                       (answers from the recipient land in your Gmail)

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const RESEND_KEY = Deno.env.get('RESEND_API_KEY') ?? '';
const FROM = Deno.env.get('REPLY_FROM') ?? 'Atlas <hello@ehroz.pro>';
const REPLY_TO = Deno.env.get('REPLY_TO') ?? 'ehrozbekisharifzoda@gmail.com';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405);
  if (!RESEND_KEY) return json({ error: 'RESEND_API_KEY is not set' }, 500);

  // who is calling, and are they an admin (checked with the caller's own token, under RLS)
  const auth = req.headers.get('Authorization') ?? '';
  const who = await fetch(`${SUPABASE_URL}/rest/v1/rpc/is_admin`, {
    method: 'POST',
    headers: { apikey: ANON_KEY, Authorization: auth, 'Content-Type': 'application/json' },
    body: '{}',
  });
  if (!who.ok || (await who.json()) !== true) return json({ error: 'admins only' }, 403);

  let p: { to?: string; subject?: string; text?: string };
  try { p = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
  const to = (p.to ?? '').trim();
  const subject = (p.subject ?? '').trim().slice(0, 200);
  const text = (p.text ?? '').trim().slice(0, 10000);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return json({ error: 'bad recipient' }, 400);
  if (!subject || !text) return json({ error: 'subject and text are required' }, 400);

  const html = `<div style="font:15px/1.6 -apple-system,Segoe UI,Arial,sans-serif;white-space:pre-wrap">${esc(text)}</div>`;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${RESEND_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: FROM, to: [to], reply_to: REPLY_TO, subject, text, html }),
  });
  if (!r.ok) return json({ error: 'resend: ' + (await r.text()).slice(0, 300) }, 502);
  return json({ ok: true });
});
