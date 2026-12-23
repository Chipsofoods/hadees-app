/* Personal voice assistant for Hadees Notebook.
   - Voice in  : browser SpeechRecognition (Chrome/Android best)
   - Voice out : browser speechSynthesis
   - Brain     : Claude API using the user's OWN key (stored only on this phone).
   Without a key it still works in a simple "search & read aloud" mode. */
'use strict';
window.V_assistant = 8;
(function () {
  const CFG_KEY = 'hadeesNotebook.ai.v1';
  const cfg = Object.assign({ key: '', model: 'claude-sonnet-5-5', lang: 'ml-IN', speak: true, autoOpen: true, web: true, wake: false, wakeWords: 'assistant, അസിസ്റ്റന്റ്, ഹേ ഹദീസ്, يا مساعد' }, (() => { try { return JSON.parse(localStorage.getItem(CFG_KEY)) || {}; } catch { return {}; } })());
  const saveCfg = () => { try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch { } };
  const el = $('#ai');
  let history = [], busy = false, rec = null, listening = false, voiceWarned = false, ignoreUntil = 0;

  /* ---------- speech out ---------- */
  const synth = window.speechSynthesis;
  const voices = () => synth ? synth.getVoices() : [];
  function voiceFor(lang) {
    const p = lang.split('-')[0].toLowerCase();
    return voices().find(v => v.lang.toLowerCase().replace('_', '-') === lang.toLowerCase()) || voices().find(v => v.lang.toLowerCase().startsWith(p));
  }
  function say(text, lang) {
    if (!synth || !text) return;
    const clean = String(text).replace(/[*_#`>]/g, ' ').trim();
    if (!clean) return;
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = lang || cfg.lang;
    const v = voiceFor(u.lang);
    if (v) u.voice = v; else if (!voiceWarned && u.lang.startsWith('ml')) { voiceWarned = true; sys('Ee phone-il Malayalam voice illa. Phone Settings → Text-to-speech → Google → Malayalam install cheyyuka.'); }
    u.rate = 0.95;
    u.onend = u.onerror = () => { ignoreUntil = Date.now() + 1400; };
    synth.speak(u);
  }
  const stopSpeech = () => { try { synth && synth.cancel(); } catch { } };
  const hasArabic = s => /[\u0600-\u06FF]/.test(s);
  function speakMixed(text) {        // read Arabic parts with Arabic voice, the rest with chosen language
    String(text).split(/(?<=[.!?\n])\s+/).forEach(seg => say(seg, hasArabic(seg) ? 'ar-SA' : cfg.lang));
  }

  /* ---------- UI ---------- */
  function build() {
    el.innerHTML = `
      <div class="ai-head"><div><h2>✦ Assistant</h2><small id="ai_state">${cfg.key ? 'Premium AI on' : 'Basic mode – add AI key in ⚙'}</small></div>
        <div style="display:flex;gap:8px"><button class="icon-btn" id="ai_set">⚙</button><button class="icon-btn" id="ai_close">✕</button></div></div>
      <div class="ai-log" id="ai_log"></div>
      <div class="chips" id="ai_chips"></div>
      <div class="ai-bar">
        <div class="ai-in"><input id="ai_text" type="text" placeholder="Type or tap the mic…" autocomplete="off"><button class="ai-send" id="ai_send">➤</button></div>
        <button class="mic" id="ai_mic" aria-label="Speak">🎙</button>
        <div class="mic-hint" id="ai_hint">Tap and speak</div>
      </div>`;
    $('#ai_close').onclick = close; $('#ai_set').onclick = settings;
    $('#ai_send').onclick = () => { const v = $('#ai_text').value.trim(); if (v) { $('#ai_text').value = ''; ask(v); } };
    $('#ai_text').onkeydown = e => { if (e.key === 'Enter') $('#ai_send').click(); };
    $('#ai_mic').onclick = toggleMic;
    chips();
  }
  function chips() {
    const c = ['Ninte hadeesukal parayu', 'Innathe khutba note', 'Oru hadees add cheyyaam', 'Khilaf vayichu thaa'];
    $('#ai_chips').innerHTML = c.map(t => `<button>${t}</button>`).join('');
    $('#ai_chips').querySelectorAll('button').forEach((b, i) => b.onclick = () => ask(['എന്റെ ഹദീസുകൾ എത്രയുണ്ട്, ഓരോ ബാബിലും പറയൂ', 'എന്റെ അവസാന ഖുത്ബ നോട്ട് വായിച്ചു കേൾപ്പിക്കൂ', 'ഒരു ഹദീസ് ചേർക്കണം', 'എന്റെ ഖിലാഫ് നോട്ടുകൾ വായിച്ചു കേൾപ്പിക്കൂ'][i]));
  }
  const log = () => $('#ai_log');
  function bubble(cls, text) {
    if (!el.firstChild) build();
    const d = document.createElement('div'); d.className = 'msg ' + cls; d.textContent = text; log().appendChild(d); log().scrollTop = log().scrollHeight;
    if (cls !== 'me' && text !== '…' && !el.classList.contains('show')) showReply(text);
    return d;
  }
  let replyT = null;
  function showReply(text) {
    const r = $('#reply'); r.textContent = text; r.classList.add('show');
    r.onclick = () => { r.classList.remove('show'); open(); };
    clearTimeout(replyT); replyT = setTimeout(() => r.classList.remove('show'), Math.min(20000, 5000 + text.length * 60));
  }
  const sys = t => bubble('sys', t);

  function open(greet) {
    if (!el.firstChild) build();
    el.inert = false; el.classList.add('show');
    if (!log().children.length) {
      const g = greeting(); bubble('bot', g);
      if (cfg.speak) pendingGreeting(g);
    }
  }
  function close() { stopSpeech(); stopMic(); el.classList.remove('show'); el.inert = true; el.removeAttribute('aria-hidden'); if (document.activeElement && el.contains(document.activeElement)) document.activeElement.blur(); }
  function greeting() {
    const n = S.hadees.length, k = S.khutba.length, f = S.khilaf.length;
    const h = new Date().getHours(), tod = h < 12 ? 'സുപ്രഭാതം' : h < 17 ? 'ശുഭ ഉച്ച' : 'ശുഭ സായാഹ്നം';
    return `അസ്സലാമു അലൈക്കും! ${tod}. ഞാൻ നിങ്ങളുടെ പേഴ്സണൽ അസിസ്റ്റന്റ് ആണ്. ഇപ്പോൾ നിങ്ങളുടെ നോട്ട്ബുക്കിൽ ${n} ഹദീസും ${k} ഖുത്ബ നോട്ടും ${f} ഖിലാഫും ${S.quran.length} ആയത്തും ഉണ്ട്. ${S.hadees.filter(x => !x.grade).length ? `${S.hadees.filter(x => !x.grade).length} ഹദീസുകളുടെ ഗ്രേഡ് ഇനിയും ഉറപ്പാക്കിയിട്ടില്ല. ` : ''}ഇന്ന് എന്താണ് വേണ്ടത്? ഹദീസ് ചേർക്കണോ, തിരയണോ, വായിച്ചു കേൾക്കണോ?`;
  }
  // Browsers only allow speech after a touch, so a greeting at app start is spoken on the first tap.
  function pendingGreeting(text) {
    const go = () => { removeEventListener('pointerdown', go, true); say(text); };
    addEventListener('pointerdown', go, true);
  }

  /* ---------- mic ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  function toggleMic() { listening ? stopMic() : startMic(); }
  function startMic() {
    stopSpeech(); pauseWake(true);
    if (!SR) return sys('Ee browser-il voice input illa. Chrome (Android) upayogikkuka, allenkil type cheyyuka.');
    rec = new SR(); rec.lang = cfg.lang; rec.interimResults = true; rec.continuous = false;
    let finalT = '';
    rec.onstart = () => { listening = true; $('#ai_mic').classList.add('live'); $('#ai_hint').textContent = 'Listening… speak now'; };
    rec.onresult = e => {
      let it = '';
      for (let i = e.resultIndex; i < e.results.length; i++) { const r = e.results[i]; if (r.isFinal) finalT += r[0].transcript; else it += r[0].transcript; }
      $('#ai_text').value = finalT + it;
    };
    rec.onerror = e => { sys(e.error === 'not-allowed' ? 'Microphone permission kodukkuka.' : 'Voice error: ' + e.error); };
    rec.onend = () => { listening = false; pauseWake(false); $('#ai_mic').classList.remove('live'); $('#ai_hint').textContent = 'Tap and speak'; const t = (finalT || $('#ai_text').value).trim(); if (t) { $('#ai_text').value = ''; ask(t); } };
    try { rec.start(); } catch { }
  }
  function stopMic() { try { rec && rec.stop(); } catch { } }

  /* ---------- settings ---------- */
  function settings() {
    openSheet(`<div dir="ltr"><h2>Assistant settings</h2>
      <label>Claude API key (premium AI)</label>
      <input type="password" id="s_key" placeholder="sk-ant-…" value="${esc(cfg.key)}" autocomplete="off">
      <p class="hint">Kittaan: console.anthropic.com → API keys. Key ee phone-il mathram save aakum. Spend limit vechittulla key upayogikkuka.</p>
      <label>Voice language</label>
      <select id="s_lang"><option value="ml-IN" ${cfg.lang === 'ml-IN' ? 'selected' : ''}>Malayalam (ml-IN)</option><option value="en-IN" ${cfg.lang === 'en-IN' ? 'selected' : ''}>English (en-IN)</option><option value="ar-SA" ${cfg.lang === 'ar-SA' ? 'selected' : ''}>Arabic (ar-SA)</option></select>
      <div class="tglrow"><span>Assistant speaks replies</span><input type="checkbox" id="s_speak" ${cfg.speak ? 'checked' : ''}></div>
      <div class="tglrow"><span>Online lookup (Shamela, Dorar, Sunnah.com…)</span><input type="checkbox" id="s_web" ${cfg.web ? 'checked' : ''}></div>
      <div class="tglrow"><span>Always listening (wake word)</span><input type="checkbox" id="s_wake" ${cfg.wake ? 'checked' : ''}></div>
      <label>Wake words (comma separated)</label><input type="text" id="s_ww" value="${esc(cfg.wakeWords)}">
      <p class="hint">Say a wake word + your request, e.g. "assistant, namaskara hadees thaa". Works only while the app is open with the screen on (browser limit). Chrome shows a mic indicator.</p>
      <div class="tglrow"><span>Open assistant when app starts</span><input type="checkbox" id="s_auto" ${cfg.autoOpen ? 'checked' : ''}></div>
      <button class="btn" onclick="aiSaveSettings()">Save</button><button class="btn sec" onclick="closeSheet()">Cancel</button></div>`);
  }
  window.aiSaveSettings = () => {
    cfg.key = $('#s_key').value.trim(); cfg.lang = $('#s_lang').value; cfg.speak = $('#s_speak').checked; cfg.autoOpen = $('#s_auto').checked; cfg.web = $('#s_web').checked; cfg.wake = $('#s_wake').checked; cfg.wakeWords = $('#s_ww').value.trim() || cfg.wakeWords;
    saveCfg(); closeSheet(); cfg.wake ? startWake() : stopWake(); $('#ai_state').textContent = cfg.key ? 'Premium AI on' : 'Basic mode – add AI key in ⚙'; toast('Saved');
  };

  /* ---------- tools the AI can use on the notebook ---------- */
  const TOOLS = [
    { name: 'search_notes', description: 'Search the user\'s notebook. kind: hadees | khutba | khilaf | all. Returns matching items with ids.', input_schema: { type: 'object', properties: { query: { type: 'string' }, kind: { type: 'string', enum: ['hadees', 'khutba', 'khilaf', 'quran', 'all'] } }, required: ['query'] } },
    { name: 'list_recent', description: 'List the most recently added items of a kind.', input_schema: { type: 'object', properties: { kind: { type: 'string', enum: ['hadees', 'khutba', 'khilaf', 'quran'] }, count: { type: 'integer' } }, required: ['kind'] } },
    { name: 'list_babs', description: 'List all hadees babs (chapters) with how many hadees each holds.', input_schema: { type: 'object', properties: {} } },
    { name: 'get_item', description: 'Get the full content of one item by id.', input_schema: { type: 'object', properties: { kind: { type: 'string', enum: ['hadees', 'khutba', 'khilaf', 'quran'] }, id: { type: 'string' } }, required: ['kind', 'id'] } },
    { name: 'read_aloud', description: 'Make the phone read an item aloud (Arabic with an Arabic voice, meaning in the user\'s language). Use this when the user asks to hear/read something.', input_schema: { type: 'object', properties: { kind: { type: 'string', enum: ['hadees', 'khutba', 'khilaf', 'quran'] }, id: { type: 'string' }, part: { type: 'string', enum: ['arabic', 'meaning', 'both'] } }, required: ['kind', 'id'] } },
    { name: 'add_hadees', description: 'Save a hadees (dictated by the user, or found on a reliable site at their request). Never invent text. Leave grade empty unless the user said it or you found it on a site. Always pass bab_name: the best existing bab, or a new short bab name IN ARABIC (e.g. الصلاة) if none fits (it will be created).', input_schema: { type: 'object', properties: { ar: { type: 'string' }, ml: { type: 'string', description: 'meaning/translation as dictated' }, narr: { type: 'string' }, src: { type: 'string' }, grade: { type: 'string', enum: ['', 'Sahih', 'Hasan', 'Daif', 'Mawdu'] }, note: { type: 'string' }, bab_name: { type: 'string' } }, required: ['bab_name'] } },
    { name: 'add_khutba', description: 'Save a khutba note.', input_schema: { type: 'object', properties: { title: { type: 'string' }, body: { type: 'string' }, place: { type: 'string' }, date: { type: 'string', description: 'YYYY-MM-DD' }, tags: { type: 'string' } }, required: ['title', 'body'] } },
    { name: 'add_khilaf', description: 'Save a khilaf (difference of opinion) entry.', input_schema: { type: 'object', properties: { topic: { type: 'string' }, ops: { type: 'array', items: { type: 'object', properties: { who: { type: 'string' }, view: { type: 'string' }, proof: { type: 'string' } } } }, conc: { type: 'string' } }, required: ['topic', 'ops'] } },
    { name: 'add_quran', description: 'Save a Quran ayah/passage the user dictated or asked for, with topic/occasion tags (e.g. sabr, death, fasting, khutba). Arabic text must be exact; if unsure, look it up on quran.com with web search first.', input_schema: { type: 'object', properties: { surah: { type: 'string' }, ayah: { type: 'string' }, ar: { type: 'string' }, ml: { type: 'string' }, tags: { type: 'string' }, note: { type: 'string' } }, required: ['surah', 'ayah'] } },
    { name: 'set_grade', description: 'Record the verified ruling for a saved hadees. Only use values actually found on a reliable site. site = where you found it.', input_schema: { type: 'object', properties: { id: { type: 'string' }, grade: { type: 'string', enum: ['Sahih', 'Hasan', 'Daif', 'Mawdu'] }, narr: { type: 'string', description: 'narrator (sahabi)' }, src: { type: 'string', description: 'book and number' }, site: { type: 'string' }, note: { type: 'string' } }, required: ['id', 'grade', 'site'] } },
    { name: 'verify_unchecked', description: 'Start checking the grade (saheeh/daif), narrator and source of all saved hadees that have no grade, using online lookup. Runs in background.', input_schema: { type: 'object', properties: {} } },
    { name: 'open_screen', description: 'Show a screen in the app: hadees (optionally a bab_id), khutba, khilaf or quran.', input_schema: { type: 'object', properties: { tab: { type: 'string', enum: ['hadees', 'khutba', 'khilaf', 'quran', 'masala'] }, bab_id: { type: 'string' } }, required: ['tab'] } },
  ];
  const brief = (kind, x) => kind === 'hadees' ? { id: x.id, bab: babName(x.bab), ar: (x.ar || '').slice(0, 90), meaning: (x.ml || '').slice(0, 140), src: x.src, narr: x.narr, grade: x.grade || 'NOT CHECKED' }
    : kind === 'khutba' ? { id: x.id, title: x.title, date: x.date, preview: (x.body || '').slice(0, 140) }
      : kind === 'quran' ? { id: x.id, ref: [x.surah, x.ayah].filter(Boolean).join(' '), ar: (x.ar || '').slice(0, 90), meaning: (x.ml || '').slice(0, 140), tags: x.tags }
        : { id: x.id, topic: x.topic, opinions: x.ops.length };
  const hay = (kind, x) => kind === 'hadees' ? [x.ar, x.ml, x.narr, x.src, x.note, babName(x.bab)] : kind === 'khutba' ? [x.title, x.body, x.place, x.tags] : kind === 'quran' ? [x.surah, x.ayah, x.ar, x.ml, x.tags, x.note] : [x.topic, x.conc, ...x.ops.map(o => [o.who, o.view, o.proof].join(' '))];

  function runTool(name, a) {
    try {
      if (name === 'search_notes') {
        const kinds = !a.kind || a.kind === 'all' ? ['hadees', 'khutba', 'khilaf', 'quran'] : [a.kind], out = [];
        const words = norm(a.query).split(/\s+/).filter(w => w.length > 2);
        kinds.forEach(k => S[k].forEach(x => {
          const t = norm(hay(k, x).join(' ')); const sc = words.filter(w => t.includes(w)).length;
          if (sc) out.push({ sc, kind: k, ...brief(k, x) });
        }));
        out.sort((p, q) => q.sc - p.sc); return { results: out.slice(0, 8).map(({ sc, ...r }) => r), total: out.length };
      }
      if (name === 'list_recent') { const l = [...S[a.kind]].sort((p, q) => q.t - p.t).slice(0, a.count || 5); return { items: l.map(x => brief(a.kind, x)) }; }
      if (name === 'list_babs') { const c = {}; S.hadees.forEach(x => c[x.bab] = (c[x.bab] || 0) + 1); return { babs: S.babs.map(b => ({ id: b.id, name: b.name, count: c[b.id] || 0 })) }; }
      if (name === 'get_item') { const x = S[a.kind].find(i => i.id === a.id); return x ? (a.kind === 'hadees' ? { ...x, bab: babName(x.bab) } : x) : { error: 'not found' }; }
      if (name === 'read_aloud') {
        const x = S[a.kind].find(i => i.id === a.id); if (!x) return { error: 'not found' };
        stopSpeech();
        if (a.kind === 'hadees') {
          if (a.part !== 'meaning' && x.ar) say(x.ar, 'ar-SA');
          if (a.part !== 'arabic') { if (x.ml) say(x.ml); if (x.narr || x.src) say([x.narr, x.src].filter(Boolean).join('. ')); }
        } else if (a.kind === 'quran') { if (a.part !== 'meaning' && x.ar) say(x.ar, 'ar-SA'); if (a.part !== 'arabic' && x.ml) say(x.ml); }
        else if (a.kind === 'khutba') speakMixed(`${x.title}. ${x.body}`);
        else speakMixed(`${x.topic}. ` + x.ops.map(o => `${o.who}: ${o.view}. ${o.proof || ''}`).join(' ') + (x.conc ? ` നിഗമനം: ${x.conc}` : ''));
        return { ok: true, note: 'Reading aloud now; keep your text reply very short.' };
      }
      if (name === 'add_hadees') {
        const text = [a.ar, a.ml, a.narr, a.note].join(' ');
        const want = norm(a.bab_name || '').trim();
        let b = want && (S.babs.find(x => norm(x.name) === want) || S.babs.find(x => { const n = norm(x.name); return want.length >= 4 && (n.includes(want) || want.includes(n.split(' ')[0]) && n.split(' ')[0].length >= 4); }));
        if (!b && want) { b = { id: uid(), name: a.bab_name.trim(), kw: tokens(a.bab_name) }; S.babs.push(b); }
        if (!b) b = suggestBab(text);
        if (!b) return { error: 'bab_name required' };
        if (!a.ar && !a.ml) return { error: 'no hadees text' };
        S.hadees.push({ id: uid(), t: Date.now(), ar: a.ar || '', ml: a.ml || '', narr: a.narr || '', src: a.src || '', grade: a.grade || '', note: a.note || '', bab: b.id });
        save(); render(); return { saved: true, bab: b.name };
      }
      if (name === 'add_khutba') { S.khutba.push({ id: uid(), t: Date.now(), title: a.title, body: a.body, place: a.place || '', tags: a.tags || '', date: a.date || new Date().toISOString().slice(0, 10) }); save(); render(); return { saved: true }; }
      if (name === 'add_khilaf') { S.khilaf.push({ id: uid(), t: Date.now(), topic: a.topic, ops: a.ops || [], conc: a.conc || '' }); save(); render(); return { saved: true }; }
      if (name === 'add_quran') { S.quran.push({ id: uid(), t: Date.now(), surah: a.surah || '', ayah: a.ayah || '', ar: a.ar || '', ml: a.ml || '', tags: a.tags || '', note: a.note || '' }); save(); render(); return { saved: true }; }
      if (name === 'set_grade') {
        const x = S.hadees.find(i => i.id === a.id); if (!x) return { error: 'not found' };
        x.grade = a.grade; x.gsrc = a.site || ''; if (a.narr && !x.narr) x.narr = a.narr; if (a.src && !x.src) x.src = a.src; if (a.note) x.note = [x.note, a.note].filter(Boolean).join('\n');
        save(); render(); return { saved: true };
      }
      if (name === 'verify_unchecked') { if (!cfg.key) return { error: 'no api key' }; startVerify(); return { started: true, count: S.hadees.filter(x => !x.grade).length }; }
      if (name === 'open_screen') { tab = a.tab; babView = a.bab_id || null; query = ''; $('#q').value = ''; render(); return { ok: true }; }
    } catch (e) { return { error: String(e.message || e) }; }
    return { error: 'unknown tool' };
  }

  /* ---------- brain ---------- */
  const systemPrompt = () => `You are the user's personal voice assistant inside their private Hadees Notebook app (phone). Today is ${new Date().toDateString()}.
The notebook has four sections: Hadees (organised into babs/chapters, auto-classified; each has a grade), Quran ayat (tagged by topic/occasion, for use in talks and situations), Khutba notes, and Khilaf (differences of opinion). Current babs: ${S.babs.map(b => b.name).join('; ')}. Bab names are in Arabic; when you create a new bab, name it in Arabic.
Counts: ${S.hadees.length} hadees, ${S.khutba.length} khutba, ${S.khilaf.length} khilaf.
Style: you are warm, respectful and brief, like a trusted companion. Your replies are spoken aloud, so use short plain sentences, no markdown, no lists with symbols.
Language: reply in the language the user used. For Malayalam always write in Malayalam script (never Manglish) so the voice can read it; if the user writes Manglish, answer in Malayalam script. Arabic text stays in Arabic script.
Your job: understand what the user needs and do it with the tools — find and read their notes, read aloud when asked (use read_aloud), and save new hadees/khutba/khilaf they dictate. When saving a hadees use only the words they gave; never invent or "complete" a hadees, never invent a source or grade. If details such as source are missing, save anyway and mention what is missing in one short line. Always confirm in one sentence what you saved and which bab it went into.
If the user asks for a hadees or ayah that is not in their notebook, use web_search (restricted to Shamela / Maktaba Shamila shamela.ws, dorar.net, sunnah.com, islamweb.net, quran.com) to find it, and tell the user which site it came from and what grade that site gives; never state a grade from memory. Then offer to save it (use add_hadees with grade/narrator/source only as found). If you cannot find a grade, save with grade empty so the app marks it red. If web lookup is unavailable, share what you know but say clearly it must be verified.
When asked to check or verify hadees in the notebook, call verify_unchecked (background job) or look up a specific one and call set_grade. Quran text must be exact – look it up rather than recite from memory when unsure. For fiqh/khilaf questions present the views fairly and do not issue fatwas; suggest asking a qualified scholar for rulings that apply to them.
If a request is unclear, ask one short question.`;

  const WEB = { type: 'web_search_20250305', name: 'web_search', max_uses: 5, allowed_domains: ['shamela.ws', 'dorar.net', 'sunnah.com', 'islamweb.net', 'quran.com', 'islamqa.info'] };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  async function api(body) {
    for (let n = 0; ; n++) {
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': cfg.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
        body: JSON.stringify({ model: cfg.model, ...body })
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok) return d;
      if ((r.status === 429 || r.status === 529 || r.status >= 500) && n < 4) { await sleep(8000 * (n + 1)); continue; }
      throw new Error(d?.error?.message || ('HTTP ' + r.status));
    }
  }
  const claude = () => api({ max_tokens: 1500, system: systemPrompt(), tools: cfg.web ? TOOLS.concat([WEB]) : TOOLS, messages: history });
  function trimHistory() {
    if (history.length <= 40) return;
    history = history.slice(-30);
    while (history.length && !(history[0].role === 'user' && typeof history[0].content === 'string')) history.shift();
  }

  async function ask(text) {
    if (busy) return; busy = true; stopSpeech();
    bubble('me', text);
    const wait = bubble('bot', '…');
    try {
      if (!cfg.key) { wait.remove(); localMode(text); }
      else {
        history.push({ role: 'user', content: text });
        let reply = '', tries = 0;
        while (tries++ < 6) {
          const d = await claude();
          history.push({ role: 'assistant', content: d.content });
          reply += d.content.filter(b => b.type === 'text').map(b => b.text).join('\n') + '\n';
          if (d.stop_reason === 'pause_turn') continue;
          if (d.stop_reason !== 'tool_use') break;
          const results = d.content.filter(b => b.type === 'tool_use').map(b => ({ type: 'tool_result', tool_use_id: b.id, content: JSON.stringify(runTool(b.name, b.input || {})) }));
          history.push({ role: 'user', content: results });
        }
        wait.remove(); reply = reply.trim();
        if (reply) { bubble('bot', reply); if (cfg.speak) speakMixed(reply); }
        trimHistory();
      }
    } catch (e) {
      wait.remove(); sys('AI error: ' + e.message);
      if (/api[_ ]key|authentication|x-api-key/i.test(e.message)) sys('API key check cheyyuka (⚙).');
    }
    busy = false;
  }

  /* basic mode: no key → search the notebook and read the best match */
  function localMode(text) {
    const words = norm(text).split(/\s+/).filter(w => w.length > 2);
    let best = null;
    ['hadees', 'khutba', 'khilaf'].forEach(k => S[k].forEach(x => { const t = norm(hay(k, x).join(' ')); const sc = words.filter(w => t.includes(w)).length; if (sc && (!best || sc > best.sc)) best = { sc, k, x }; }));
    if (!best) { const m = 'ഇതിനോട് ചേർന്ന ഒന്നും നോട്ട്ബുക്കിൽ കണ്ടില്ല. ഹദീസ് ചേർക്കാനും പൂർണ്ണമായി സംസാരിക്കാനും ⚙ ൽ AI key ചേർക്കൂ.'; bubble('bot', m); cfg.speak && say(m); return; }
    const { k, x } = best;
    const head = k === 'hadees' ? babName(x.bab) : k === 'khutba' ? x.title : x.topic;
    bubble('bot', `${head}\n\n` + (k === 'hadees' ? `${x.ar}\n\n${x.ml}` : k === 'khutba' ? x.body : x.ops.map(o => `${o.who}: ${o.view}`).join('\n')));
    if (cfg.speak) runTool('read_aloud', { kind: k, id: x.id, part: 'both' });
  }

  /* ---------- progress bar ---------- */
  const prog = document.createElement('div'); prog.id = 'prog'; document.body.appendChild(prog);
  let stopFlag = false, running = false;
  function showProg(text, pct, btn) {
    prog.innerHTML = `<div class="pr"><span>${esc(text)}</span>${btn ? `<button id="pbtn">${btn[0]}</button>` : ''}</div>${pct != null ? `<div class="bar"><i style="width:${pct}%"></i></div>` : ''}`;
    prog.classList.add('show'); if (btn) $('#pbtn').onclick = btn[1];
  }
  const hideProg = () => prog.classList.remove('show');
  let wake = null;
  async function keepAwake(on) { try { if (on) wake = await navigator.wakeLock.request('screen'); else { wake && wake.release(); wake = null; } } catch { } }

  /* ---------- bulk add ---------- */
  const QKEY = 'hadeesNotebook.queue.v1';
  const getQ = () => { try { return JSON.parse(localStorage.getItem(QKEY)); } catch { return null; } };
  const setQ = q => { try { q ? localStorage.setItem(QKEY, JSON.stringify(q)) : localStorage.removeItem(QKEY); } catch { } };

  function splitPieces(raw) {
    raw = raw.replace(/\r/g, '').trim();
    let p = raw.split(/\n\s*\n+/).map(x => x.trim()).filter(Boolean);
    if (p.length < 2) { const q = raw.split(/\n(?=\s*(?:\d+\s*[).\-–]|[•*]|-\s))/).map(x => x.trim()).filter(Boolean); if (q.length > 1) p = q; }
    return p;
  }
  function makeBatches(pieces) {
    const out = []; let cur = [], len = 0;
    for (const p of pieces) { if (cur.length && (cur.length >= 6 || len + p.length > 4000)) { out.push(cur.join('\n\n')); cur = []; len = 0; } cur.push(p); len += p.length; }
    if (cur.length) out.push(cur.join('\n\n'));
    return out;
  }
  window.bulkForm = () => openSheet(`<h2>Add many hadees</h2>
    <p class="hint">Paste all your hadees at once (Arabic / Malayalam / English). A blank line between hadees works best – the bab is chosen automatically.</p>
    <textarea id="b_raw" style="min-height:240px" placeholder="Paste here…"></textarea>
    <div class="tglrow"><span>Check grade + narrator online after adding</span><input type="checkbox" id="b_ver" ${cfg.key && cfg.web ? 'checked' : 'disabled'}></div>
    <p class="hint">${cfg.key ? 'AI key is on: it will tidy the text and pick bab and narrator. A big batch takes time – keep the app open; you can stop and resume later.' : 'No AI key: the text is simply split up. All grades stay red until checked.'}</p>
    <button class="btn" onclick="bulkStart()">Start</button><button class="btn sec" onclick="closeSheet()">Cancel</button>`);
  window.bulkStart = () => {
    const raw = $('#b_raw').value; if (raw.trim().length < 5) return toast('Paste the hadees text');
    const pieces = splitPieces(raw), verify = !!($('#b_ver') && $('#b_ver').checked);
    closeSheet();
    if (!cfg.key) { localBulk(pieces); return; }
    setQ({ batches: makeBatches(pieces), i: 0, verify, added: 0 }); runBulk();
  };
  function addRecord(r) {
    const key = norm(r.ar || r.ml).replace(/\s+/g, ' ').slice(0, 70);
    if (key && S.hadees.some(x => norm(x.ar || x.ml).replace(/\s+/g, ' ').slice(0, 70) === key)) return false;
    const want = norm(r.bab_name || '').trim();
    let b = want && (S.babs.find(x => norm(x.name) === want) || S.babs.find(x => { const n = norm(x.name).split(' ')[0]; return n.length >= 4 && (want.includes(n) || norm(x.name).includes(want)); }));
    if (!b && want) { b = { id: uid(), name: r.bab_name.trim(), kw: tokens(r.bab_name) }; S.babs.push(b); }
    if (!b) b = suggestBab([r.ar, r.ml].join(' '));
    if (!b) { b = S.babs.find(x => x.name === UNSORTED); if (!b) { b = { id: uid(), name: UNSORTED, kw: [] }; S.babs.push(b); } }
    S.hadees.push({ id: uid(), t: Date.now() + S.hadees.length, ar: r.ar || '', ml: r.ml || '', narr: r.narr || '', src: r.src || '', grade: r.grade || '', note: r.note || '', bab: b.id });
    return true;
  }
  function localBulk(pieces) {
    let n = 0;
    pieces.forEach(p => { const lines = p.split('\n'); const ar = lines.filter(hasArabic).join('\n'), ml = lines.filter(l => !hasArabic(l)).join('\n'); if (addRecord({ ar, ml })) n++; });
    save(); tab = 'hadees'; babView = null; render(); toast(n + ' hadees added – grades are red until checked');
  }
  const SUBMIT = { name: 'submit_hadees', description: 'Submit the individual hadees found in the pasted text.', input_schema: { type: 'object', properties: { items: { type: 'array', items: { type: 'object', properties: { ar: { type: 'string' }, ml: { type: 'string' }, narr: { type: 'string' }, src: { type: 'string' }, grade: { type: 'string', enum: ['', 'Sahih', 'Hasan', 'Daif', 'Mawdu'] }, bab_name: { type: 'string' } }, required: ['bab_name'] } } }, required: ['items'] } };
  async function runBulk() {
    if (running) return; running = true; stopFlag = false; keepAwake(true);
    let q = getQ();
    try {
      while (q && q.i < q.batches.length && !stopFlag) {
        showProg(`Adding hadees… ${q.i}/${q.batches.length} batches · ${q.added} added`, Math.round(q.i / q.batches.length * 100), ['Stop', () => { stopFlag = true; }]);
        const d = await api({ max_tokens: 6000, system: `You organise hadees text that the user pasted into their personal notebook. Split it into individual hadees. Keep Arabic and translations EXACTLY as pasted – do not correct, complete, translate or invent anything. Put Arabic in "ar" and any Malayalam/English in "ml". Fill narr/src only if the text states them. Fill grade ONLY if the text explicitly states it. bab_name: choose the best of these existing babs, or give a short new bab name IN ARABIC: ${S.babs.map(b => b.name).join('; ')}.`, tools: [SUBMIT], tool_choice: { type: 'tool', name: 'submit_hadees' }, messages: [{ role: 'user', content: q.batches[q.i] }] });
        const tu = d.content.find(b => b.type === 'tool_use');
        (tu?.input?.items || []).forEach(r => { if (addRecord(r)) q.added++; });
        q.i++; save(); setQ(q); render();
      }
      if (stopFlag) { showProg(`Paused at ${q.i}/${q.batches.length}`, Math.round(q.i / q.batches.length * 100), ['Resume', () => runBulk()]); running = false; keepAwake(false); return; }
      const verify = q && q.verify, added = q ? q.added : 0; setQ(null);
      toast(added + ' hadees added'); hideProg(); running = false; keepAwake(false);
      if (verify) startVerify();
    } catch (e) {
      running = false; keepAwake(false);
      showProg('Stopped: ' + e.message, null, ['Retry', () => runBulk()]);
    }
  }

  /* ---------- verify grades online ---------- */
  async function startVerify() {
    if (!cfg.key) { toast('AI key venam (assistant ⚙)'); return; }
    if (!cfg.web) { toast('Settings-il online lookup on aakkuka'); return; }
    if (running) { toast('Oru job nadakkunnu'); return; }
    const todo = S.hadees.filter(x => !x.grade);
    if (!todo.length) { toast('All hadees already have a grade'); return; }
    running = true; stopFlag = false; keepAwake(true);
    let done = 0, fixed = 0;
    try {
      for (let i = 0; i < todo.length && !stopFlag; i += 3) {
        const group = todo.slice(i, i + 3);
        showProg(`Checking grades… ${done}/${todo.length} · ${fixed} verified`, Math.round(done / todo.length * 100), ['Stop', () => { stopFlag = true; }]);
        const msgs = [{ role: 'user', content: 'Verify these hadees:\n' + JSON.stringify(group.map(x => ({ id: x.id, arabic: (x.ar || '').slice(0, 600), meaning: (x.ml || '').slice(0, 400), narrator: x.narr, source: x.src }))) }];
        for (let it = 0; it < 8; it++) {
          const d = await api({ max_tokens: 2000, system: 'You verify hadees for a personal notebook. For each hadees, use web_search (Dorar.net hadith ruling is best; also Shamela, Sunnah.com, IslamWeb) to identify it and find its grade. Then call set_grade with the grade (Sahih/Hasan/Daif/Mawdu, mapped from the site ruling), the narrator (sahabi) and book+number if found, and the site name. Use ONLY what you actually found. If you cannot confidently identify a hadees or find a ruling, do not call set_grade for it – it will stay marked red for the user. Do not guess.', tools: [WEB, TOOLS.find(t => t.name === 'set_grade')], messages: msgs });
          msgs.push({ role: 'assistant', content: d.content });
          if (d.stop_reason === 'pause_turn') continue;
          if (d.stop_reason !== 'tool_use') break;
          const res = d.content.filter(b => b.type === 'tool_use').map(b => { const r = runTool(b.name, b.input || {}); if (r.saved) fixed++; return { type: 'tool_result', tool_use_id: b.id, content: JSON.stringify(r) }; });
          msgs.push({ role: 'user', content: res });
        }
        done += group.length;
      }
      hideProg(); toast(stopFlag ? 'Paused' : `Done: ${fixed} verified, ${S.hadees.filter(x => !x.grade).length} still red`);
      render();
    } catch (e) { showProg('Verify stopped: ' + e.message, null, ['Close', hideProg]); }
    running = false; keepAwake(false);
  }
  window.startVerify = startVerify;
  if (getQ() && cfg.key) showProg('Unfinished bulk add found', null, ['Resume', () => runBulk()]);

  /* ---------- always-listening (wake word) ---------- */
  let wrec = null, wakeOn = false, wakePaused = false, armedUntil = 0, wakeTimer = null, micIssue = false;
  const pill = () => $('#listen');
  function setPill(text, armed) { const p = pill(); if (!p) return; p.hidden = !wakeOn; p.textContent = text; p.classList.toggle('armed', !!armed); }
  const wakeList = () => cfg.wakeWords.split(',').map(w => norm(w.trim())).filter(Boolean);
  function startWake() {
    if (!SR) { micIssue = true; syncBtn(); return sys('Voice input is not supported in this browser – use Chrome (Android), or just type.'); }
    wakeOn = true; micIssue = false; syncBtn(); wakePaused = false; setPill('🎧 Assistant listening – say “' + (cfg.wakeWords.split(',')[0] || 'assistant').trim() + '”', false);
    beginWakeRec();
  }
  function stopWake() { wakeOn = false; syncBtn(); try { wrec && (wrec.onend = null, wrec.abort()); } catch { } wrec = null; const p = pill(); if (p) p.hidden = true; }
  function pauseWake(p) { wakePaused = p; if (p) { try { wrec && (wrec.onend = null, wrec.abort()); } catch { } wrec = null; } else if (wakeOn) setTimeout(beginWakeRec, 400); }
  function beginWakeRec() {
    if (!wakeOn || wakePaused || wrec || document.hidden) return;
    try {
      wrec = new SR(); wrec.lang = cfg.lang; wrec.continuous = true; wrec.interimResults = false;
      wrec.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) onHeard(e.results[i][0].transcript); };
      wrec.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { wakeOn = false; micIssue = true; syncBtn(); setPill('🎧 Mic blocked – allow microphone in browser site settings', true); pill().hidden = false; } };
      wrec.onend = () => { wrec = null; if (wakeOn && !wakePaused) { clearTimeout(wakeTimer); wakeTimer = setTimeout(beginWakeRec, 350); } };
      wrec.start();
    } catch { wrec = null; }
  }
  function onHeard(text) {
    if (busy || (synth && synth.speaking) || Date.now() < ignoreUntil) return;
    const t = norm(text);
    if (armedUntil > Date.now()) { armedUntil = 0; setPill('🎧 Assistant listening', false); ask(text.trim()); return; }
    const w = wakeList().find(x => t.includes(x)); if (!w) return;
    const rest = t.slice(t.indexOf(w) + w.length).replace(/^[\s,.:!؟?-]+/, '');
    if (rest.length > 2) ask(rest);
    else { armedUntil = Date.now() + 9000; setPill('🎙 Parayu… (listening)', true); say(cfg.lang.startsWith('ml') ? 'പറയൂ' : 'Yes?'); }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && wakeOn) beginWakeRec(); else if (document.hidden) { try { wrec && (wrec.onend = null, wrec.abort()); } catch { } wrec = null; } });
  addEventListener('pointerdown', () => { if (cfg.wake && !wakeOn && SR) startWake(); }, { once: true });

  /* ---------- wiring ---------- */
  const syncBtn = () => { const b = $('#btnAI'); if (b) { b.classList.toggle('live', !!cfg.wake); b.classList.toggle('warn', !!cfg.wake && micIssue); } };
  // robot = wake-word assistant ON/OFF only (green = listening for the wake word)
  if ($('#btnAI')) $('#btnAI').onclick = () => {
    if (cfg.wake) { cfg.wake = false; saveCfg(); stopWake(); micIssue = false; syncBtn(); toast('Assistant OFF'); return; }
    cfg.wake = true; saveCfg(); startWake(); syncBtn();
    toast('Assistant ON 🟢 – say “' + (cfg.wakeWords.split(',')[0] || 'assistant').trim() + '” + your request');
  };
  // ✦ = the separate AI chat (type or tap-and-speak)
  if ($('#btnChat')) $('#btnChat').onclick = () => open();
  syncBtn();
  if (pill()) pill().onclick = () => open();
  build();
  if (cfg.wake) startWake();
  if (cfg.autoOpen) setTimeout(open, 350);
})();
