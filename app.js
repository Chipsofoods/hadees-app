/* Hadees Notebook – personal PWA. All data stays on this device (localStorage). */
'use strict';
window.V_app = 7;

const KEY = 'hadeesNotebook.v1';
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- default babs (keywords are editable via backup JSON / grow automatically) ---------- */
const UNSORTED = 'غير مصنّف (للمراجعة)';
const DEFAULT_BABS = [
  ['النية', 'Niyyah (Intention)', 'niyyah niyyath intention niyat deeds judged ഉദ്ദേശ്യം നിയ്യത്ത് النية بالنيات'],
  ['الإيمان والتوحيد', 'Eemaan & Tawheed', 'iman eman faith tawheed belief shirk angels ഈമാൻ വിശ്വാസം തൗഹീദ് ശിർക്ക് الإيمان التوحيد'],
  ['الطهارة والوضوء', 'Tahara & Wudu', 'wudu ablution purity tahara clean ghusl water വുദു ശുദ്ധി ഗുസ്ൽ കുളി الوضوء الطهارة غسل'],
  ['الصلاة', 'Salah (Prayer)', 'salah salat prayer namaz rakat sujood ruku prostration imam jamaah namaskaram നമസ്കാരം സലാത്ത് സുജൂദ് റുകൂഅ് الصلاة السجود الركوع'],
  ['الجمعة والخطبة', 'Jumuah & Khutba', 'jumuah jumua friday khutba khutbah sermon ജുമുഅ വെള്ളിയാഴ്ച ഖുത്ബ الجمعة الخطبة'],
  ['الزكاة والصدقة', 'Zakat & Sadaqah', 'zakat zakah charity sadaqah sadaqa poor alms spend സകാത്ത് സ്വദഖ ദാനം الزكاة الصدقة'],
  ['الصيام', 'Sawm (Fasting)', 'sawm siyam fasting fast ramadan iftar suhoor sahur nombu നോമ്പ് റമദാൻ ഇഫ്താർ الصيام رمضان'],
  ['الحج والعمرة', 'Hajj & Umrah', 'hajj umrah pilgrimage kaaba ka\'bah arafah tawaf makkah ഹജ്ജ് ഉംറ കഅ്ബ الحج العمرة'],
  ['الأخلاق', 'Akhlaq (Character)', 'akhlaq character manners kindness honesty truth patience anger lie smile ethics സ്വഭാവം സത്യം ക്ഷമ അഹങ്കാരം الأخلاق الصدق الصبر'],
  ['الدعاء والذكر', 'Dua & Dhikr', 'dua supplication dhikr zikr remembrance istighfar tasbih forgiveness പ്രാർത്ഥന ദിക്ർ ദുആ الدعاء الذكر الاستغفار'],
  ['العلم', 'Ilm (Knowledge)', 'ilm knowledge learn seek scholar teach quran recite ജ്ഞാനം വിജ്ഞാനം അറിവ് العلم العلماء'],
  ['النكاح والأسرة', 'Nikah & Family', 'nikah marriage wife husband spouse parents mother father children family kinship വിവാഹം നിക്കാഹ് മാതാപിതാക്കൾ കുടുംബം النكاح الزواج الوالدين'],
  ['الجنائز والموت', 'Janazah & Death', 'janazah death funeral grave dead burial qabr afterlife ജനാസ മരണം ഖബർ الجنازة الموت القبر'],
  ['البيوع والحلال والحرام', 'Business & Halal/Haram', 'trade business riba interest sale buy halal haram loan debt usury വ്യാപാരം പലിശ ഹലാൽ ഹറാം البيع الربا الحلال الحرام'],
  ['الجنة والنار', 'Jannah & Jahannam', 'jannah paradise hell jahannam fire hereafter judgement qiyamah day ജന്നത്ത് സ്വർഗ്ഗം നരകം ഖിയാമത്ത് الجنة النار القيامة'],
];

function seed() {
  return { babs: DEFAULT_BABS.map(([name, en, kw]) => ({ id: uid(), name, kw: kw.split(/\s+/).map(norm).filter(Boolean) })), hadees: [], khutba: [], khilaf: [], quran: [], masail: [] };
}

