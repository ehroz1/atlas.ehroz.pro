/*
 * Atlas admin: images by drag and drop and from the clipboard.
 *
 * Every image field keeps its own <input type="file"> and "change" handler
 * (crop, preview, upload on save). This file only hands a dropped or pasted
 * file to that input, so all three ways — the button, a drop, Cmd/Ctrl+V —
 * go through the same code.
 *
 *   site screenshot      #shot-file      the "Скриншот" box on the Sites form
 *   private screenshot   #pv-shot-file   the "Скриншот" box on the Личное form
 *   article cover        #art-cover-file the "Обложка" box
 *   image in an article  #art-img-file   dropped on / pasted into a text box
 *
 * Paste picks the target by where the cursor is: in an article's text box
 * the image goes into the text, anywhere else on a form it goes to that
 * form's screenshot or cover. Only images are intercepted; pasting text
 * works as usual.
 */
'use strict';

(() => {
  const isImage = (f) => f && /^image\//.test(f.type);
  const visible = (n) => !!n && n.offsetParent !== null;

  /** Puts the file into the input and lets its own handler take it from there. */
  function feed(input, file, lang) {
    if (lang) input.dataset.lang = lang;
    const dt = new DataTransfer();
    dt.items.add(file);
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  /** The first image among dropped or pasted things; a screenshot copied to the clipboard has no name, so give it one. */
  function imageFrom(data) {
    if (!data) return null;
    let file = [...(data.files || [])].find(isImage);
    if (!file) for (const it of data.items || []) if (it.kind === 'file' && /^image\//.test(it.type)) { file = it.getAsFile(); break; }
    if (file && !file.name) file = new File([file], `paste-${Date.now()}.${file.type.split('/')[1] || 'png'}`, { type: file.type });
    return file || null;
  }
  const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');

  const zones = [];
  function zone(box, input, lang) {
    if (!box || !input) return;
    zones.push({ box, input, lang });
    box.classList.add('dropzone');
    let depth = 0; // dragenter/leave fire for every child; count them so the outline doesn't flicker
    box.addEventListener('dragenter', (e) => { if (!hasFiles(e)) return; e.preventDefault(); depth++; box.classList.add('is-drop'); });
    box.addEventListener('dragover', (e) => { if (!hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
    box.addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; box.classList.remove('is-drop'); } });
    box.addEventListener('drop', (e) => {
      depth = 0;
      box.classList.remove('is-drop');
      if (!hasFiles(e)) return;
      e.preventDefault();
      e.stopPropagation();
      const file = imageFrom(e.dataTransfer);
      if (file) feed(input, file, typeof lang === 'function' ? lang() : lang);
      else toast('Это не картинка: подойдут PNG, JPEG или WebP.', 'bad');
    });
  }

  /** "or drag it here / paste with ⌘V" under the button. */
  function hint(input, text) {
    const row = input?.closest('.file-row');
    if (row && !row.querySelector('.drop-hint')) row.append(el('small', { class: 'muted drop-hint' }, text));
  }

  document.addEventListener('DOMContentLoaded', () => {
    const mac = /Mac|iPhone|iPad/.test(navigator.platform);
    const paste = mac ? '⌘V' : 'Ctrl+V';
    const fieldsetOf = (id) => $(id)?.closest('fieldset');

    zone(fieldsetOf('#shot-file'), $('#shot-file'));
    zone(fieldsetOf('#pv-shot-file'), $('#pv-shot-file'));
    zone(fieldsetOf('#art-cover-file'), $('#art-cover-file'));
    for (const lang of ['ru', 'en']) {
      const ta = document.querySelector(`#art-form [name="body_${lang}"]`);
      zone(ta?.closest('.art-editor'), $('#art-img-file'), lang);
    }
    hint($('#shot-file'), `или перетащите сюда, или вставьте (${paste})`);
    hint($('#pv-shot-file'), `или перетащите сюда, или вставьте (${paste})`);
    hint($('#art-cover-file'), `или перетащите сюда, или вставьте (${paste}) вне текста статьи`);
    for (const lang of ['ru', 'en']) {
      const ta = document.querySelector(`#art-form [name="body_${lang}"]`);
      if (ta) ta.title = `Картинку можно перетащить в текст или вставить (${paste})`;
    }

    // a file dropped next to a box must not replace the admin page with the picture
    window.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
    window.addEventListener('drop', (e) => { if (hasFiles(e)) e.preventDefault(); });

    document.addEventListener('paste', (e) => {
      const file = imageFrom(e.clipboardData);
      if (!file) return; // text: leave it alone
      const active = document.activeElement;
      // in an article's text box: the picture goes into the text at the cursor
      const body = active?.matches?.('#art-form textarea[name^="body_"]') ? active : null;
      if (body) {
        e.preventDefault();
        feed($('#art-img-file'), file, body.name.slice(5));
        return;
      }
      // elsewhere: the screenshot / cover of the form that is open
      const target = zones.find((z) => z.input.id !== 'art-img-file' && visible(z.box));
      if (!target) return;
      e.preventDefault();
      feed(target.input, file);
      target.box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      toast('Картинка вставлена из буфера.', 'ok');
    });
  });
})();
