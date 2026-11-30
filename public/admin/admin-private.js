/*
 * Atlas admin, "Личное": the private shelf of sites and who may see it.
 * Everything lives in Supabase (supabase/006_private_sites.sql), not in the
 * repository: rows in private_sites, screenshots in the private bucket
 * private-shots, allowed emails in private_access. Changes show on the home
 * page at once, no publish step.
 *
 * Runs after admin.js and admin-panel.js and reuses their helpers:
 * $, el, toast, domainOf, favicon, toShotJpeg, db, busy, fail, SB, SITE.
 */
'use strict';

const pv = { rows: [], access: [], cats: null, editing: null, shotBlob: null, removeShot: false };
const PV_PRICING = { free: 'бесплатно', freemium: 'freemium', paid: 'платно' };
const pvForm = () => $('#pv-form');
const pvField = (name) => pvForm().elements[name];

async function pvCategories() {
  if (!pv.cats) {
    try {
      const r = await fetch(`${SITE}api/v1/categories.json`, { cache: 'no-store' });
      pv.cats = (await r.json()).categories.sort((a, b) => a.order - b.order);
    } catch { pv.cats = []; }
    const sel = pvField('category');
    for (const c of pv.cats) sel.append(el('option', { value: c.id }, c.name.ru || c.name.en));
  }
  return pv.cats;
}
const pvCatName = (id) => pv.cats?.find((c) => c.id === id)?.name.ru || id;

/** Signed links to screenshots in the private bucket (an hour is plenty for the admin). */
async function pvShotUrls(paths) {
  if (!paths.length) return new Map();
  try {
    const r = await db('/storage/v1/object/sign/private-shots', { method: 'POST', body: { expiresIn: 3600, paths } });
    return new Map(r.filter((x) => x.signedURL).map((x) => [x.path, SB + '/storage/v1' + x.signedURL]));
  } catch { return new Map(); }
}

window.renderPrivate = async function renderPrivate() {
  pvShow('list');
  $('#pv-setup').hidden = true;
  if (!$('#pv-rows').children.length) skeleton.rows($('#pv-rows'));
  await pvCategories();
  try {
    [pv.rows, pv.access] = await Promise.all([
      db('/rest/v1/private_sites?select=*&order=pinned.desc,created_at.desc'),
      db('/rest/v1/private_access?select=*&order=created_at.desc'),
    ]);
  } catch (e) {
    clearSkeletons();
    // 404 / "relation does not exist": the SQL hasn't been run yet
    if (e.status === 404 || /does not exist|schema cache/i.test(e.message)) { $('#pv-setup').hidden = false; $('#pv-rows').replaceChildren(); return; }
    throw e;
  }
  pvRenderList();
  pvRenderAccess();
};

function pvShow(which) {
  $('#pv-list').hidden = which !== 'list';
  $('#pv-access').hidden = which !== 'list';
  $('#pv-edit').hidden = which !== 'edit';
  window.scrollTo(0, 0);
}

function pvRenderList() {
  const q = $('#pv-q').value.trim().toLowerCase();
  const list = pv.rows.filter((r) => !q || [r.name, r.url, r.summary, r.note, ...(r.tags || [])].join(' ').toLowerCase().includes(q));
  $('#pv-count').textContent = `Сайтов: ${pv.rows.length}` + (list.length !== pv.rows.length ? ` · показано ${list.length}` : '');
  $('#pv-rows').replaceChildren(...list.map((r) =>
    el('div', { class: 'row' },
      favicon(r),
      el('div', { class: 'main', onclick: () => pvOpen(r) },
        el('div', { class: 'name' }, r.name),
        el('div', { class: 'sub' }, [domainOf(r.url), r.category ? pvCatName(r.category) : null, new Date(r.created_at).toLocaleDateString('ru')].filter(Boolean).join(' · '))),
      el('div', { class: 'tags' },
        r.shot ? null : el('span', { class: 'badge warn' }, 'нет скриншота'),
        r.pinned ? el('span', { class: 'badge' }, 'закреплён') : null,
        r.pricing ? el('span', { class: 'badge' }, PV_PRICING[r.pricing]) : null),
      el('div', { class: 'ops' },
        el('a', { class: 'btn', href: r.url, target: '_blank', rel: 'noopener noreferrer' }, 'Открыть ↗'),
        el('button', { class: 'btn', type: 'button', onclick: () => pvOpen(r) }, 'Изменить'),
        el('button', { class: 'btn danger', type: 'button', onclick: (e) => pvRemove(r, e.target) }, 'Удалить')),
    )));
  if (!list.length) $('#pv-rows').replaceChildren(el('div', { class: 'row row--plain row--empty' },
    el('div', { class: 'main' }, pv.rows.length ? 'Ничего не найдено' : 'Пока пусто. Нажмите «+ Добавить сайт».')));
}

