/* Masala – full opinion editor (Word-like) with embeddable Khilaf entries. */
'use strict';
window.V_masala = 7;
(function () {
  const FONTS = [['Cairo', 'Cairo'], ['Amiri', 'Amiri (Naskh)'], ['Noto Naskh Arabic', 'Naskh'], ['Noto Sans Malayalam', 'Malayalam'], ['Inter', 'Inter'], ['Georgia', 'Georgia'], ['Courier New', 'Mono']];
  const SIZES = [13, 15, 17, 19, 22, 26, 32, 40];
  const BLOCKS = [['p', 'Normal text'], ['h1', 'Heading 1'], ['h2', 'Heading 2'], ['h3', 'Heading 3'], ['blockquote', 'Quote']];
  let ed, page, titleIn, cur = null, isNew = false, saved = null, saveT = null;

  /* ---------- helpers ---------- */
  const textOf = html => { const d = document.createElement('div'); d.innerHTML = html || ''; d.querySelectorAll('.kh-b').forEach(n => n.remove()); return d.textContent.replace(/\s+/g, ' ').trim(); };
  const khCount = html => (String(html || '').match(/class="kh"/g) || []).length;
  const khBodyHtml = id => {
    const k = S.khilaf.find(x => x.id === id);
    if (!k) return '<div class="kh-miss">This khilaf was deleted</div>';
    return `<div class="kh-t">${esc(k.topic)}</div>` +
      (k.ops || []).map(o => `<div class="kh-op"><b>${esc(o.who || 'Opinion')}</b><div>${esc(o.view)}</div>${o.proof ? `<div class="kh-pf">${esc(o.proof)}</div>` : ''}</div>`).join('') +
      (k.conc ? `<div class="kh-cn">✔ ${esc(k.conc)}</div>` : '');
  };
  const chipHtml = k => `<div class="kh" contenteditable="false" data-kh="${k.id}"><div class="kh-h"><span>⚖ <b>${esc(k.topic)}</b></span><span class="kh-ar">▾</span></div><div class="kh-b" hidden></div></div>`;

  /* ---------- list tab ---------- */
  window.renderMasala = () => {
    S.masail ||= [];
    $('#title').textContent = 'Masala';
    const list = S.masail.filter(x => match(query, x.title, textOf(x.html))).sort((a, b) => b.upd - a.upd);
    view.innerHTML = list.length ? list.map(x => {
      const n = khCount(x.html), words = textOf(x.html);
      return `<div class="card" onclick="openMasala('${x.id}')"><h3>${esc(x.title || 'Untitled')}</h3>
        <div class="date">${fmtDate(x.upd)}</div>
        <div class="body clamp">${esc(words.slice(0, 200))}</div>
        ${n ? `<div class="meta"><span class="tag">⚖ ${n} khilaf</span></div>` : ''}
        ${editMode ? `<div class="actions" onclick="event.stopPropagation()"><button class="del" onclick="delItem('masail','${x.id}')">Delete</button></div>` : ''}</div>`;
    }).join('') : empty('📝', query ? 'Nothing found' : 'No masala yet.<br>Tap + to write your full opinion on an issue.');
  };
  window.addMasala = () => openEditor(null);
  window.openMasala = id => openEditor(S.masail.find(x => x.id === id));

  /* ---------- editor DOM ---------- */
  function build() {
    ed = document.createElement('div'); ed.id = 'ed'; ed.dir = 'ltr';
    const sep = '<i class="sep"></i>';
    const b = (c, label, title, extra = '') => `<button type="button" class="tb" data-c="${c}" title="${title}" ${extra}>${label}</button>`;
    ed.innerHTML = `
      <div class="ed-top"><button type="button" id="ed_back" class="tb big" title="Back">←</button>
        <input id="ed_title" type="text" placeholder="Masala title" autocomplete="off">
        <button type="button" id="ed_more" class="tb big" title="More">⋮</button></div>
      <div class="ed-tools" id="ed_tools">
        ${b('undo', '↶', 'Undo')}${b('redo', '↷', 'Redo')}${sep}
        <select id="t_block" title="Style">${BLOCKS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>
        <select id="t_font" title="Font">${FONTS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>
        <select id="t_size" title="Size">${SIZES.map(s => `<option value="${s}" ${s === 19 ? 'selected' : ''}>${s}</option>`).join('')}</select>${sep}
        ${b('bold', '<b>B</b>', 'Bold')}${b('italic', '<i>I</i>', 'Italic')}${b('underline', '<u>U</u>', 'Underline')}${b('strikeThrough', '<s>S</s>', 'Strikethrough')}
        <label class="tb clr" title="Text colour"><span style="border-bottom:3px solid #b3392f">A</span><input type="color" id="t_color" value="#b3392f"></label>
        <label class="tb clr" title="Highlight"><span style="background:#fff3a3;padding:0 4px">ab</span><input type="color" id="t_hi" value="#fff3a3"></label>${sep}
        ${b('justifyRight', '⇥', 'Align right')}${b('justifyCenter', '↔', 'Center')}${b('justifyLeft', '⇤', 'Align left')}${b('justifyFull', '☰', 'Justify')}${sep}
        ${b('insertUnorderedList', '•≡', 'Bullet list')}${b('insertOrderedList', '1≡', 'Numbered list')}${b('outdent', '⇠', 'Outdent')}${b('indent', '⇢', 'Indent')}
        ${b('_rtl', 'RTL', 'Right to left')}${b('_ltr', 'LTR', 'Left to right')}${sep}
        ${b('insertHorizontalRule', '―', 'Divider line')}${b('_table', '▦', 'Table')}${b('removeFormat', 'Tₓ', 'Clear formatting')}
        <button type="button" class="tb kh-btn" data-c="_khilaf" title="Insert khilaf">⚖ Khilaf</button>
      </div>
      <div class="ed-scroll"><div id="ed_page" class="paper" contenteditable="true" spellcheck="false" data-ph="Write your full opinion on this masala here…"></div></div>
      <div class="ed-status"><span id="ed_wc"></span><span id="ed_saved"></span></div>`;
    document.body.appendChild(ed);
    page = $('#ed_page', ed); page.setAttribute('dir', 'auto'); titleIn = $('#ed_title', ed);

    // keep the selection when pressing toolbar buttons
    $('#ed_tools', ed).addEventListener('pointerdown', e => { if (!e.target.closest('select,input')) e.preventDefault(); });
    $('#ed_tools', ed).addEventListener('click', e => {
      const t = e.target.closest('.tb[data-c]'); if (!t) return;
      const c = t.dataset.c;
      if (c === '_khilaf') return pickKhilaf();
      if (c === '_table') return exec('insertHTML', '<table class="tbl"><tr><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr><tr><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr></table><p><br></p>');
      if (c === '_rtl' || c === '_ltr') return setDir(c === '_rtl' ? 'rtl' : 'ltr');
      exec(c);
    });
    $('#t_block', ed).onchange = e => exec('formatBlock', e.target.value);
    $('#t_font', ed).onchange = e => exec('fontName', e.target.value);
    $('#t_size', ed).onchange = e => setSize(+e.target.value);
    $('#t_color', ed).onchange = e => exec('foreColor', e.target.value);
    $('#t_hi', ed).onchange = e => exec('hiliteColor', e.target.value);
    document.addEventListener('selectionchange', () => {
      const s = getSelection();
      if (s.rangeCount && page.contains(s.anchorNode)) { saved = s.getRangeAt(0).cloneRange(); syncTools(); }
    });
    page.addEventListener('input', changed);
    titleIn.addEventListener('input', changed);
    page.addEventListener('paste', e => { e.preventDefault(); const t = (e.clipboardData || window.clipboardData).getData('text/plain'); document.execCommand('insertText', false, t); });
    page.addEventListener('click', e => {                       // open / close an embedded khilaf
      const h = e.target.closest('.kh-h'); if (!h) return;
      const box = h.closest('.kh'), body = box.querySelector('.kh-b'), open = body.hidden;
      if (open) body.innerHTML = khBodyHtml(box.dataset.kh);
      body.hidden = !open; box.classList.toggle('open', open);
    });
    $('#ed_back', ed).onclick = closeEditor;
    $('#ed_more', ed).onclick = moreMenu;
    document.addEventListener('visibilitychange', () => { if (document.hidden && cur) flush(); });
  }

  const restore = () => { if (document.activeElement !== page) { page.focus(); } const s = getSelection(); if (saved && !(s.rangeCount && page.contains(s.anchorNode))) { s.removeAllRanges(); s.addRange(saved); } };
  function exec(cmd, val) {
    restore();
    try { document.execCommand('styleWithCSS', false, true); } catch { }
    document.execCommand(cmd, false, val == null ? null : val);
    changed(); syncTools();
  }
  function setSize(px) {
    restore();
    try { document.execCommand('styleWithCSS', false, false); } catch { }
    document.execCommand('fontSize', false, '7');
    page.querySelectorAll('font[size="7"]').forEach(f => { const sp = document.createElement('span'); sp.style.fontSize = px + 'px'; while (f.firstChild) sp.appendChild(f.firstChild); f.replaceWith(sp); });
    changed();
  }
  function setDir(d) {
    restore();
    const s = getSelection(); if (!s.rangeCount) return;
    let n = s.anchorNode; while (n && n !== page && !(n.nodeType === 1 && /^(P|DIV|H[1-6]|LI|BLOCKQUOTE|TD)$/.test(n.nodeName) && !n.classList.contains('kh-b'))) n = n.parentNode;
    if (!n || n === page) { document.execCommand('formatBlock', false, 'p'); n = s.anchorNode; while (n && n !== page && n.nodeType !== 1) n = n.parentNode; }
    if (n && n !== page) { n.dir = d; n.style.textAlign = d === 'rtl' ? 'right' : 'left'; }
    changed();
  }
  function syncTools() {
    ed.querySelectorAll('.tb[data-c]').forEach(b => {
      const c = b.dataset.c; if (c[0] === '_' || /^(undo|redo|outdent|indent|insertHorizontalRule|removeFormat)$/.test(c)) return;
      let on = false; try { on = document.queryCommandState(c); } catch { } b.classList.toggle('on', on);
    });
    try { const f = document.queryCommandValue('formatBlock').toLowerCase().replace(/[<>]/g, ''); const sel = $('#t_block', ed); if ([...sel.options].some(o => o.value === f)) sel.value = f; } catch { }
  }

  /* ---------- khilaf picker ---------- */
  function pickKhilaf() {
    if (!S.khilaf.length) return openSheet(`<h2>Insert khilaf</h2><p class="hint">No khilaf saved yet. Add one first from the Khilaf page.</p><button class="btn sec" onclick="closeSheet()">Close</button>`);
    const draw = q => {
      const l = S.khilaf.filter(k => match(q, k.topic, (k.ops || []).map(o => o.view).join(' '))).sort((a, b) => b.t - a.t);
      $('#kh_list').innerHTML = l.length ? l.map(k => `<button onclick="insertKhilaf('${k.id}')"><span class="mi">⚖</span><span>${esc(k.topic)}<small>${(k.ops || []).length} opinions</small></span></button>`).join('') : '<p class="hint">No results</p>';
    };
    openSheet(`<h2>Insert khilaf</h2><input type="text" id="kh_q" placeholder="Search…" style="margin-bottom:10px"><div class="menu" id="kh_list"></div><button class="btn sec" onclick="closeSheet()">Cancel</button>`);
    draw(''); $('#kh_q').oninput = e => draw(e.target.value.trim());
  }
  window.insertKhilaf = id => {
    const k = S.khilaf.find(x => x.id === id); if (!k) return;
    closeSheet(); restore();
    document.execCommand('insertHTML', false, chipHtml(k) + '<p><br></p>');
    changed();
  };

  /* ---------- save / open / close ---------- */
  function serialize() {
    const c = page.cloneNode(true);
    c.querySelectorAll('.kh').forEach(k => { k.classList.remove('open'); const b = k.querySelector('.kh-b'); if (b) { b.innerHTML = ''; b.hidden = true; } });
    return c.innerHTML;
  }
  function refreshChips() {
    page.querySelectorAll('.kh').forEach(k => {
      const x = S.khilaf.find(i => i.id === k.dataset.kh), t = k.querySelector('.kh-h b');
      if (t) t.textContent = x ? x.topic : '(deleted)';
    });
  }
  function counts() {
    const t = (page.innerText ?? page.textContent).replace(/\s+/g, ' ').trim();
    $('#ed_wc', ed).textContent = (t ? t.split(' ').length : 0) + ' words';
  }
  function changed() { counts(); $('#ed_saved', ed).textContent = '…'; clearTimeout(saveT); saveT = setTimeout(flush, 700); }
  function flush() {
    clearTimeout(saveT); if (!cur) return;
    const html = serialize(), title = titleIn.value.trim();
    const hasContent = title || textOf(html) || khCount(html);
    if (!hasContent && isNew) return;
    cur.title = title; cur.html = html; cur.upd = Date.now();
    if (isNew) { S.masail.push(cur); isNew = false; }
    save(); $('#ed_saved', ed).textContent = '✓ Saved';
  }
  function openEditor(m) {
    if (!ed) build();
    S.masail ||= [];
    isNew = !m; cur = m || { id: uid(), t: Date.now(), upd: Date.now(), title: '', html: '' };
    titleIn.value = cur.title || ''; page.innerHTML = cur.html || ''; refreshChips();
    try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch { }
    ed.classList.add('show'); document.body.classList.add('noscroll');
    counts(); $('#ed_saved', ed).textContent = ''; saved = null;
    if (isNew) setTimeout(() => titleIn.focus(), 150);
  }
  function closeEditor() { flush(); if (cur && !isNew && !cur.title && !textOf(cur.html) && !khCount(cur.html)) S.masail = S.masail.filter(x => x.id !== cur.id), save(); ed.classList.remove('show'); document.body.classList.remove('noscroll'); cur = null; render(); }

  /* ---------- menu: export / copy / delete ---------- */
  function expandedHtml() {
    const c = page.cloneNode(true);
    c.querySelectorAll('.kh').forEach(k => {
      const b = k.querySelector('.kh-b'), h = k.querySelector('.kh-h');
      const box = document.createElement('div'); box.setAttribute('style', 'border:1px solid #c9b27a;background:#faf6ea;padding:8px 12px;margin:10px 0');
      box.innerHTML = `<p><b>⚖ ${esc((S.khilaf.find(x => x.id === k.dataset.kh) || { topic: '' }).topic)}</b></p>` + khBodyHtml(k.dataset.kh).replace(/^<div class="kh-t">.*?<\/div>/, '');
      k.replaceWith(box);
    });
    return c.innerHTML;
  }
  function moreMenu() {
    flush();
    openSheet(`<h2>Masala</h2><div class="menu">
      <button onclick="masalaWord()"><span class="mi">📄</span>Export to Word (.doc)</button>
      <button onclick="masalaCopy()"><span class="mi">📋</span>Copy text</button>
      <button onclick="masalaDelete()"><span class="mi">🗑</span>Delete masala</button></div>
      <button class="btn sec" onclick="closeSheet()">Close</button>`);
  }
  window.masalaWord = () => {
    const title = titleIn.value.trim() || 'Masala';
    const doc = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{font-family:Cairo,Arial,sans-serif;font-size:14pt;line-height:1.8}table{border-collapse:collapse}td{border:1px solid #888;padding:4px}</style></head><body><h1>${esc(title)}</h1>${expandedHtml()}</body></html>`;
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff', doc], { type: 'application/msword' }));
    a.download = title.replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 40) + '.doc'; document.body.appendChild(a); a.click(); a.remove();
    closeSheet(); toast('Exported – open the file in Word');
  };
  window.masalaCopy = () => {
    const c = document.createElement('div'); c.innerHTML = expandedHtml(); document.body.appendChild(c); const t = (titleIn.value.trim() + "\n\n" + (c.innerText ?? c.textContent)).trim(); c.remove();
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => { closeSheet(); toast('Copied'); }, () => toast('Copy not available'));
  };
  window.masalaDelete = () => openSheet(`<h2>Delete this masala?</h2><p class="hint">This cannot be undone.</p>
    <button class="btn danger" onclick="masalaDoDelete()">Delete</button><button class="btn sec" onclick="closeSheet()">Cancel</button>`);
  window.masalaDoDelete = () => { S.masail = S.masail.filter(x => x.id !== cur.id); isNew = false; save(); closeSheet(); cur = null; ed.classList.remove('show'); document.body.classList.remove('noscroll'); render(); toast('Deleted'); };
})();
