/*
 * Atlas admin, second half: everything that lives in Supabase.
 * Overview, submissions, comment moderation, users, newsletter picks,
 * service links. Uses the session of the account signed in on the site
 * (same origin, so the same localStorage); the database lets through only
 * profiles with is_admin = true (supabase/002_admin_comments_submissions.sql).
 *
 * Runs after admin.js and reuses its helpers: $, el, toast, state, gh,
 * commit, refresh, renderList, openForm, show, domainOf, store.
 */
'use strict';

const SB = 'https://uqfsxipvbccporjtsfoi.supabase.co';
const SB_KEY = 'sb_publishable_RWIWeSUBKWz4dGs35_b96w_pAT-HjV9';
const SB_STORE = 'sb-uqfsxipvbccporjtsfoi-auth-token';
const TABS = ['overview', 'subs', 'feedback', 'comments', 'sites', 'articles', 'private', 'users', 'newsletter', 'services'];
const NEEDS_DB = new Set(['overview', 'subs', 'feedback', 'comments', 'users', 'private']);
const SITE = location.pathname.replace(/admin\/?.*$/, ''); // "/" or "/atlas.ehroz.pro/"
const panel = { admin: null, tools: null, fromSubmission: null };

/* ---------- Supabase session and REST ---------- */
function readSession() {
  try { return JSON.parse(localStorage.getItem(SB_STORE) || 'null'); } catch { return null; }
}
async function session() {
  let s = readSession();
  if (!s?.access_token) return null;
  if (s.expires_at && s.expires_at * 1000 < Date.now() + 60_000) {
    const r = await fetch(`${SB}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: { apikey: SB_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: s.refresh_token }),
    });
    if (!r.ok) return null;
    s = await r.json();
    try { localStorage.setItem(SB_STORE, JSON.stringify(s)); } catch {}
  }
  return s;
}
async function db(path, { method = 'GET', body, prefer } = {}) {
  const s = await session();
  if (!s) throw Object.assign(new Error('Нет входа'), { status: 401 });
  const res = await fetch(SB + path, {
    method,
    headers: {
      apikey: SB_KEY,
      Authorization: `Bearer ${s.access_token}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(prefer ? { Prefer: prefer } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  if (!res.ok) {
    let m = String(res.status);
    try { const j = await res.json(); m += ' ' + (j.message || j.error || ''); } catch {}
    throw Object.assign(new Error(m), { status: res.status });
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}
const rpc = (name, args = {}) => db(`/rest/v1/rpc/${name}`, { method: 'POST', body: args });

/** Sends a letter from hello@ehroz.pro through the send-reply edge function. */
async function sendReply({ to, subject, text, quote, buttonText, buttonUrl, lang }) {
  const s = await session();
  if (!s) throw new Error('Нет входа');
  const res = await fetch(`${SB}/functions/v1/send-reply`, {
    method: 'POST',
    headers: { apikey: SB_KEY, Authorization: `Bearer ${s.access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ to, subject, text, quote, buttonText, buttonUrl, lang }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || String(res.status));
}

/** Reply templates. {name} = site name, {site} = its domain. Language follows the submission's lang. */
const REPLY_TEMPLATES = {
  approved: {
    label: 'Одобрение',
    ru: { subject: 'Atlas: {name} добавлен в каталог', button: 'Открыть Atlas',
      text: 'Здравствуйте!\n\nСпасибо, что прислали {name}. Мы посмотрели и добавили сайт в каталог Atlas. Он появится на сайте в ближайшее время.\n\nЕсли хотите поправить описание или прислать скриншот получше, просто ответьте на это письмо.\n\nСпасибо, что помогаете делать каталог лучше!' },
    en: { subject: 'Atlas: {name} is in the catalog', button: 'Open Atlas',
      text: 'Hi!\n\nThanks for sending {name}. We took a look and added it to the Atlas catalog. It will appear on the site shortly.\n\nIf you would like to fix the description or send a better screenshot, just reply to this email.\n\nThanks for helping us make the catalog better!' },
  },
  rejected: {
    label: 'Отказ',
    ru: { subject: 'Atlas: ответ по заявке {name}',
      text: 'Здравствуйте!\n\nСпасибо, что прислали {name}. Мы внимательно посмотрели, но сейчас не готовы добавить сайт в каталог: он не подходит под наши правила отбора.\n\nЭто не оценка вашей работы. В каталоге мало мест, и мы берём только то, что хорошо вписывается в подборку. Если сайт сильно изменится, присылайте его снова, мы посмотрим ещё раз.\n\nСпасибо за интерес к Atlas!' },
    en: { subject: 'Atlas: about your submission {name}',
      text: 'Hi!\n\nThanks for sending {name}. We took a careful look, but we are not able to add it to the catalog right now: it does not fit our selection criteria.\n\nThis is not a judgment of your work. The catalog is small and we only take what fits the collection well. If the site changes a lot, feel free to submit it again and we will take another look.\n\nThanks for your interest in Atlas!' },
  },
  more: {
    label: 'Нужны уточнения',
    ru: { subject: 'Atlas: вопрос по заявке {name}',
      text: 'Здравствуйте!\n\nСпасибо за заявку на {name}. Чтобы принять решение, нам нужно немного больше информации:\n\n— Что это за продукт и для кого он?\n— Чем он отличается от похожих сервисов?\n— Есть ли бесплатная версия или демо?\n\nОтветьте на это письмо, и мы продолжим.' },
    en: { subject: 'Atlas: a question about {name}',
      text: 'Hi!\n\nThanks for submitting {name}. To make a decision we need a bit more information:\n\n— What is the product and who is it for?\n— How is it different from similar tools?\n— Is there a free version or a demo?\n\nJust reply to this email and we will pick it up from there.' },
  },
};
/** Paid options, appended to every template. */
const PROMO = {
  ru: 'Кстати, у Atlas есть платные форматы сотрудничества:\n— нативная статья о вашем продукте на сайте;\n— платное размещение с пометкой «Реклама»;\n— добавление вашего продукта в рассылки сайта.\n\nЕсли интересно, ответьте на это письмо, и мы пришлём условия.',
  en: 'By the way, Atlas also offers paid options:\n— a native article about your product on the site;\n— paid placement, clearly marked as "Advertisement";\n— featuring your product in the site\'s newsletters.\n\nIf you are interested, just reply to this email and we will send the details.',
};
const fillTpl = (str, r) => str.replaceAll('{name}', r.name).replaceAll('{site}', domainOf(r.url));

/** Inline reply form under a submission. */
function replyForm(r) {
  const subject = el('input', { type: 'text', value: 'Atlas: ' + r.name, 'aria-label': 'Тема' });
  const text = el('textarea', { rows: 6, 'aria-label': 'Текст письма', placeholder: 'Здравствуйте! …' });
  const btnText = el('input', { type: 'text', 'aria-label': 'Текст кнопки', placeholder: 'Кнопка (необязательно): например, Открыть Atlas' });
  const btnUrl = el('input', { type: 'url', 'aria-label': 'Ссылка кнопки', placeholder: 'Ссылка кнопки: https://atlas.ehroz.pro/…' });
  const pick = el('select', { 'aria-label': 'Шаблон' },
    el('option', { value: '' }, 'Шаблон: свой текст'),
    ...Object.entries(REPLY_TEMPLATES).map(([k, v]) => el('option', { value: k }, v.label)));
  const langSel = el('select', { 'aria-label': 'Язык письма' },
    el('option', { value: 'ru' }, 'Язык: русский'), el('option', { value: 'en' }, 'Language: English'));
  langSel.value = r.lang === 'en' ? 'en' : 'ru';
  const applyTpl = () => {
    const t = REPLY_TEMPLATES[pick.value]?.[langSel.value];
    if (!t) return;
    subject.value = fillTpl(t.subject, r);
    text.value = fillTpl(t.text, r) + '\n\n' + PROMO[langSel.value];
    btnText.value = t.button || '';
    btnUrl.value = t.button ? location.origin + SITE : '';
  };
  pick.onchange = applyTpl;
  langSel.onchange = applyTpl;
  const note = el('span', { class: 'muted' }, 'От: hello@ehroz.pro · Кому: ' + r.email);
  const send = el('button', { class: 'btn', type: 'button' }, 'Отправить');
  const form = el('div', { class: 'reply', hidden: true }, el('div', { class: 'reply__row' }, pick, langSel), subject, text, btnText, btnUrl,
    el('div', { class: 'actions' }, send, note));
  send.onclick = async () => {
    if (!text.value.trim()) { text.focus(); return; }
    busy(send, true);
    try {
      await sendReply({ to: r.email, subject: subject.value, text: text.value, quote: `${langSel.value === 'en' ? 'Your submission' : 'Ваша заявка'}: ${r.url}\n${r.why || ''}`.trim(), buttonText: btnText.value, buttonUrl: btnUrl.value, lang: langSel.value });
      note.textContent = 'Отправлено ✓';
      text.value = ''; pick.value = '';
    } catch (e) { fail(e); } finally { busy(send, false); }
  };
  return form;
}

/** Header: which site account is signed in (separate from the GitHub login). */
async function paintSiteAccount(admin) {
  const s = await session().catch(() => null);
  $('#who-site').textContent = !s ? 'не вошли' : admin === false ? `${s.user?.email || 'аккаунт'} (не админ)` : s.user?.email || 'вошли';
  $('#sb-logout').hidden = !s;
}

/** null = not signed in, false = signed in but not admin, object = admin profile */
async function whoIsAdmin() {
  const s = await session();
  if (!s) return null;
  const rows = await db(`/rest/v1/profiles?id=eq.${s.user.id}&select=id,email,is_admin`);
  return rows?.[0]?.is_admin ? rows[0] : false;
}

/* ---------- small helpers ---------- */
const fmtDate = (iso) => new Date(iso).toLocaleString('ru', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const toolName = (id) => (panel.tools?.find((t) => t.id === id)?.name) || id;
async function siteTools() {
  // the public API has every site; no GitHub token needed
  if (!panel.tools) {
    const r = await fetch(`${SITE}api/v1/tools.json`, { cache: 'no-store' });
    panel.tools = (await r.json()).tools;
  }
  return panel.tools;
}
function busy(btn, on, text) {
  if (!btn) return;
  if (on) { btn.dataset.label = btn.textContent; btn.textContent = text || '…'; btn.disabled = true; }
  else { btn.textContent = btn.dataset.label || btn.textContent; btn.disabled = false; }
}
const fail = (e) => toast(e.status === 401 || e.status === 403 ? 'Нет прав. Войдите на сайте под аккаунтом администратора.' : 'Ошибка: ' + e.message, 'bad');

/* ---------- skeletons ---------- */
/* Placeholders shaped like each tab's content, shown until its data arrives.
   Every placeholder node has .sk-wrap, so a failed load can clear them. */
const times = (n, fn) => Array.from({ length: n }, fn);
const loadingLabel = () => el('span', { class: 'visually-hidden sk-wrap' }, 'Загрузка…');
const skeleton = {
  stats: () => $('#stats').replaceChildren(loadingLabel(), ...times(8, () =>
    el('div', { class: 'stat sk-wrap', 'aria-hidden': 'true' }, el('span', { class: 'sk sk-stat' }), el('span', { class: 'sk sk-line' })))),
  cards: (box) => box.replaceChildren(loadingLabel(), ...times(3, () =>
    el('div', { class: 'item sk-wrap', 'aria-hidden': 'true' },
      el('span', { class: 'sk sk-line lg' }), el('span', { class: 'sk sk-line sk-para' }), el('span', { class: 'sk sk-line sk-para short' }),
      el('div', { class: 'actions' }, el('span', { class: 'sk sk-btn' }), el('span', { class: 'sk sk-btn' }))))),
  rows: (box) => box.replaceChildren(loadingLabel(), ...times(8, () =>
    el('div', { class: 'row row--plain sk-wrap', 'aria-hidden': 'true' },
      el('div', { class: 'main' }, el('span', { class: 'sk sk-line lg' }), el('span', { class: 'sk sk-line' })),
      el('div', { class: 'tags' }, el('span', { class: 'sk sk-pill' })),
      el('div', { class: 'ops' }, el('span', { class: 'sk sk-btn' }))))),
};
/** Shows the tab's skeleton on the first visit (later visits keep the old data on screen while it refreshes). */
function skeletonFor(name) {
  const box = { overview: '#stats', subs: '#subs-list', feedback: '#feedback-list', comments: '#comments-list', users: '#users-list' }[name];
  if (!box || $(box).children.length) return;
  if (name === 'overview') skeleton.stats();
  else if (name === 'users') skeleton.rows($(box));
  else skeleton.cards($(box));
}
const clearSkeletons = () => document.querySelectorAll('.sk-wrap').forEach((n) => n.remove());

/* ---------- tabs ---------- */
let current = '';
async function openTab(name) {
  if (!TABS.includes(name)) name = 'overview';
  current = name;
  document.querySelectorAll('.tabs a').forEach((a) => a.classList.toggle('on', a.dataset.tab === name));
  for (const t of TABS) $('#tab-' + t).hidden = t !== name;
  $('#sb-gate').hidden = true;

  if (NEEDS_DB.has(name)) {
    skeletonFor(name);
    if (panel.admin === null || panel.admin === false) { panel.admin = await whoIsAdmin().catch(() => null); paintSiteAccount(panel.admin); }
    if (!panel.admin) {
      $('#tab-' + name).hidden = true;
      $('#sb-gate').hidden = false;
      $('#sb-login').href = `${SITE}account/?next=admin`;
      $('#sb-gate-text').textContent = panel.admin === false
        ? 'Вы вошли на сайте, но у аккаунта нет прав администратора. Выполните в Supabase SQL из ADMIN.md (is_admin = true) и обновите страницу.'
        : 'Войдите на сайте под своей почтой (как обычный пользователь), а потом вернитесь сюда.';
      return;
    }
  }
  try {
    if (name === 'overview') await renderOverview();
    if (name === 'subs') await renderSubs();
    if (name === 'feedback') await renderFeedback();
    if (name === 'comments') await renderComments();
    if (name === 'users') await renderUsers();
    if (name === 'articles') await window.renderArticles?.();
    if (name === 'private') await window.renderPrivate?.();
    if (name === 'newsletter') await renderNewsletter();
    if (name === 'services') await renderServices();
  } catch (e) { clearSkeletons(); fail(e); }
}

async function updateCounts() {
  if (!panel.admin) return;
  try {
    const s = await rpc('admin_stats');
    document.querySelectorAll('[data-count]').forEach((n) => (n.textContent = s[n.dataset.count] ? String(s[n.dataset.count]) : ''));
    return s;
  } catch { return null; }
}

/* ---------- overview ---------- */
async function renderOverview() {
  const s = await updateCounts();
  if (!s) return;
  const card = (label, value, tab, hot) =>
    el('a', { class: 'stat' + (hot ? ' hot' : ''), href: tab ? '#' + tab : undefined },
      el('span', { class: 'stat__n' }, String(value)), el('span', { class: 'stat__l' }, label));
  $('#stats').replaceChildren(
    card('Новые заявки', s.submissions_new, 'subs', s.submissions_new > 0),
    card('Новые сообщения', s.feedback_new ?? 0, 'feedback', s.feedback_new > 0),
    card('Комментарии ждут', s.comments_pending, 'comments', s.comments_pending > 0),
    card('Пользователей', s.members, 'users'),
    card('Новых за 7 дней', s.members_7d, 'users'),
    card('Подписаны на рассылку', s.newsletter, 'newsletter'),
    card('Pro', s.pro, 'users'),
    card('Подборок в аккаунтах', s.collections),
    card('Опубликованных комментариев', s.comments_approved, 'comments'),
  );
  $('#stats-note').textContent = `Вы вошли как ${panel.admin.email}.`;
  await renderTopArticles(card);
}

/* Article views (supabase/003–005_article_views*.sql, readable by admins only) and titles
   from the site's Russian blog feed; a slug stands in for a missing title. */
async function renderTopArticles(card) {
  const box = $('#top-articles');
  let rows;
  try { rows = await db('/rest/v1/article_views?select=*&order=views.desc'); } catch { box.hidden = true; return; }
  const titles = new Map();
  try {
    const xml = new DOMParser().parseFromString(await (await fetch(`${SITE}ru/blog/rss.xml`, { cache: 'no-store' })).text(), 'text/xml');
    for (const it of xml.querySelectorAll('item')) {
      const slug = /\/blog\/([^/]+)\/?$/.exec(it.querySelector('link')?.textContent ?? '')?.[1];
      if (slug) titles.set(slug, it.querySelector('title')?.textContent ?? slug);
    }
  } catch {}
  const total = rows.reduce((n, r) => n + Number(r.views), 0);
  const nf = new Intl.NumberFormat('ru');
  $('#stats').append(card('Просмотров статей', nf.format(total), 'articles'));
  const hasLang = rows.some((r) => 'views_ru' in r);
  if (hasLang) $('#stats').append(
    card('Просмотров RU-версий', nf.format(rows.reduce((n, r) => n + Number(r.views_ru), 0)), 'articles'),
    card('Просмотров EN-версий', nf.format(rows.reduce((n, r) => n + Number(r.views_en), 0)), 'articles'));
  box.hidden = !rows.length;
  $('#top-articles-rows').replaceChildren(...rows.slice(0, 10).map((r) =>
    el('div', { class: 'row row--plain' },
      el('div', { class: 'main' },
        el('a', { class: 'name', href: `${SITE}ru/blog/${r.slug}/`, target: '_blank', rel: 'noopener' }, titles.get(r.slug) ?? r.slug),
        titles.has(r.slug) ? el('div', { class: 'sub' }, r.slug) : null),
      el('div', { class: 'tags' },
        hasLang ? el('span', { class: 'badge', title: 'Русская версия' }, 'RU ' + nf.format(Number(r.views_ru))) : null,
        hasLang ? el('span', { class: 'badge', title: 'Английская версия' }, 'EN ' + nf.format(Number(r.views_en))) : null,
        el('span', { class: 'badge', title: 'Всего' }, 'всего ' + nf.format(Number(r.views)))))));
}

/* ---------- submissions ---------- */
async function photoUrls(paths) {
  if (!paths?.length) return [];
  try {
    const r = await db('/storage/v1/object/sign/submissions', { method: 'POST', body: { expiresIn: 3600, paths } });
    return r.map((x) => (x.signedURL ? SB + '/storage/v1' + x.signedURL : null)).filter(Boolean);
  } catch { return []; }
}

async function renderSubs() {
  const status = $('#subs-filter').value;
  const rows = await db(`/rest/v1/submissions?select=*&order=created_at.desc&limit=200${status ? '&status=eq.' + status : ''}`);
  const tools = await siteTools().catch(() => []);
  const known = (url) => tools.find((t) => domainOf(t.url) === domainOf(url));
  const list = $('#subs-list');
  if (!rows.length) { list.replaceChildren(el('p', { class: 'muted' }, 'Заявок нет.')); return; }
  list.replaceChildren(...await Promise.all(rows.map(async (r) => {
    const dup = known(r.url);
    const photos = await photoUrls(r.photos);
    const reply = r.email ? replyForm(r) : null;
    const setStatus = async (st, btn) => {
      busy(btn, true);
      try { await db(`/rest/v1/submissions?id=eq.${r.id}`, { method: 'PATCH', body: { status: st }, prefer: 'return=minimal' }); renderSubs(); updateCounts(); }
      catch (e) { fail(e); busy(btn, false); }
    };
    return el('article', { class: 'item' },
      el('div', { class: 'item__head' },
        el('strong', {}, r.name),
        el('a', { href: r.url, target: '_blank', rel: 'noopener noreferrer' }, domainOf(r.url) + ' ↗'),
        el('span', { class: 'badge' }, { new: 'новая', added: 'добавлена', rejected: 'отклонена' }[r.status]),
        r.maker ? el('span', { class: 'badge' }, 'автор проекта') : null,
        dup ? el('span', { class: 'badge warn' }, 'уже в каталоге: ' + dup.name) : null,
        el('span', { class: 'grow' }),
        el('span', { class: 'muted' }, fmtDate(r.created_at))),
      el('p', { class: 'item__body' }, r.why),
      el('p', { class: 'muted' },
        [r.category ? 'Категория: ' + r.category : null, r.lang ? 'язык: ' + r.lang : null].filter(Boolean).join(' · '),
        r.email ? el('span', {}, ' · ', r.email) : null),
      photos.length ? el('div', { class: 'photos' }, ...photos.map((u) => el('a', { href: u, target: '_blank', rel: 'noopener' }, el('img', { src: u, alt: '' })))) : null,
      el('div', { class: 'actions' },
        r.status !== 'added' ? el('button', { class: 'btn', type: 'button', onclick: () => addFromSubmission(r) }, 'Добавить в каталог') : null,
        reply ? el('button', { class: 'btn', type: 'button', onclick: () => { reply.hidden = !reply.hidden; if (!reply.hidden) reply.querySelector('textarea').focus(); } }, 'Ответить') : null,
        r.status !== 'rejected' ? el('button', { class: 'btn', type: 'button', onclick: (e) => setStatus('rejected', e.target) }, 'Отклонить') : null,
        r.status !== 'new' ? el('button', { class: 'btn', type: 'button', onclick: (e) => setStatus('new', e.target) }, 'Вернуть в новые') : null,
        el('span', { class: 'grow' }),
        el('button', { class: 'btn danger', type: 'button', onclick: async (e) => {
          if (!confirm(`Удалить заявку «${r.name}» насовсем?`)) return;
          busy(e.target, true);
          try {
            if (r.photos?.length) await db('/storage/v1/object/submissions', { method: 'DELETE', body: { prefixes: r.photos } }).catch(() => {});
            await db(`/rest/v1/submissions?id=eq.${r.id}`, { method: 'DELETE', prefer: 'return=minimal' });
            renderSubs(); updateCounts();
          } catch (err) { fail(err); busy(e.target, false); }
        } }, 'Удалить')),
      reply,
    );
  })));
}

/**
 * "Add to catalog" from a submission. The catalog lives in GitHub, so without a
 * token the submission is remembered, the login is shown, and the form is
 * filled the moment the token is accepted (onGithubLogin below).
 */
function addFromSubmission(r) {
  panel.pending = r;
  location.hash = '#sites';
  if (!state.token) {
    $('#login-pending').textContent = `Заявка «${r.name}» ждёт. Войдите токеном GitHub — форма заполнится из неё сама.`;
    $('#login-pending').hidden = false;
    $('#token').focus();
    toast('Нужен вход в GitHub. Заявка сохранена: после входа форма заполнится.');
    return;
  }
  fillFromSubmission();
}
function fillFromSubmission() {
  const r = panel.pending;
  if (!r) return;
  panel.pending = null;
  $('#login-pending').hidden = true;
  openForm(null);
  const fm = $('#tool-form').elements;
  fm.url.value = r.url;
  fm.name.value = r.name;
  fm.url.dispatchEvent(new Event('change'));
  fm.name.dispatchEvent(new Event('input', { bubbles: true }));
  if (r.category && [...fm.category.options].some((o) => o.value === r.category)) fm.category.value = r.category;
  (r.lang === 'en' ? fm.description_en : fm.description_ru).value = r.why;
  panel.fromSubmission = r.id;
  toast('Форма заполнена из заявки. Допишите описания и сохраните — заявка отметится «добавлена».');
}
window.onGithubLogin = () => { if (panel.pending) fillFromSubmission(); };

window.onToolSaved = async () => {
  panel.tools = null;
  if (!panel.fromSubmission) return;
  const id = panel.fromSubmission;
  panel.fromSubmission = null;
  try { await db(`/rest/v1/submissions?id=eq.${id}`, { method: 'PATCH', body: { status: 'added' }, prefer: 'return=minimal' }); updateCounts(); } catch {}
};

/* ---------- messages to the developer (supabase/007_feedback.sql) ---------- */
async function renderFeedback() {
  const status = $('#feedback-filter').value;
  const list = $('#feedback-list');
  let rows;
  try {
    rows = await db(`/rest/v1/feedback?select=*&order=created_at.desc&limit=200${status ? '&status=eq.' + status : ''}`);
  } catch (e) {
    if (e.status === 404) { list.replaceChildren(el('p', { class: 'muted' }, 'Таблицы feedback ещё нет: выполните supabase/007_feedback.sql в Supabase → SQL Editor.')); return; }
    throw e;
  }
  if (!rows.length) { list.replaceChildren(el('p', { class: 'muted' }, status === 'new' ? 'Новых сообщений нет.' : 'Сообщений нет.')); return; }
  // replies shown to the visitor on the site (supabase/009_feedback_replies.sql)
  let replies = {};
  try {
    const rs = await db(`/rest/v1/feedback_replies?select=*&feedback_id=in.(${rows.map((r) => r.id).join(',')})&order=created_at.asc`);
    for (const x of rs) (replies[x.feedback_id] ||= []).push(x);
  } catch (e) { if (e.status !== 404) throw e; replies = null; }
  const contactLink = (c) => {
    if (c.includes('@')) return el('a', { href: 'mailto:' + c }, c);
    const digits = c.replace(/\D/g, '');
    return el('span', {}, c, ' · ',
      el('a', { href: 'https://wa.me/' + digits, target: '_blank', rel: 'noopener' }, 'WhatsApp'), ' · ',
      el('a', { href: 'https://t.me/+' + digits, target: '_blank', rel: 'noopener' }, 'Telegram'), ' · ',
      el('a', { href: 'tel:+' + digits }, 'позвонить'));
  };
  // the reply appears in the visitor's dialog on the site, no email or account needed
  const replyBox = (r, replies) => {
    if (replies === null) return el('p', { class: 'muted' }, 'Ответы на сайте: выполните supabase/009_feedback_replies.sql в Supabase → SQL Editor.');
    if (!r.token) return el('p', { class: 'muted' }, 'Это сообщение отправлено до ответов на сайте, ответить в окне нельзя.');
    const ta = el('textarea', { class: 'textarea', rows: '3', maxlength: '4000', placeholder: 'Ответ, который человек увидит в окне «Написать разработчику» на сайте' });
    const btn = el('button', { class: 'btn', type: 'button', onclick: async () => {
      const body = ta.value.trim();
      if (!body) return;
      busy(btn, true);
      try {
        await db('/rest/v1/feedback_replies', { method: 'POST', body: { feedback_id: r.id, body }, prefer: 'return=minimal' });
        if (r.status === 'new') await db(`/rest/v1/feedback?id=eq.${r.id}`, { method: 'PATCH', body: { status: 'done' }, prefer: 'return=minimal' });
        toast('Ответ отправлен: человек увидит его на сайте');
        renderFeedback(); updateCounts();
      } catch (e) { fail(e); busy(btn, false); }
    } }, 'Ответить на сайте');
    return el('div', { class: 'reply-box' }, ta, el('div', { class: 'actions' }, btn));
  };
  list.replaceChildren(...rows.map((r) => {
    const setStatus = async (st, btn) => {
      busy(btn, true);
      try { await db(`/rest/v1/feedback?id=eq.${r.id}`, { method: 'PATCH', body: { status: st }, prefer: 'return=minimal' }); renderFeedback(); updateCounts(); }
      catch (e) { fail(e); busy(btn, false); }
    };
    return el('article', { class: 'item' },
      el('div', { class: 'item__head' },
        el('span', { class: 'badge' }, r.status === 'new' ? 'новое' : 'прочитано'),
        r.lang ? el('span', { class: 'badge' }, r.lang) : null,
        r.user_id ? el('span', { class: 'badge' }, 'с аккаунтом') : null,
        el('span', { class: 'grow' }),
        el('span', { class: 'muted' }, fmtDate(r.created_at))),
      el('p', { class: 'item__body', style: 'white-space: pre-wrap' }, r.message),
      el('p', { class: 'muted' },
        r.contact ? el('span', {}, 'Контакт: ', contactLink(r.contact)) : null,
        r.page ? el('span', {}, ' · страница: ', el('a', { href: SITE.replace(/\/$/, '') + r.page, target: '_blank', rel: 'noopener' }, r.page)) : null),
      ...(replies?.[r.id] || []).map((x) => el('p', { class: 'item__body', style: 'white-space: pre-wrap; border-left: 2px solid var(--accent, #2a78ff); padding-left: 10px' },
        el('span', { class: 'muted' }, 'Ваш ответ · ' + fmtDate(x.created_at) + ' — '), x.body)),
      replyBox(r, replies),
      el('div', { class: 'actions' },
        r.status === 'new'
          ? el('button', { class: 'btn', type: 'button', onclick: (e) => setStatus('done', e.target) }, 'Прочитано')
          : el('button', { class: 'btn', type: 'button', onclick: (e) => setStatus('new', e.target) }, 'Вернуть в новые'),
        el('span', { class: 'grow' }),
        el('button', { class: 'btn danger', type: 'button', onclick: async (e) => {
          if (!confirm('Удалить сообщение насовсем?')) return;
          busy(e.target, true);
          try { await db(`/rest/v1/feedback?id=eq.${r.id}`, { method: 'DELETE', prefer: 'return=minimal' }); renderFeedback(); updateCounts(); }
          catch (err) { fail(err); busy(e.target, false); }
        } }, 'Удалить')),
    );
  }));
}

/* ---------- comments ---------- */
async function renderComments() {
  const status = $('#comments-filter').value;
  $('#approve-all').hidden = status !== 'pending';
  const rows = await db(`/rest/v1/comments?select=*&order=created_at.desc&limit=200${status ? '&status=eq.' + status : ''}`);
  await siteTools().catch(() => {});
  const list = $('#comments-list');
  list.dataset.ids = rows.map((r) => r.id).join(',');
  if (!rows.length) { list.replaceChildren(el('p', { class: 'muted' }, status === 'pending' ? 'Всё проверено.' : 'Комментариев нет.')); return; }
  const set = async (ids, st, btn) => {
    busy(btn, true);
    try {
      await db(`/rest/v1/comments?id=in.(${ids.join(',')})`, { method: 'PATCH', body: { status: st }, prefer: 'return=minimal' });
      renderComments(); updateCounts();
    } catch (e) { fail(e); busy(btn, false); }
  };
  list.replaceChildren(...rows.map((r) => el('article', { class: 'item' },
    el('div', { class: 'item__head' },
      el('strong', {}, r.author_name),
      el('span', { class: 'muted' }, 'о сайте'),
      (r.tool_id.startsWith('blog-')
        ? el('a', { href: `${SITE}ru/blog/${r.tool_id.slice(5)}/#comments-h`, target: '_blank', rel: 'noopener' }, 'Статья: ' + r.tool_id.slice(5) + ' ↗')
        : el('a', { href: `${SITE}tool/${r.tool_id}/#comments-h`, target: '_blank', rel: 'noopener' }, toolName(r.tool_id) + ' ↗')),
      el('span', { class: 'badge' + (r.status === 'pending' ? ' warn' : '') }, { pending: 'на проверке', approved: 'опубликован', rejected: 'скрыт' }[r.status]),
      el('span', { class: 'grow' }),
      el('span', { class: 'muted' }, fmtDate(r.created_at))),
    el('p', { class: 'item__body' }, r.body),
    el('div', { class: 'actions' },
      r.status !== 'approved' ? el('button', { class: 'btn', type: 'button', onclick: (e) => set([r.id], 'approved', e.target) }, 'Одобрить') : null,
      r.status !== 'rejected' ? el('button', { class: 'btn', type: 'button', onclick: (e) => set([r.id], 'rejected', e.target) }, 'Скрыть') : null,
      el('span', { class: 'grow' }),
      el('button', { class: 'btn danger', type: 'button', onclick: async (e) => {
        if (!confirm('Удалить комментарий насовсем? Автор тоже перестанет его видеть.')) return;
        busy(e.target, true);
        try { await db(`/rest/v1/comments?id=eq.${r.id}`, { method: 'DELETE', prefer: 'return=minimal' }); renderComments(); updateCounts(); }
        catch (err) { fail(err); busy(e.target, false); }
      } }, 'Удалить')),
  )));
  $('#approve-all').onclick = (e) => {
    const ids = list.dataset.ids.split(',').filter(Boolean);
    if (ids.length && confirm(`Одобрить ${ids.length} комментари(ев)?`)) set(ids, 'approved', e.target);
  };
}

/* ---------- users ---------- */
let usersCache = [];
async function renderUsers(reload = true) {
  if (reload) usersCache = await db('/rest/v1/profiles?select=id,email,display_name,created_at,plan,plan_until,newsletter,is_admin,lang&order=created_at.desc&limit=1000');
  const q = $('#users-q').value.trim().toLowerCase();
  const list = usersCache.filter((u) => !q || [u.email, u.display_name].join(' ').toLowerCase().includes(q));
  $('#users-count').textContent = `Всего: ${usersCache.length}` + (list.length !== usersCache.length ? ` · найдено ${list.length}` : '');
  const isPro = (u) => u.plan === 'pro' && (!u.plan_until || new Date(u.plan_until) > new Date());
  $('#users-list').replaceChildren(...list.map((u) => el('div', { class: 'row row--plain' },
    el('div', { class: 'main' },
      el('div', { class: 'name' }, u.email || '—', u.is_admin ? el('span', { class: 'badge' }, 'админ') : null),
      el('div', { class: 'sub' }, [u.display_name, 'с ' + new Date(u.created_at).toLocaleDateString('ru'), u.lang].filter(Boolean).join(' · '))),
    el('div', { class: 'tags' },
      isPro(u) ? el('span', { class: 'badge ok' }, 'Pro' + (u.plan_until ? ' до ' + new Date(u.plan_until).toLocaleDateString('ru') : '')) : el('span', { class: 'badge' }, 'Free'),
      u.newsletter ? el('span', { class: 'badge' }, 'рассылка') : null),
    el('div', { class: 'ops' },
      el('button', { class: 'btn', type: 'button', onclick: async (e) => {
        busy(e.target, true);
        try {
          if (isPro(u)) await rpc('admin_set_plan', { uid: u.id, new_plan: 'free', until: null });
          else await rpc('admin_set_plan', { uid: u.id, new_plan: 'pro', until: new Date(Date.now() + 365 * 864e5).toISOString() });
          await renderUsers();
        } catch (err) { fail(err); busy(e.target, false); }
      } }, isPro(u) ? 'Снять Pro' : 'Дать Pro на год'),
      u.newsletter ? el('button', { class: 'btn', type: 'button', onclick: async (e) => {
        busy(e.target, true);
        try { await rpc('admin_set_newsletter', { uid: u.id, on_: false }); await renderUsers(); } catch (err) { fail(err); busy(e.target, false); }
      } }, 'Отписать') : null),
  )));
}

/* ---------- newsletter ---------- */
const NL_PATH = 'src/data/newsletter.json';
const nl = { picks: [], all: {} };
const issueKey = (d = new Date()) => d.toISOString().slice(0, 7);
const nextIssue = (k) => { const [y, m] = k.split('-').map(Number); return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`; };
/** same rule as src/lib/picks.mjs */
function autoPicks(tools, key) {
  const [y, m] = key.split('-').map(Number);
  const from = Date.UTC(m === 1 ? y - 1 : y, m === 1 ? 11 : m - 2, 1), to = Date.UTC(y, m - 1, 1);
  const time = (t) => new Date(t.added).getTime();
  const fresh = tools.filter((t) => time(t) >= from && time(t) < to)
    .sort((a, b) => Number(!!b.note) - Number(!!a.note) || Number(!!b.featured) - Number(!!a.featured) || time(b) - time(a));
  const out = fresh.map((t) => t.id);
  for (const t of tools.filter((t) => time(t) < to && !out.includes(t.id)).sort((a, b) => time(b) - time(a))) { if (out.length >= 5) break; out.push(t.id); }
  return out.slice(0, 5);
}

async function renderNewsletter() {
  if (panel.admin) {
    const s = await rpc('admin_stats').catch(() => null);
    $('#nl-subs').textContent = s ? `Подписчиков: ${s.newsletter}. Бесплатный Resend отправляет до 100 писем в день и 3000 в месяц.` : '';
  } else {
    $('#nl-subs').textContent = 'Число подписчиков видно после входа на сайте под аккаунтом администратора.';
  }
  const tools = await siteTools();
  if (!$('#nl-month').value) $('#nl-month').value = nextIssue(issueKey());
  // the newest committed choice: from GitHub with a token, else from the live site
  if (state.token) {
    try {
      const r = await gh(`/repos/${REPO}/contents/${NL_PATH}?ref=${BRANCH}`);
      nl.all = JSON.parse(b64ToText(r.content));
    } catch { nl.all = {}; }
  }
  $('#nl-need-token').hidden = !!state.token;
  $('#nl-save').disabled = $('#nl-clear').disabled = !state.token;
  loadPicks(tools);
}
function loadPicks(tools) {
  const key = $('#nl-month').value;
  nl.picks = [...(nl.all[key] || [])];
  $('#nl-auto').textContent = nl.picks.length ? '' : 'Сейчас выбирается автоматически: ' + autoPicks(tools, key).map(toolName).join(', ') + '.';
  drawPicks(tools);
}
function drawPicks(tools) {
  $('#nl-picks').replaceChildren(...nl.picks.map((id, i) =>
    el('button', { type: 'button', class: 'chip on', title: 'Убрать', onclick: () => { nl.picks.splice(i, 1); drawPicks(tools); } },
      `${i + 1}. ${toolName(id)}`, el('span', { class: 'x', 'aria-hidden': 'true' }, '×'))));
  $('#nl-input').hidden = nl.picks.length >= 5;
  $('#nl-options').replaceChildren(...tools.filter((t) => !nl.picks.includes(t.id)).map((t) => el('option', { value: `${t.name} — ${t.domain}` })));
}
async function saveNewsletter(empty, btn) {
  const key = $('#nl-month').value;
  busy(btn, true, 'Сохраняю…');
  try {
    await commit(async (d) => {
      let all = {};
      try { all = JSON.parse(b64ToText((await gh(`/repos/${REPO}/contents/${NL_PATH}?ref=${d.sha}`)).content)); } catch {}
      if (empty || !nl.picks.length) delete all[key]; else all[key] = nl.picks.slice(0, 5);
      nl.all = all;
      return { message: `Newsletter picks for ${key} (admin)`, files: { [NL_PATH]: JSON.stringify(all, null, 2) + '\n' } };
    });
    toast(empty ? `Выпуск ${key}: сайты выберутся автоматически.` : `Сохранено: выпуск ${key}.`, 'ok');
    loadPicks(await siteTools());
  } catch (e) { toast(e.status ? humanError(e) : e.message, 'bad'); }
  finally { busy(btn, false); }
}

/* ---------- services ---------- */
async function renderServices() {
  let google = null;
  try {
    const r = await fetch(`${SB}/auth/v1/settings`, { headers: { apikey: SB_KEY } });
    google = (await r.json()).external?.google;
  } catch {}
  const row = (name, note, href, state_) => el('div', { class: 'row row--plain' },
    el('div', { class: 'main' }, el('div', { class: 'name' }, name, state_ != null ? el('span', { class: 'badge ' + (state_ ? 'ok' : 'warn') }, state_ ? 'включено' : 'не настроено') : null),
      el('div', { class: 'sub' }, note)),
    el('div', { class: 'ops' }, el('a', { class: 'btn', href, target: '_blank', rel: 'noopener' }, 'Открыть ↗')));
  $('#services').replaceChildren(
    row('Supabase — база, аккаунты', 'Пользователи, комментарии, заявки, SQL', 'https://supabase.com/dashboard/project/uqfsxipvbccporjtsfoi'),
    row('Вход через Google', 'Supabase → Authentication → Providers → Google', 'https://supabase.com/dashboard/project/uqfsxipvbccporjtsfoi/auth/providers', google),
    row('Почта (Resend)', 'Письма для входа и рассылка, домен ehroz.pro', 'https://resend.com/emails'),
    row('GitHub Actions', 'Публикация сайта и ежемесячная рассылка', 'https://github.com/ehroz1/atlas.ehroz.pro/actions'),
    row('Секреты GitHub', 'Ключи для рассылки', 'https://github.com/ehroz1/atlas.ehroz.pro/settings/secrets/actions'),
    row('Gumroad — продажа Pro', 'Подписки, продажи и выплаты', 'https://app.gumroad.com/dashboard'),
    row('Google Cloud — OAuth', 'Клиент для входа через Google', 'https://console.cloud.google.com/auth/clients'),
    row('Porkbun — DNS', 'Домен ehroz.pro', 'https://porkbun.com/account/domainsSpeedy'),
  );
}

/* ---------- wiring ---------- */
window.onSitesReady = () => {
  const go = () => openTab(location.hash.slice(1) || 'overview');
  window.addEventListener('hashchange', go);
  go();
  whoIsAdmin().then((a) => { panel.admin = a; paintSiteAccount(a); updateCounts(); }).catch(() => paintSiteAccount(null));
};
document.addEventListener('DOMContentLoaded', () => {
  $('#sb-logout').addEventListener('click', async () => {
    const s = readSession();
    try { if (s?.access_token) await fetch(`${SB}/auth/v1/logout`, { method: 'POST', headers: { apikey: SB_KEY, Authorization: `Bearer ${s.access_token}` } }); } catch {}
    try { localStorage.removeItem(SB_STORE); } catch {}
    panel.admin = null;
    paintSiteAccount(null);
    document.querySelectorAll('[data-count]').forEach((n) => (n.textContent = ''));
    openTab(current);
  });
  $('#subs-filter').addEventListener('change', () => { skeleton.cards($('#subs-list')); renderSubs().catch((e) => { clearSkeletons(); fail(e); }); });
  $('#feedback-filter').addEventListener('change', () => { skeleton.cards($('#feedback-list')); renderFeedback().catch((e) => { clearSkeletons(); fail(e); }); });
  $('#comments-filter').addEventListener('change', () => { skeleton.cards($('#comments-list')); renderComments().catch((e) => { clearSkeletons(); fail(e); }); });
  $('#users-q').addEventListener('input', () => renderUsers(false));
  $('#nl-month').addEventListener('change', async () => loadPicks(await siteTools()));
  $('#nl-input').addEventListener('change', async () => {
    const tools = await siteTools();
    const v = $('#nl-input').value.trim();
    const t = tools.find((x) => `${x.name} — ${x.domain}` === v || x.name.toLowerCase() === v.toLowerCase());
    if (t && !nl.picks.includes(t.id) && nl.picks.length < 5) { nl.picks.push(t.id); $('#nl-input').value = ''; drawPicks(tools); }
  });
  $('#nl-save').addEventListener('click', (e) => saveNewsletter(false, e.target));
  $('#nl-clear').addEventListener('click', (e) => saveNewsletter(true, e.target));
  // a GitHub login can happen on the Sites tab; refresh newsletter rights after it
  $('#login-form').addEventListener('submit', () => setTimeout(() => current === 'newsletter' && renderNewsletter(), 1500));
});