function pvRenderAccess() {
  $('#pv-access-rows').replaceChildren(...pv.access.map((a) =>
    el('div', { class: 'row row--plain' },
      el('div', { class: 'main' },
        el('div', { class: 'name' }, a.email),
        el('div', { class: 'sub' }, [a.note, 'с ' + new Date(a.created_at).toLocaleDateString('ru')].filter(Boolean).join(' · '))),
      el('div', { class: 'ops' },
        el('button', { class: 'btn danger', type: 'button', onclick: async (e) => {
          if (!confirm(`Закрыть «Личное» для ${a.email}?`)) return;
          busy(e.target, true);
          try { await db(`/rest/v1/private_access?email=eq.${encodeURIComponent(a.email)}`, { method: 'DELETE', prefer: 'return=minimal' }); await window.renderPrivate(); toast('Доступ закрыт.', 'ok'); }
          catch (err) { fail(err); busy(e.target, false); }
        } }, 'Закрыть доступ')))));
  if (!pv.access.length) $('#pv-access-rows').replaceChildren(el('div', { class: 'row row--plain row--empty' },
    el('div', { class: 'main' }, 'Только администраторы.')));
}

async function pvOpen(r) {
  await pvCategories();
  pv.editing = r;
  pv.shotBlob = null;
  pv.removeShot = false;
  const f = pvForm();
  f.reset();
  $('#pv-error').textContent = '';
  $('#pv-title').textContent = r ? r.name : 'Новый сайт';
  $('#pv-delete').hidden = !r;
  if (r) {
    pvField('url').value = r.url;
    pvField('name').value = r.name;
    pvField('category').value = r.category || '';
    pvField('pricing').value = r.pricing || '';
    pvField('summary').value = r.summary || '';
    pvField('note').value = r.note || '';
    pvField('tags').value = (r.tags || []).join(', ');
    pvField('pinned').checked = !!r.pinned;
  }
  const img = $('#pv-shot-preview');
  img.hidden = true;
  img.removeAttribute('src');
  $('#pv-shot-remove').hidden = !r?.shot;
  if (r?.shot) {
    const url = (await pvShotUrls([r.shot])).get(r.shot);
    if (url && pv.editing === r) { img.src = url; img.hidden = false; }
  }
  pvShow('edit');
  pvField('url').focus();
}

