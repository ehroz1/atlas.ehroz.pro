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

const SITE = 'https://atlas.ehroz.pro';
const FONT = '-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif';

const ACCENT = '#2a78ff';

/** Transactional look: accent bar on top, wordmark left and subject right, plain body, pill button. */
function render(subject: string, text: string, quote: string, btn: { text: string; url: string } | null, en: boolean): { html: string; text: string } {
  const link = (h: string) => h.replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}" style="color:${ACCENT};text-decoration:none">${u}</a>`);
  const paras = text.split(/\n{2,}/).map((x) =>
    `<p style="margin:0 0 16px;font:16px/1.55 ${FONT};color:#1a1a1a">${link(esc(x).replace(/\n/g, '<br>'))}</p>`).join('');
  const button = btn
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0 8px"><tr><td style="background:${ACCENT};border-radius:999px"><a href="${btn.url}" style="display:inline-block;padding:14px 28px;font:600 16px ${FONT};color:#fff;text-decoration:none">${esc(btn.text)}</a></td></tr></table>`
    : '';
  const quoted = quote
    ? `<p style="margin:28px 0 0;padding-left:12px;border-left:2px solid ${ACCENT};font:14px/1.6 ${FONT};color:#666">${link(esc(quote).replace(/\n/g, '<br>'))}</p>`
    : '';
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;background:#f4f4f4">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fff;border-top:12px solid ${ACCENT}">
  <tr><td style="padding:32px 40px 8px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td valign="middle"><a href="${SITE}/" style="font:800 26px ${FONT};letter-spacing:.04em;color:#111;text-decoration:none">ATLAS</a></td>
      <td valign="middle" align="right" style="font:15px/1.4 ${FONT};color:#333;max-width:260px">${esc(subject)}</td>
    </tr></table>
  </td></tr>
  <tr><td style="padding:32px 40px 8px">
    ${paras}
    ${button}
    <p style="margin:28px 0 0;font:16px/1.5 ${FONT};color:#1a1a1a">Ehroz<br><span style="color:#888;font-size:14px">Atlas · <a href="${SITE}/" style="color:${ACCENT};text-decoration:none">atlas.ehroz.pro</a></span></p>
    ${quoted}
  </td></tr>
  <tr><td style="padding:24px 40px 36px;font:13px/1.6 ${FONT};color:#999">
    ${en ? 'Just reply to this email, it comes straight to me.' : 'Просто ответьте на это письмо, оно придёт напрямую мне.'}
  </td></tr>
</table></td></tr></table></body></html>`;
  const plain = `${text}` + (btn ? `\n\n${btn.text}: ${btn.url}` : '') + `\n\n--\nEhroz\nAtlas · ${SITE}/` + (quote ? `\n\n> ${quote.replace(/\n/g, '\n> ')}` : '');
  return { html, text: plain };
}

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

  let p: { to?: string; subject?: string; text?: string; quote?: string; buttonText?: string; buttonUrl?: string; lang?: string };
  try { p = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
  const to = (p.to ?? '').trim();
  const subject = (p.subject ?? '').trim().slice(0, 200);
  const text = (p.text ?? '').trim().slice(0, 10000);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return json({ error: 'bad recipient' }, 400);
  if (!subject || !text) return json({ error: 'subject and text are required' }, 400);

  const bt = (p.buttonText ?? '').trim().slice(0, 60);
  const bu = (p.buttonUrl ?? '').trim();
  const btn = bt && /^https?:\/\/[^\s"<>]+$/.test(bu) ? { text: bt, url: bu } : null;
  const mail = render(subject, text, (p.quote ?? '').trim().slice(0, 2000), btn, p.lang === 'en');
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${RESEND_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: FROM, to: [to], reply_to: REPLY_TO, subject, text: mail.text, html: mail.html }),
  });
  if (!r.ok) return json({ error: 'resend: ' + (await r.text()).slice(0, 300) }, 502);
  return json({ ok: true });
});