/* ---------- storage ---------- */
let S;
function load() {
  try { S = JSON.parse(localStorage.getItem(KEY)); } catch { S = null; }
  if (!S || !Array.isArray(S.babs)) S = seed();
  S.hadees ||= []; S.khutba ||= []; S.khilaf ||= []; S.quran ||= []; S.masail ||= [];
  DEFAULT_BABS.forEach(([ar, en]) => { const b = S.babs.find(x => x.name === en); if (b) b.name = ar; });   // old English names -> Arabic
  const u = S.babs.find(x => x.name === 'Unsorted (review)'); if (u) u.name = UNSORTED;
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch { toast('Storage full or blocked – export a backup!'); }
}

/* ---------- text helpers & bab detection ---------- */
function norm(s) {
  return String(s || '').toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')   // Arabic harakat / tatweel
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/['’`]/g, '');
}
const STOP = new Set('the and for that with this was were from have has his her him she they them you not but are who what when then which said says narrated reported prophet messenger allah peace upon him اللہ ان عن قال رسول الله صلى الله عليه وسلم'.split(' '));
function tokens(s) {
  return (norm(s).match(/[\p{L}\p{N}\p{M}]+/gu) || []).filter(t => t.length >= 3 && !STOP.has(t));
}
function suggestBab(text) {
  const t = norm(text);
  if (t.trim().length < 3) return null;
  const toks = new Set(tokens(text));
  let best = null, bestScore = 0;
  for (const b of S.babs) {
    let sc = 0;
    for (const k of b.kw || []) if (k.length >= 3 && t.includes(k)) sc += 3;
    // learn from hadees already filed under this bab
    const learned = new Set();
    for (const h of S.hadees) if (h.bab === b.id) tokens([h.ar, h.ml, h.note].join(' ')).forEach(x => x.length >= 4 && learned.add(x));
    toks.forEach(x => { if (x.length >= 4 && learned.has(x)) sc += 1; });
    if (sc > bestScore) { bestScore = sc; best = b; }
  }
  return bestScore >= 3 ? best : null;
}

/* ---------- ui state ---------- */
const view = $('#view'), sheet = $('#sheet'), backdrop = $('#backdrop');
let tab = 'hadees', babView = null, query = '', editMode = false, qTag = '';
const openCards = new Set();
const GRADE_AR = { Sahih: 'Sahih', Hasan: 'Hasan', Daif: 'Daif', Mawdu: 'Mawdu' };

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2300); }
function openSheet(html) { sheet.innerHTML = '<div class="grab"></div>' + html; sheet.scrollTop = 0; sheet.classList.add('show'); backdrop.classList.add('show'); }
function closeSheet() { sheet.classList.remove('show'); backdrop.classList.remove('show'); }
backdrop.onclick = closeSheet;
const fmtDate = d => { try { return new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); } catch { return d || ''; } };
const match = (q, ...f) => !q || norm(f.join(' ')).includes(norm(q));
const babName = id => (S.babs.find(b => b.id === id) || { name: 'غير مصنّف' }).name;
const tg = btn => { const c = btn.closest('.card'), id = c.dataset.id; c.classList.toggle('open'); c.classList.contains('open') ? openCards.add(id) : openCards.delete(id); };
window.tg = tg;
const toggleBtn = (label) => `<button class="tg" onclick="tg(this)"><span class="o">${label} ▾</span><span class="c">Hide ▴</span></button>`;
const oc = id => openCards.has(id) ? 'open' : '';