async function pvSave(e) {
  e.preventDefault();
  const err = $('#pv-error');
  err.textContent = '';
  let url = pvField('url').value.trim();
  if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url;
  const name = pvField('name').value.trim();
  if (!/^https?:\/\/[^\s.]+\.[^\s]+$/i.test(url)) { err.textContent = 'Укажите адрес сайта.'; pvField('url').focus(); return; }
  if (!name) { err.textContent = 'Укажите название.'; pvField('name').focus(); return; }
  const row = {
    url,
    name,
    category: pvField('category').value || null,
    pricing: pvField('pricing').value || null,
    summary: pvField('summary').value.trim() || null,
    note: pvField('note').value.trim() || null,
    tags: pvField('tags').value.split(',').map((s) => s.trim()).filter(Boolean),
    pinned: pvField('pinned').checked,
  };
  const btn = $('#pv-save');
  busy(btn, true, 'Сохраняю…');
  try {
    const old = pv.editing;
    let saved;
    if (old) [saved] = await db(`/rest/v1/private_sites?id=eq.${old.id}`, { method: 'PATCH', body: row, prefer: 'return=representation' });
    else [saved] = await db('/rest/v1/private_sites', { method: 'POST', body: row, prefer: 'return=representation' });

    // screenshot: a new file replaces the old one (new name, so no stale cache); "remove" just drops it
    if (pv.shotBlob || (pv.removeShot && old?.shot)) {
      let shot = null;
      if (pv.shotBlob) {
        shot = `${saved.id}/${Date.now()}.jpg`;
        const s = await session();
        const res = await fetch(`${SB}/storage/v1/object/private-shots/${shot}`, {
          method: 'POST',
          headers: { apikey: SB_KEY, Authorization: `Bearer ${s.access_token}`, 'Content-Type': 'image/jpeg', 'x-upsert': 'true' },
          body: pv.shotBlob,
        });
        if (!res.ok) throw Object.assign(new Error('скриншот не загрузился (' + res.status + ')'), { status: res.status });
      }
      await db(`/rest/v1/private_sites?id=eq.${saved.id}`, { method: 'PATCH', body: { shot }, prefer: 'return=minimal' });
      if (old?.shot) await db('/storage/v1/object/private-shots', { method: 'DELETE', body: { prefixes: [old.shot] } }).catch(() => {});
    }
    toast(old ? `Сохранено: ${name}.` : `Добавлено в «Личное»: ${name}.`, 'ok');
    await window.renderPrivate();
  } catch (e2) {
    err.textContent = e2.status === 401 || e2.status === 403 ? 'Нет прав: войдите на сайте под аккаунтом администратора.' : 'Ошибка: ' + e2.message;
  } finally { busy(btn, false); }
}

async function pvRemove(r, btn) {
  if (!confirm(`Удалить «${r.name}» из личной подборки?`)) return;
  busy(btn, true);
  try {
    if (r.shot) await db('/storage/v1/object/private-shots', { method: 'DELETE', body: { prefixes: [r.shot] } }).catch(() => {});
    await db(`/rest/v1/private_sites?id=eq.${r.id}`, { method: 'DELETE', prefer: 'return=minimal' });
    toast(`Удалено: ${r.name}.`, 'ok');
    await window.renderPrivate();
  } catch (e) { fail(e); busy(btn, false); }
}

document.addEventListener('DOMContentLoaded', () => {
  $('#pv-add').addEventListener('click', () => pvOpen(null));
  $('#pv-back').addEventListener('click', () => pvShow('list'));
  $('#pv-cancel').addEventListener('click', () => pvShow('list'));
  $('#pv-form').addEventListener('submit', pvSave);
  $('#pv-delete').addEventListener('click', (e) => pv.editing && pvRemove(pv.editing, e.target));
  $('#pv-q').addEventListener('input', pvRenderList);
  // name from the address, like the catalog form
  pvField('url').addEventListener('change', () => {
    if (pvField('name').value.trim()) return;
    const d = domainOf(pvField('url').value.trim().replace(/^(?!https?:\/\/)/i, 'https://'));
    if (d && d.includes('.')) pvField('name').value = d.split('.')[0].replace(/^./, (c) => c.toUpperCase());
  });
  $('#pv-shot-file').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      pv.shotBlob = await toShotJpeg(file);
      pv.removeShot = false;
      const img = $('#pv-shot-preview');
      img.src = URL.createObjectURL(pv.shotBlob);
      img.hidden = false;
      $('#pv-shot-remove').hidden = false;
    } catch { toast('Не получилось прочитать картинку.', 'bad'); }
    e.target.value = '';
  });
  $('#pv-shot-remove').addEventListener('click', () => {
    pv.shotBlob = null;
    pv.removeShot = true;
    $('#pv-shot-preview').hidden = true;
    $('#pv-shot-remove').hidden = true;
  });
  $('#pv-access-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('#pv-access-email').value.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { $('#pv-access-email').focus(); return; }
    const btn = e.target.querySelector('button');
    busy(btn, true);
    try {
      await db('/rest/v1/private_access', { method: 'POST', body: { email, note: $('#pv-access-note').value.trim() || null }, prefer: 'resolution=merge-duplicates,return=minimal' });
      $('#pv-access-email').value = '';
      $('#pv-access-note').value = '';
      toast(`Доступ открыт: ${email}. Человеку нужно войти на сайте под этой почтой.`, 'ok');
      await window.renderPrivate();
    } catch (err) { fail(err); } finally { busy(btn, false); }
  });
});