/* ---------- render ---------- */
function render() {
  document.querySelectorAll('#nav button[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  $('#btnEdit').classList.toggle('on', editMode);
  $('#q').placeholder = { hadees: 'Search hadees…', khutba: 'Search khutba notes…', khilaf: 'Search khilaf…', quran: 'Search ayat or topic…', masala: 'Search masala…' }[tab];
  if (tab === 'hadees') renderHadees();
  if (tab === 'khutba') renderKhutba();
  if (tab === 'khilaf') renderKhilaf();
  if (tab === 'quran') renderQuran();
  if (tab === 'masala') window.renderMasala && window.renderMasala();
}

function renderHadees() {
  const babObj = babView && S.babs.find(b => b.id === babView);
  const red = S.hadees.filter(x => !x.grade).length;
  $('#title').textContent = babView === '__red' ? 'Grade not checked' : babObj ? babObj.name : 'Hadees';
  const back = n => `<div class="crumb"><button onclick="goBab(null)">← All babs</button><span>· ${n} hadees</span></div>`;
  let h = '';
  if (query) {
    const list = S.hadees.filter(x => match(query, x.ar, x.ml, x.src, x.narr, x.note, babName(x.bab))).sort((a, b) => b.t - a.t);
    h = list.length ? list.map(hadithCard).join('') : empty('🔍', 'Nothing found');
  } else if (babView === '__red') {
    const list = S.hadees.filter(x => !x.grade).sort((a, b) => a.t - b.t);
    h = back(list.length) + (list.length ? `<button class="btn sm" style="margin-bottom:12px" onclick="startVerify()">✦ Verify all with AI</button>` + list.map(hadithCard).join('') : empty('✅', 'All hadees have a grade'));
  } else if (babObj) {
    const list = S.hadees.filter(x => x.bab === babObj.id).sort((a, b) => a.t - b.t);
    h = back(list.length) + (list.length ? list.map(hadithCard).join('') : empty('📖', 'No hadees in this bab yet'));
  } else {
    const total = S.hadees.length;
    const counts = {}; S.hadees.forEach(x => counts[x.bab] = (counts[x.bab] || 0) + 1);
    const babs = [...S.babs].sort((a, b) => (counts[b.id] || 0) - (counts[a.id] || 0) || a.name.localeCompare(b.name, 'ar'));
    const withData = babs.filter(b => counts[b.id]), noData = babs.filter(b => !counts[b.id]);
    const tile = b => `<div class="bab" onclick="goBab('${b.id}')">
        ${editMode ? `<div class="ed" onclick="event.stopPropagation()"><button onclick="renameBab('${b.id}')">✎</button>${counts[b.id] ? '' : `<button onclick="deleteBab('${b.id}')">🗑</button>`}</div>` : ''}
        <div class="nm">${esc(b.name)}</div><div class="ct"><b>${counts[b.id] || 0}</b>hadees</div></div>`;
    h = `<div class="crumb">${total} hadees · ${S.babs.length} babs</div>`;
    if (red) h += `<div class="redbar" onclick="goBab('__red')"><div><b>${red}</b> hadees grade not checked</div><span>View ›</span></div>`;
    h += withData.length ? `<div class="grid">${withData.map(tile).join('')}</div>` : empty('📖', 'Tap + to add your first hadees.<br>The bab is chosen automatically.');
    if (noData.length && (editMode || !withData.length)) h += `<div class="crumb" style="margin-top:18px">Empty babs</div><div class="grid">${noData.map(tile).join('')}</div>`;
  }
  view.innerHTML = h;
}
function hadithCard(x) {
  const hasMore = x.ml || x.narr || x.src || x.note;
  return `<div class="card ${x.grade ? '' : 'unchecked'} ${oc(x.id)}" data-id="${x.id}">
    ${x.ar ? `<p class="ar">${esc(x.ar)}</p>` : ''}
    <div class="meta">${query || !babView || babView === '__red' ? `<span class="tag g">${esc(babName(x.bab))}</span>` : ''}${x.grade ? `<span class="tag ${/daif|mawdu/i.test(x.grade) ? 'red' : ''}">${esc(GRADE_AR[x.grade] || x.grade)}</span>` : `<span class="tag red">⚠ Grade not checked</span>`}</div>
    <div class="actions">${toggleBtn('Meaning')}${x.grade ? '' : `<button onclick="setGrade('${x.id}')">Set grade</button>`}${editMode ? `<button onclick="editHadith('${x.id}')">✎ Edit</button><button class="del" onclick="delItem('hadees','${x.id}')">Delete</button>` : ''}</div>
    <div class="more">
      ${x.ml ? `<p class="ml">${esc(x.ml)}</p>` : ''}
      ${(x.narr || x.src) ? `<div class="src">${x.narr ? esc(x.narr) + (x.src ? ' · ' : '') : ''}${esc(x.src || '')}${x.gsrc ? ` · <i>grade: ${esc(x.gsrc)}</i>` : ''}</div>` : ''}
      ${x.note ? `<div class="note">${esc(x.note)}</div>` : ''}
      <div class="actions"><button onclick="copyItem('hadees','${x.id}')">Copy</button></div>
    </div></div>`;
}
function renderKhutba() {
  $('#title').textContent = 'Khutba Notes';
  const list = S.khutba.filter(x => match(query, x.title, x.body, x.place, x.tags)).sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.t - a.t);
  view.innerHTML = list.length ? list.map(x => `<div class="card ${oc(x.id)}" data-id="${x.id}"><h3>${esc(x.title || 'Untitled')}</h3>
      <div class="date">${fmtDate(x.date)}${x.place ? ' · ' + esc(x.place) : ''}</div>
      ${x.tags ? `<div class="meta">${x.tags.split(',').map(t => t.trim()).filter(Boolean).map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>` : ''}
      <div class="actions">${toggleBtn('Notes')}${editMode ? `<button onclick="editKhutba('${x.id}')">✎ Edit</button><button class="del" onclick="delItem('khutba','${x.id}')">Delete</button>` : ''}</div>
      <div class="more"><div class="body">${esc(x.body)}</div>
      <div class="actions"><button onclick="copyItem('khutba','${x.id}')">Copy</button></div></div></div>`).join('')
    : empty('🎙', query ? 'Nothing found' : 'No khutba notes yet.<br>Tap + to add one.');
}
function renderKhilaf() {
  $('#title').textContent = 'Khilaf';
  const list = S.khilaf.filter(x => match(query, x.topic, x.conc, x.ops.map(o => [o.who, o.view, o.proof].join(' ')).join(' '))).sort((a, b) => b.t - a.t);
  view.innerHTML = list.length ? list.map(x => `<div class="card ${oc(x.id)}" data-id="${x.id}"><h3>${esc(x.topic)}</h3>
    ${x.conc ? `<div class="concl">✔ ${esc(x.conc)}</div>` : ''}
    <div class="actions">${toggleBtn('Opinions')}${editMode ? `<button onclick="editKhilaf('${x.id}')">✎ Edit</button><button class="del" onclick="delItem('khilaf','${x.id}')">Delete</button>` : ''}</div>
    <div class="more">
    ${x.ops.map(o => `<div class="op"><b>${esc(o.who || 'Opinion')}</b><div>${esc(o.view)}</div>${o.proof ? `<div class="dl">${esc(o.proof)}</div>` : ''}</div>`).join('')}
    <div class="actions"><button onclick="copyItem('khilaf','${x.id}')">Copy</button></div></div></div>`).join('')
    : empty('⚖', query ? 'Nothing found' : 'No khilaf yet.<br>Tap + to add one.');
}
function renderQuran() {
  $('#title').textContent = 'Quran Ayat';
  const tags = [...new Set(S.quran.flatMap(x => (x.tags || '').split(',').map(t => t.trim()).filter(Boolean)))].sort((a, b) => a.localeCompare(b));
  if (qTag && !tags.includes(qTag)) qTag = '';
  const list = S.quran.filter(x => (!qTag || (x.tags || '').split(',').map(t => norm(t.trim())).includes(norm(qTag))) && match(query, x.surah, x.ayah, x.ar, x.ml, x.tags, x.note)).sort((a, b) => b.t - a.t);
  const chips = tags.length ? `<div class="chiprow"><button class="${qTag ? '' : 'on'}" onclick="setQTag('')">All</button>${tags.map(t => `<button class="${qTag === t ? 'on' : ''}" data-t="${esc(t)}" onclick="setQTag(this.dataset.t)">${esc(t)}</button>`).join('')}</div>` : '';
  view.innerHTML = chips + (list.length ? list.map(x => `<div class="card ${oc(x.id)}" data-id="${x.id}">
    ${x.ar ? `<p class="ar">${esc(x.ar)}</p>` : ''}
    <div class="src">${esc(x.surah || '')}${x.ayah ? ' · ' + esc(x.ayah) : ''}</div>
    ${x.tags ? `<div class="meta">${x.tags.split(',').map(t => t.trim()).filter(Boolean).map(t => `<span class="tag g">${esc(t)}</span>`).join('')}</div>` : ''}
    <div class="actions">${toggleBtn('Meaning')}${editMode ? `<button onclick="editQuran('${x.id}')">✎ Edit</button><button class="del" onclick="delItem('quran','${x.id}')">Delete</button>` : ''}</div>
    <div class="more">
      ${x.ml ? `<p class="ml">${esc(x.ml)}</p>` : ''}
      ${x.note ? `<div class="note">${esc(x.note)}</div>` : ''}
      <div class="actions"><button onclick="copyItem('quran','${x.id}')">Copy</button></div></div></div>`).join('')
    : empty('📖', query || qTag ? 'Nothing found' : 'No ayat saved yet.<br>Tap + to add one and tag it by topic or occasion.'));
}
window.setQTag = t => { qTag = t; render(); };
window.addQuran = () => quranForm(null);
window.editQuran = id => quranForm(S.quran.find(x => x.id === id));
function quranForm(q) {
  editing = q;
  openSheet(`<h2>${q ? 'Edit ayah' : 'Add ayah'}</h2>
    <div class="row2"><div><label>Surah</label><input type="text" id="q_surah" value="${esc(q?.surah)}" placeholder="Al-Baqarah"></div>
    <div><label>Ayah no.</label><input type="text" id="q_ayah" value="${esc(q?.ayah)}" placeholder="255 / 2:255"></div></div>
    <label>Ayah text (Arabic)</label><textarea id="q_ar" class="arf">${esc(q?.ar)}</textarea>
    <label>Meaning / translation</label><textarea id="q_ml">${esc(q?.ml)}</textarea>
    <label>Topic / occasion tags (comma separated)</label><input type="text" id="q_tags" value="${esc(q?.tags)}" placeholder="sabr, death, fasting, khutba">
    <label>My note</label><textarea id="q_note" style="min-height:64px">${esc(q?.note)}</textarea>
    <button class="btn" onclick="saveQuran()">Save</button><button class="btn sec" onclick="closeSheet()">Cancel</button>`);
}
window.saveQuran = () => {
  const ar = $('#q_ar').value.trim(), ml = $('#q_ml').value.trim();
  if (!ar && !ml) return toast('Enter the ayah');
  const rec = { surah: $('#q_surah').value.trim(), ayah: $('#q_ayah').value.trim(), ar, ml, tags: $('#q_tags').value.trim().replace(/،/g, ','), note: $('#q_note').value.trim() };
  if (editing) Object.assign(editing, rec); else S.quran.push({ id: uid(), t: Date.now(), ...rec });
  save(); closeSheet(); tab = 'quran'; query = ''; $('#q').value = ''; render(); toast('Saved');
};
window.setGrade = id => openSheet(`<h2>Set grade</h2><div class="menu">${Object.keys(GRADE_AR).map(g => `<button onclick="applyGrade('${id}','${g}')">${GRADE_AR[g]}</button>`).join('')}</div><button class="btn sec" onclick="closeSheet()">Cancel</button>`);
window.applyGrade = (id, g) => { S.hadees.find(x => x.id === id).grade = g; save(); closeSheet(); render(); toast('Grade set'); };

const empty = (i, t) => `<div class="empty"><div class="big">${i}</div>${t}</div>`;

/* ---------- navigation ---------- */
window.goBab = id => { babView = id; render(); scrollTo(0, 0); };
document.querySelectorAll('#nav button[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; babView = null; query = ''; $('#q').value = ''; render(); scrollTo(0, 0); });
$('#q').oninput = e => { query = e.target.value.trim(); render(); };
$('#btnEdit').onclick = () => { editMode = !editMode; toast(editMode ? 'Edit mode ON' : 'Edit mode off'); render(); };
// "+" adds to the section you are in; only Hadees offers 2 choices
$('#fab').onclick = () => {
  if (tab === 'quran') return addQuran();
  if (tab === 'khutba') return addKhutba();
  if (tab === 'khilaf') return addKhilaf();
  if (tab === 'masala') return addMasala();
  openSheet(`<h2>Add</h2><div class="menu">
    <button onclick="addHadith()"><span class="mi">☪</span>Add hadees</button>
    <button onclick="bulkForm()"><span class="mi">📚</span>Add many hadees at once (paste)</button></div>`);
};

/* ---------- hadees form (auto bab) ---------- */
let editing = null;
window.addHadith = () => hadithForm(null);
window.editHadith = id => hadithForm(S.hadees.find(x => x.id === id));
function hadithForm(h) {
  editing = h;
  const preset = h ? h.bab : (babView && babView !== '__red' ? babView : 'auto');
  openSheet(`<h2>${h ? 'Edit hadees' : 'Add hadees'}</h2>
    <label>Hadees text (Arabic)</label><textarea id="f_ar" class="arf" placeholder="Hadees text (Arabic)">${esc(h?.ar)}</textarea>
    <label>Meaning / translation</label><textarea id="f_ml">${esc(h?.ml)}</textarea>
    <label>Narrator (e.g. Abu Hurairah RA)</label><input type="text" id="f_narr" value="${esc(h?.narr)}">
    <div class="row2"><div><label>Source (Bukhari 1)</label><input type="text" id="f_src" value="${esc(h?.src)}"></div>
    <div><label>Grade</label><select id="f_grade"><option value="">— not checked —</option>${Object.keys(GRADE_AR).map(g => `<option value="${g}" ${h?.grade === g ? 'selected' : ''}>${GRADE_AR[g]}</option>`).join('')}</select></div></div>
    <label>Bab</label>
    <select id="f_bab"><option value="auto">✨ Auto-detect</option>${S.babs.map(b => `<option value="${b.id}" ${preset === b.id ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}<option value="new">＋ New bab…</option></select>
    <div id="f_sug" class="suggest"></div>
    <input type="text" id="f_newbab" placeholder="New bab name" style="display:none;margin-top:8px">
    <label>My note</label><textarea id="f_note" style="min-height:64px">${esc(h?.note)}</textarea>
    <button class="btn" onclick="saveHadith()">Save</button><button class="btn sec" onclick="closeSheet()">Cancel</button>`);
  ['f_ar', 'f_ml', 'f_narr', 'f_note', 'f_bab'].forEach(i => $('#' + i).addEventListener('input', updSug));
  updSug();
}
window.closeSheet = closeSheet;
function curText() { return ['f_ar', 'f_ml', 'f_narr', 'f_note'].map(i => $('#' + i).value).join(' '); }
function updSug() {
  const mode = $('#f_bab').value, box = $('#f_sug'), nb = $('#f_newbab');
  const sug = suggestBab(curText());
  if (mode === 'new') { box.style.display = 'none'; nb.style.display = 'block'; return; }
  box.style.display = 'block';
  if (mode !== 'auto') { box.className = 'suggest'; box.textContent = 'Bab: ' + babName(mode); nb.style.display = 'none'; return; }
  if (sug) { box.className = 'suggest'; box.textContent = '✨ Detected bab: ' + sug.name; nb.style.display = 'none'; }
  else { box.className = 'suggest warn'; box.textContent = curText().trim().length < 3 ? 'Type the hadees – the bab will be detected.' : 'No matching bab found – name a new bab below (or pick one above).'; nb.style.display = curText().trim().length < 3 ? 'none' : 'block'; }
}
window.saveHadith = () => {
  const ar = $('#f_ar').value.trim(), ml = $('#f_ml').value.trim();
  if (!ar && !ml) return toast('Enter the hadees text');
  let mode = $('#f_bab').value, babId, newName = $('#f_newbab').value.trim();
  if (mode === 'auto') { const s = suggestBab(curText()); if (s) babId = s.id; else mode = 'new'; }
  else if (mode !== 'new') babId = mode;
  if (mode === 'new') {
    if (!newName) { $('#f_newbab').style.display = 'block'; $('#f_newbab').focus(); return toast('Enter a name for the new bab'); }
    let b = S.babs.find(x => norm(x.name) === norm(newName));
    if (!b) { b = { id: uid(), name: newName, kw: tokens(newName) }; S.babs.push(b); toast('New bab created: ' + newName); }
    babId = b.id;
  }
  const rec = { ar, ml, narr: $('#f_narr').value.trim(), src: $('#f_src').value.trim(), grade: $('#f_grade').value, note: $('#f_note').value.trim(), bab: babId };
  if (editing) Object.assign(editing, rec); else S.hadees.push({ id: uid(), t: Date.now(), ...rec });
  save(); closeSheet(); tab = 'hadees'; babView = babId; query = ''; $('#q').value = ''; render();
  if (!$('#toast').classList.contains('show')) toast('Saved in: ' + babName(babId));
};
window.renameBab = id => {
  const b = S.babs.find(x => x.id === id);
  openSheet(`<h2>Rename bab</h2><input type="text" id="f_bn" value="${esc(b.name)}"><button class="btn" onclick="doRename('${id}')">Save</button><button class="btn sec" onclick="closeSheet()">Cancel</button>`);
};
window.doRename = id => { const v = $('#f_bn').value.trim(); if (!v) return; S.babs.find(x => x.id === id).name = v; save(); closeSheet(); render(); };
window.deleteBab = id => { S.babs = S.babs.filter(b => b.id !== id); save(); render(); toast('Bab deleted'); };

/* ---------- khutba form ---------- */
window.addKhutba = () => khutbaForm(null);
window.editKhutba = id => khutbaForm(S.khutba.find(x => x.id === id));
function khutbaForm(k) {
  editing = k;
  openSheet(`<h2>${k ? 'Edit khutba note' : 'Add khutba note'}</h2>
    <label>Title / Topic</label><input type="text" id="k_title" value="${esc(k?.title)}">
    <div class="row2"><div><label>Date</label><input type="date" id="k_date" value="${esc(k?.date || new Date().toISOString().slice(0, 10))}"></div>
    <div><label>Masjid / Place</label><input type="text" id="k_place" value="${esc(k?.place)}"></div></div>
    <label>Tags (comma separated)</label><input type="text" id="k_tags" value="${esc(k?.tags)}">
    <label>Notes</label><textarea id="k_body" style="min-height:220px">${esc(k?.body)}</textarea>
    <button class="btn" onclick="saveKhutba()">Save</button><button class="btn sec" onclick="closeSheet()">Cancel</button>`);
}
window.saveKhutba = () => {
  const title = $('#k_title').value.trim(), body = $('#k_body').value.trim();
  if (!title && !body) return toast('Add a title or notes');
  const rec = { title, body, date: $('#k_date').value, place: $('#k_place').value.trim(), tags: $('#k_tags').value.trim().replace(/،/g, ',') };
  if (editing) Object.assign(editing, rec); else S.khutba.push({ id: uid(), t: Date.now(), ...rec });
  save(); closeSheet(); tab = 'khutba'; query = ''; $('#q').value = ''; render(); toast('Saved');
};

/* ---------- khilaf form ---------- */
window.addKhilaf = () => khilafForm(null);
window.editKhilaf = id => khilafForm(S.khilaf.find(x => x.id === id));
function opRow(o = {}) {
  return `<div class="oprow"><button class="rm" onclick="this.parentNode.remove()">✕</button>
    <label>Who (madhhab / scholar)</label><input type="text" class="o_who" value="${esc(o.who)}">
    <label>Opinion</label><textarea class="o_view" style="min-height:60px">${esc(o.view)}</textarea>
    <label>Dalil / reason</label><textarea class="o_proof" style="min-height:60px">${esc(o.proof)}</textarea></div>`;
}
function khilafForm(k) {
  editing = k;
  openSheet(`<h2>${k ? 'Edit khilaf' : 'Add khilaf'}</h2>
    <label>Masala (issue)</label><input type="text" id="x_topic" value="${esc(k?.topic)}">
    <div id="ops">${(k?.ops?.length ? k.ops : [{}, {}]).map(opRow).join('')}</div>
    <button class="btn sec" onclick="document.getElementById('ops').insertAdjacentHTML('beforeend',opRowHtml())">＋ Add another opinion</button>
    <label>My conclusion / rajih (optional)</label><textarea id="x_conc" style="min-height:64px">${esc(k?.conc)}</textarea>
    <button class="btn" onclick="saveKhilaf()">Save</button><button class="btn sec" onclick="closeSheet()">Cancel</button>`);
}
window.opRowHtml = () => opRow();
window.saveKhilaf = () => {
  const topic = $('#x_topic').value.trim(); if (!topic) return toast('Enter the masala');
  const ops = [...document.querySelectorAll('.oprow')].map(r => ({ who: $('.o_who', r).value.trim(), view: $('.o_view', r).value.trim(), proof: $('.o_proof', r).value.trim() })).filter(o => o.who || o.view || o.proof);
  const rec = { topic, ops, conc: $('#x_conc').value.trim() };
  if (editing) Object.assign(editing, rec); else S.khilaf.push({ id: uid(), t: Date.now(), ...rec });
  save(); closeSheet(); tab = 'khilaf'; query = ''; $('#q').value = ''; render(); toast('Saved');
};

/* ---------- common item actions ---------- */
window.delItem = (type, id) => openSheet(`<h2>Delete this?</h2><p class="hint">This cannot be undone (export a backup first if unsure).</p>
  <button class="btn danger" onclick="doDel('${type}','${id}')">Delete</button><button class="btn sec" onclick="closeSheet()">Cancel</button>`);
window.doDel = (type, id) => { S[type] = S[type].filter(x => x.id !== id); save(); closeSheet(); render(); toast('Deleted'); };
window.copyItem = (type, id) => {
  const x = S[type].find(i => i.id === id); let t = '';
  if (type === 'hadees') t = [x.ar, x.ml, [x.narr, x.src, GRADE_AR[x.grade] || x.grade].filter(Boolean).join(' · ')].filter(Boolean).join('\n\n');
  if (type === 'khutba') t = `${x.title}\n${x.date || ''} ${x.place || ''}\n\n${x.body}`;
  if (type === 'quran') t = [x.ar, x.ml, [x.surah, x.ayah].filter(Boolean).join(' ')].filter(Boolean).join('\n\n');
  if (type === 'khilaf') t = `${x.topic}\n\n` + x.ops.map(o => `• ${o.who}: ${o.view}${o.proof ? '\n  Dalil: ' + o.proof : ''}`).join('\n') + (x.conc ? `\n\nConclusion: ${x.conc}` : '');
  (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('Copied'), () => toast('Copy not available'));
};

/* ---------- install button ---------- */
let deferredInstall = null;
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
function updInstall() { $('#btnInstall').hidden = isStandalone() || !(deferredInstall || isIOS); }
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; updInstall(); });
addEventListener('appinstalled', () => { deferredInstall = null; updInstall(); toast('App installed ✓'); });
window.installApp = async () => {
  if (deferredInstall) { deferredInstall.prompt(); try { await deferredInstall.userChoice; } catch { } deferredInstall = null; updInstall(); closeSheet(); return; }
  openSheet(`<div dir="ltr"><h2>Install app</h2>
    <p class="hint"><b>Android (Chrome):</b> top-right ⋮ menu → <b>Install app</b> / <b>Add to Home screen</b>.</p>
    <p class="hint"><b>iPhone (Safari):</b> Share button → <b>Add to Home Screen</b>.</p>
    <p class="hint">If you already see the app icon on your home screen, it is installed.</p>
    <button class="btn sec" onclick="closeSheet()">Close</button></div>`);
};
$('#btnInstall').onclick = installApp;
updInstall();

/* ---------- settings / backup ---------- */
$('#btnSettings').onclick = () => openSheet(`<div dir="ltr"><h2>Backup & settings</h2>
  <p class="hint">Your data lives only on this phone. Export a backup now and then (save it to Drive / WhatsApp to yourself).</p>
  <p class="hint">${S.hadees.length} hadees · ${S.khutba.length} khutba · ${S.khilaf.length} khilaf · ${S.quran.length} ayat · ${(S.masail||[]).length} masala</p>
  <button class="btn" onclick="exportData()">⬇ Download backup</button>
  <button class="btn sec" onclick="copyBackup()">📋 Copy backup text</button>
  <button class="btn sec" onclick="document.getElementById('importFile').click()">⬆ Import backup</button>
  <button class="btn sec" onclick="askPersist()">🔒 Protect data from auto-clean</button>
  ${isStandalone() ? '' : '<button class="btn sec" onclick="installApp()">📲 Install app</button>'}
  <button class="btn sec" onclick="closeSheet()">Close</button></div>`);
window.exportData = () => {
  const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = 'hadees-backup-' + new Date().toISOString().slice(0, 10) + '.json';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  toast('Backup exported');
};
window.copyBackup = () => (navigator.clipboard ? navigator.clipboard.writeText(JSON.stringify(S)) : Promise.reject()).then(() => toast('Backup copied – paste it in Notes/WhatsApp'), () => toast('Copy not available'));
$('#importFile').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (!Array.isArray(d.babs) || !Array.isArray(d.hadees)) throw 0;
    S = d; S.khutba ||= []; S.khilaf ||= []; S.quran ||= []; S.masail ||= []; save(); closeSheet(); render(); toast('Backup restored');
  } catch { toast('Invalid backup file'); }
  e.target.value = '';
};
window.askPersist = async () => {
  try { const ok = await navigator.storage.persist(); toast(ok ? 'Data protected' : 'Browser declined – keep backups'); } catch { toast('Not supported'); }
};

/* ---------- start ---------- */
load(); save(); render();
try { navigator.storage?.persist?.(); } catch { }
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
