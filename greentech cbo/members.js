/* ════════════════════════════════════════════════════════════════════════
   GREENTECH MAZINGIRA CBO: MEMBERS' FIELD NOTEBOOK (members.js)

   SECTIONS
     1. Settings          <- the PASSWORD is here, change it any time
     2. Small helpers
     3. Textures          wooden desk, door, leaf shadows (drawn with code)
     4. The password door
     5. Form data         built-in questions, or the admin's edited copy from Firebase
     6. Field builders    one function per question type
     7. The notebook      pages, page turns, checks, review page
     8. Seedling tray
     9. Saving            Firebase + offline queue
    10. Start

   To change the questions or dropdown lists, use the admin page (or form-default.js).
   ════════════════════════════════════════════════════════════════════════ */

/* ── 1. SETTINGS ── */
const MEMBER_PASSWORD = 'CBOMEMBER';       /* <<< CHANGE THE PASSWORD HERE. Anyone who reads this file can see it. */
const SESSION_KEY = 'gt_member_ok';        /* remembers the login until the tab is closed */
const WHATSAPP = 'https://wa.me/254705455312';
const KEY_DRAFT = 'gt_draft_v1', KEY_QUEUE = 'gt_queue_v1', KEY_PROFILE = 'gt_profile_v1', KEY_FORM = 'gt_form_cache_v1';
const PROFILE_IDS = ['name', 'phone', 'home', 'role'];   /* answers saved by "remember me on this phone" */

/* ── 2. SMALL HELPERS ── */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked: the page still works */ } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }
};
function el(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const k in (attrs || {})) { if (k === 'class') e.className = attrs[k]; else if (k === 'html') e.innerHTML = attrs[k]; else if (attrs[k] !== false && attrs[k] != null) e.setAttribute(k, attrs[k] === true ? '' : attrs[k]); }
  kids.flat().forEach(c => c != null && e.append(c.nodeType ? c : document.createTextNode(c)));
  return e;
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const todayISO = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/* ── 3. TEXTURES (all drawn by code, no image files) ── */
function woodCanvas(w, h, planks, base) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), ph = h / planks;
  for (let p = 0; p < planks; p++) {
    const y0 = p * ph, v = (rnd() - .5) * 26;
    g.fillStyle = `rgb(${base[0] + v},${base[1] + v * .7},${base[2] + v * .5})`; g.fillRect(0, y0, w, ph);
    for (let i = 0; i < 70; i++) {                       /* grain lines: whole waves so the tile repeats */
      const y = y0 + rnd() * ph, amp = 1 + rnd() * 4, k = 1 + Math.floor(rnd() * 3), ph0 = rnd() * 6;
      g.beginPath(); for (let x = 0; x <= w; x += 12) { const yy = y + Math.sin(x / w * Math.PI * 2 * k + ph0) * amp; x ? g.lineTo(x, yy) : g.moveTo(x, yy); }
      g.strokeStyle = rnd() > .45 ? `rgba(20,8,0,${.05 + rnd() * .12})` : `rgba(255,220,170,${.03 + rnd() * .06})`; g.lineWidth = .5 + rnd() * 1.6; g.stroke();
    }
    if (rnd() > .35) {                                    /* a knot */
      const kx = w * (.15 + rnd() * .7), ky = y0 + ph * (.3 + rnd() * .4);
      for (let r = 20; r > 2; r -= 3) { g.beginPath(); g.ellipse(kx, ky, r * 2.2, r * .8, 0, 0, 7); g.strokeStyle = `rgba(25,10,0,${.12 + (20 - r) * .01})`; g.lineWidth = 1.2; g.stroke(); }
    }
    g.fillStyle = 'rgba(10,4,0,.65)'; g.fillRect(0, y0, w, 2.5);   /* gap between planks */
    g.fillStyle = 'rgba(255,225,180,.12)'; g.fillRect(0, y0 + 2.5, w, 1.5);
  }
  for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * .08})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1); }
  return c;
}
function leafShadow() {
  const c = document.createElement('canvas'); c.width = 900; c.height = 700; const g = c.getContext('2d');
  g.fillStyle = 'rgba(8,16,4,.5)'; g.strokeStyle = 'rgba(8,16,4,.5)';
  for (let b = 0; b < 5; b++) {                           /* five leafy twigs coming in from the window side */
    let x = 520 + rnd() * 420, y = -20 + rnd() * 700, a = Math.PI * (.85 + rnd() * .3);
    g.lineWidth = 3; g.beginPath(); g.moveTo(x, y);
    for (let s = 0; s < 8; s++) {
      const nx = x + Math.cos(a) * 50, ny = y + Math.sin(a) * 50; g.lineTo(nx, ny);
      for (const side of [-1, 1]) {
        g.save(); g.translate(nx, ny); g.rotate(a + side * (.7 + rnd() * .5)); const L = 40 + rnd() * 34;
        g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(L * .3, -L * .35, L * .75, -L * .3, L, 0); g.bezierCurveTo(L * .75, L * .3, L * .3, L * .35, 0, 0); g.fill(); g.restore();
      }
      x = nx; y = ny; a += (rnd() - .5) * .4;
    }
    g.stroke();
  }
  return c;
}
function paintScene() {
  seed = 11; const desk = woodCanvas(700, 700, 5, [104, 68, 40]);
  $('#desk').style.backgroundImage = `url(${desk.toDataURL('image/jpeg', .8)})`;
  $('#shade').style.backgroundImage = `url(${leafShadow().toDataURL()})`;
  seed = 5; const dw = woodCanvas(900, 440, 6, [92, 60, 36]); const door = $('#doorwood');
  const rect = { w: 520, h: 640 }; door.width = rect.w; door.height = rect.h; const g = door.getContext('2d');
  g.save(); g.translate(0, rect.h); g.rotate(-Math.PI / 2); g.drawImage(dw, 0, 0, rect.h, rect.w); g.restore();   /* planks stand upright */
  g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, rect.w, rect.h);
}

/* ── 4. THE PASSWORD DOOR ── */
function setupGate(onOpen) {
  const gate = $('#gate'), form = $('#gate-form'), msg = $('#gate-msg'), lock = $('#lock');
  function open(instant) {
    document.body.classList.remove('locked'); lock.classList.add('unlocked');
    if (instant) { gate.style.transition = 'none'; gate.classList.add('open'); gate.hidden = true; onOpen(); return; }
    setTimeout(() => gate.classList.add('open'), 450); setTimeout(() => { gate.hidden = true; }, 1500); onOpen();
  }
  try { if (sessionStorage.getItem(SESSION_KEY) === '1') return open(true); } catch (e) { /* ignore */ }
  form.addEventListener('submit', e => {
    e.preventDefault();
    if ($('#pw').value.trim() === MEMBER_PASSWORD) { try { sessionStorage.setItem(SESSION_KEY, '1'); } catch (er) { /* ignore */ } msg.textContent = ''; open(false); }
    else { msg.textContent = 'That is not the password. Please try again.'; lock.classList.remove('shake'); void lock.getBoundingClientRect(); lock.classList.add('shake'); $('#pw').select(); }
  });
  setTimeout(() => $('#pw').focus({ preventScroll: true }), 300);
}

/* ── 5. FORM DATA ── */
let FORM = window.GT_DEFAULT_FORM;
let db = null;
const fbReady = () => { const c = window.GT_FIREBASE_CONFIG; return !!(window.firebase && c && c.projectId && !/PASTE/.test(c.projectId)); };
function initFirebase() {
  if (!fbReady()) return;
  try { if (!firebase.apps.length) firebase.initializeApp(window.GT_FIREBASE_CONFIG); db = firebase.firestore(); } catch (e) { console.warn('Firebase not started', e); db = null; }
}
async function loadForm() {
  const cached = store.get(KEY_FORM, null); if (cached && cached.pages) FORM = cached;
  if (!db) return;
  try {
    const C = window.GT_COLLECTIONS, snap = await Promise.race([db.collection(C.config).doc(C.formDoc).get(), new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 4500))]);
    if (snap.exists && snap.data().pages) { FORM = snap.data(); store.set(KEY_FORM, FORM); }
  } catch (e) { /* offline or slow: keep the cached or built-in form */ }
}
const listOf = q => ((FORM.lists || {})[q.list] || []);

/* ── 6. FIELD BUILDERS ── */
const fields = {};            /* id -> { q, w, get, set, empty, gps } */
const answers = {};           /* id -> current value (kept up to date by the fields) */
let onChange = () => {};

const leafSvg = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 36C8 30 4 18 10 8c10 0 22 4 24 16-1 6-6 10-14 12z" fill="#5da63c"/><path d="M10 8C18 14 26 22 20 36" fill="none" stroke="#2f6a25" stroke-width="1.8"/></svg>';

function labelFor(q, forId) {
  return el('div', { class: 'lbl' }, el(forId ? 'label' : 'span', { class: 'lt', for: forId }, q.label, q.required ? el('b', { class: 'req', 'aria-hidden': 'true' }, '*') : null), q.help ? el('small', {}, q.help) : null);
}
function buildField(q) {
  const id = 'f_' + q.id, w = el('div', { class: 'field t-' + q.type, 'data-q': q.id }), err = el('div', { class: 'err', role: 'alert' }, 'Please answer this one.');
  const F = { q, w, empty: v => v == null || v === '' || (Array.isArray(v) && !v.length), get: () => answers[q.id], set() {} };
  const put = v => { answers[q.id] = v; onChange(q.id); };

  if (q.type === 'text' || q.type === 'tel' || q.type === 'textarea') {
    const i = el(q.type === 'textarea' ? 'textarea' : 'input', { id, class: 'ink', type: q.type === 'textarea' ? null : q.type, autocomplete: q.auto || 'off', inputmode: q.type === 'tel' ? 'tel' : null, rows: q.type === 'textarea' ? 4 : null });
    i.addEventListener('input', () => put(i.value)); F.set = v => { i.value = v || ''; answers[q.id] = v || ''; };
    w.append(labelFor(q, id), i);
  } else if (q.type === 'number') {
    const i = el('input', { id, class: 'ink', type: 'number', inputmode: 'numeric', min: q.min ?? 0, step: 1, placeholder: '0' });
    const bump = d => { const n = Math.max(q.min ?? 0, (parseInt(i.value, 10) || 0) + d); i.value = n; put(n); };
    const minus = el('button', { type: 'button', 'aria-label': 'One less' }, '−'), plus = el('button', { type: 'button', 'aria-label': 'One more' }, '+');
    minus.onclick = () => bump(-1); plus.onclick = () => bump(1);
    i.addEventListener('input', () => put(i.value === '' ? '' : Math.max(0, parseInt(i.value, 10) || 0))); F.set = v => { i.value = v ?? ''; answers[q.id] = v ?? ''; };
    w.append(labelFor(q, id), el('div', { class: 'stepper' }, minus, i, plus));
  } else if (q.type === 'money') {
    const i = el('input', { id, class: 'ink', type: 'number', inputmode: 'numeric', min: 0, placeholder: '0' }), z = el('input', { type: 'checkbox', id: id + '_z' });
    i.addEventListener('input', () => put(i.value === '' ? '' : Math.max(0, parseFloat(i.value) || 0)));
    z.addEventListener('change', () => { i.disabled = z.checked; if (z.checked) { i.value = ''; put(0); } else put(''); });
    F.set = v => { i.value = v ? v : ''; z.checked = v === 0; i.disabled = z.checked; answers[q.id] = v ?? ''; };
    w.append(labelFor(q, id), el('div', { class: 'money' }, el('span', { class: 'pre' }, 'Ksh'), i), el('label', { class: 'tick', for: id + '_z' }, z, 'No money was used'));
  } else if (q.type === 'date') {
    const i = el('input', { id, class: 'ink', type: 'date', max: '2100-01-01' });
    i.addEventListener('input', () => put(i.value)); F.set = v => { i.value = v || ''; answers[q.id] = v || ''; };
    F.today = () => { if (q.today && !i.value) { i.value = todayISO(); answers[q.id] = i.value; } };
    w.append(labelFor(q, id), i);
  } else if (q.type === 'select' || q.type === 'dropother') {
    const s = el('select', { id, class: 'ink' }, el('option', { value: '' }, 'Choose…'), listOf(q).map(o => el('option', { value: o }, o)));
    if (q.type === 'dropother') s.append(el('option', { value: '__other' }, 'Other (write it)…'));
    const o = el('input', { class: 'ink other', type: 'text', placeholder: 'Write it here', 'aria-label': q.label + ' (write your own)', hidden: true });
    const sync = () => { o.hidden = s.value !== '__other'; put(s.value === '__other' ? o.value.trim() : s.value); };
    s.addEventListener('change', () => { sync(); if (!o.hidden) o.focus(); }); o.addEventListener('input', sync);
    F.set = v => { const list = listOf(q); if (!v) { s.value = ''; o.hidden = true; o.value = ''; } else if (list.includes(v)) { s.value = v; o.hidden = true; } else { s.value = '__other'; o.value = v; o.hidden = false; } answers[q.id] = v || ''; };
    w.append(labelFor(q, id), s, o);
    if (q.gps) {
      const out = el('span', {}, ''), b = el('button', { type: 'button' }, 'Use my location');
      b.onclick = () => {
        if (!navigator.geolocation) { out.textContent = 'Location is not available on this phone.'; return; }
        out.textContent = 'Finding you…';
        navigator.geolocation.getCurrentPosition(p => { const v = p.coords.latitude.toFixed(5) + ',' + p.coords.longitude.toFixed(5); answers[q.id + '_gps'] = v; out.textContent = 'Saved: ' + v; onChange(q.id); }, () => { out.textContent = 'Could not get the location. You can still write the place.'; }, { timeout: 12000, maximumAge: 60000 });
      };
      w.append(el('div', { class: 'gps' }, b, out)); F.gps = out;
    }
  } else if (q.type === 'checks') {
    const box = el('div', { class: 'pills', role: 'group', 'aria-label': q.label }), picks = new Set();
    const o = el('input', { class: 'ink other', type: 'text', placeholder: 'Write another one', 'aria-label': q.label + ' (write your own)', hidden: true });
    const sync = () => { const v = [...picks].filter(x => x !== '__other'); if (picks.has('__other') && o.value.trim()) v.push(o.value.trim()); put(v); };
    const mk = (val, text) => { const c = el('input', { type: 'checkbox', value: val }); c.addEventListener('change', () => { c.checked ? picks.add(val) : picks.delete(val); if (val === '__other') { o.hidden = !c.checked; if (c.checked) o.focus(); } sync(); }); return el('label', {}, c, el('span', {}, text)); };
    listOf(q).forEach(x => box.append(mk(x, x))); if (q.other) box.append(mk('__other', 'Other…'));
    o.addEventListener('input', sync);
    F.set = v => { picks.clear(); o.hidden = true; o.value = ''; const list = listOf(q); (v || []).forEach(x => { if (list.includes(x)) picks.add(x); else { picks.add('__other'); o.value = x; o.hidden = false; } }); $$('input', box).forEach(c => { c.checked = picks.has(c.value); }); answers[q.id] = v || []; };
    w.append(labelFor(q), box, o); answers[q.id] = [];
  } else if (q.type === 'yesno') {
    const box = el('div', { class: 'yn', role: 'radiogroup', 'aria-label': q.label });
    ['Yes', 'No'].forEach(v => { const r = el('input', { type: 'radio', name: id, value: v }); r.addEventListener('change', () => put(v)); box.append(el('label', {}, r, el('span', {}, v))); });
    F.set = v => { $$('input', box).forEach(r => { r.checked = r.value === v; }); answers[q.id] = v || ''; };
    w.append(labelFor(q), box);
  } else if (q.type === 'checkbox') {
    const c = el('input', { type: 'checkbox', id }); c.addEventListener('change', () => put(c.checked)); F.set = v => { c.checked = v === true; answers[q.id] = c.checked; };
    F.empty = () => false; answers[q.id] = false;
    w.append(el('label', { class: 'tick', for: id }, c, el('span', { class: 'lt' }, q.label)), q.help ? el('div', { class: 'lbl' }, el('small', {}, q.help)) : null);
  } else if (q.type === 'rating') {
    const box = el('div', { class: 'rate', role: 'radiogroup', 'aria-label': q.label });
    const paint = n => $$('button', box).forEach((b, k) => b.classList.toggle('on', k < n));
    for (let n = 1; n <= 5; n++) { const b = el('button', { type: 'button', 'aria-label': n + ' of 5', html: leafSvg }); b.onclick = () => { put(n); paint(n); }; box.append(b); }
    F.set = v => { paint(v || 0); answers[q.id] = v || ''; };
    w.append(labelFor(q), box);
  } else if (q.type === 'note') {
    F.empty = () => false; F.noAnswer = true;
    w.append(el('div', { class: 'noteline' }, el('strong', {}, q.label), el('br'), q.help || '', ' ', el('a', { href: WHATSAPP, target: '_blank', rel: 'noopener' }, 'Open WhatsApp')));
  }
  if (!F.noAnswer) w.append(err);
  fields[q.id] = F; return w;
}

/* ── 7. THE NOTEBOOK ── */
let pages = [], pageIdx = 0, rememberBox = null, signField = null, busy = false;
const visible = q => { if (!q.showIf) return true; const v = answers[q.showIf.q]; return 'eq' in q.showIf ? v === q.showIf.eq : !!v; };
function refreshVisibility() { FORM.pages.forEach(p => p.questions.forEach(q => { const F = fields[q.id]; if (F) F.w.hidden = !visible(q); })); }

function buildBook() {
  const book = $('#book'); book.innerHTML = ''; Object.keys(fields).forEach(k => delete fields[k]); pages = [];
  const total = FORM.pages.length + 1;
  FORM.pages.forEach((p, i) => {
    const wrap = el('div', { class: 'fields' }); p.questions.forEach(q => wrap.append(buildField(q)));
    if (i === 0) {                                      /* "remember me" tick lives at the end of page 1 */
      rememberBox = el('input', { type: 'checkbox', id: 'remember' }); rememberBox.checked = !!store.get(KEY_PROFILE, null);
      wrap.append(el('label', { class: 'tick', for: 'remember' }, rememberBox, 'Remember my details on this phone'));
    }
    const pg = el('section', { class: 'page', 'aria-label': p.title }, el('span', { class: 'count' }, 'Page ' + (i + 1) + ' of ' + total), el('h2', {}, p.title), el('p', { class: 'intro' }, p.intro || ''), wrap);
    book.append(pg); pages.push(pg);
  });
  /* last page: check and sign (fixed, not edited by the admin) */
  const sig = el('input', { id: 'f_sig', class: 'ink', type: 'text', autocomplete: 'name', placeholder: 'Type your name' }), tick = el('input', { type: 'checkbox', id: 'f_true' });
  sig.addEventListener('input', () => { sig.closest('.field').classList.remove('bad'); saveDraft(); });
  signField = { sig, tick, w: el('div', { class: 'field sign' }, el('label', { class: 'tick', for: 'f_true' }, tick, 'I confirm that this report is true.'), el('div', { class: 'lbl' }, el('label', { class: 'lt', for: 'f_sig' }, 'Sign with your name', el('b', { class: 'req' }, '*'))), sig, el('div', { class: 'err', role: 'alert' }, 'Please tick the box and type your name.')) };
  const rv = el('div', { class: 'review-wrap' });
  pages.push(el('section', { class: 'page', 'aria-label': 'Check and sign' }, el('span', { class: 'count' }, 'Page ' + total + ' of ' + total), el('h2', {}, 'Check and sign'), el('p', { class: 'intro' }, 'Read it once more. If something is wrong, press Back.'), rv, signField.w));
  pages[pages.length - 1].rv = rv; book.append(pages[pages.length - 1]);
  onChange = id => { if (id) refreshVisibility(); saveDraft(); updateTray(); };
}
function labelOf(id) { for (const p of FORM.pages) for (const q of p.questions) if (q.id === id) return q.label; return id; }
function pretty(v) { return Array.isArray(v) ? v.join(', ') : v === true ? 'Yes' : v === false ? '' : (typeof v === 'number' ? String(v) : v); }
function collect() {
  const a = {}, l = {};
  FORM.pages.forEach(p => p.questions.forEach(q => { const F = fields[q.id]; if (!F || F.noAnswer || !visible(q)) return; const v = answers[q.id]; if (q.type === 'checkbox' && v === false) return; if (F.empty(v)) return; a[q.id] = v; l[q.id] = q.label; if (answers[q.id + '_gps']) a[q.id + '_gps'] = answers[q.id + '_gps']; }));
  return { a, l };
}
function renderReview() {
  const rv = pages[pages.length - 1].rv; rv.innerHTML = '';
  FORM.pages.forEach(p => {
    const rows = p.questions.filter(q => { const F = fields[q.id]; return F && !F.noAnswer && visible(q) && !(q.type === 'checkbox' && !answers[q.id]) && !F.empty(answers[q.id]); });
    if (!rows.length) return;
    const ul = el('ul', { class: 'review' }, el('h3', {}, p.title)); rows.forEach(q => ul.append(el('li', {}, el('span', {}, q.label), el('span', {}, pretty(answers[q.id]) + (q.type === 'money' ? ' Ksh' : '')))));
    rv.append(ul);
  });
}
function validatePage(i) {
  if (i >= FORM.pages.length) { const ok = signField.tick.checked && signField.sig.value.trim().length > 1; signField.w.classList.toggle('bad', !ok); if (!ok) signField.w.scrollIntoView({ block: 'center', behavior: 'smooth' }); return ok; }
  let first = null;
  FORM.pages[i].questions.forEach(q => {
    const F = fields[q.id]; if (!F || F.noAnswer) return; F.w.classList.remove('bad'); if (!visible(q) || !q.required) return;
    const v = answers[q.id]; let bad = F.empty(v); if (q.type === 'number' && !bad && q.min != null && Number(v) < q.min) bad = true; if (q.type === 'tel' && !bad && String(v).replace(/\D/g, '').length < 9) bad = true;
    if (bad) { F.w.classList.add('bad'); first = first || F.w; }
  });
  if (first) first.scrollIntoView({ block: 'center', behavior: 'smooth' });
  return !first;
}
function show(i, dir) {
  const cur = pages[pageIdx], nxt = pages[i], book = $('#book');
  if (cur && nxt && cur !== nxt && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    if (dir > 0) { cur.classList.remove('on'); cur.classList.add('out'); nxt.classList.add('on'); setTimeout(() => cur.classList.remove('out'), 900); }
    else { cur.classList.remove('on'); nxt.classList.add('on', 'in'); setTimeout(() => nxt.classList.remove('in'), 900); }
  } else { pages.forEach(p => p.classList.remove('on', 'out', 'in')); nxt.classList.add('on'); }
  pageIdx = i; if (i === pages.length - 1) renderReview();
  $('#back').disabled = i === 0; $('#next').textContent = i === pages.length - 1 ? 'Submit report' : 'Next page';
  $('#step').textContent = 'Page ' + (i + 1) + ' of ' + pages.length;
  updateTray(); saveDraft(); window.scrollTo({ top: 0, behavior: 'smooth' });
}
function saveDraft() { store.set(KEY_DRAFT, { answers, page: pageIdx, sig: signField ? signField.sig.value : '' }); }
function restoreDraft() {
  const d = store.get(KEY_DRAFT, null), prof = store.get(KEY_PROFILE, null);
  FORM.pages.forEach(p => p.questions.forEach(q => { const F = fields[q.id]; if (!F) return; let v = d && d.answers ? d.answers[q.id] : undefined; if (v === undefined && prof && PROFILE_IDS.includes(q.id)) v = prof[q.id]; if (v !== undefined) F.set(v); if (d && d.answers && d.answers[q.id + '_gps']) { answers[q.id + '_gps'] = d.answers[q.id + '_gps']; if (F.gps) F.gps.textContent = 'Saved: ' + answers[q.id + '_gps']; } if (F.today) F.today(); }));
  if (d && d.sig) signField.sig.value = d.sig; refreshVisibility();
  return d && d.page ? Math.min(d.page, pages.length - 1) : 0;
}

/* ── 8. SEEDLING TRAY ── */
function buildTray(n) {
  const NS = 'http://www.w3.org/2000/svg', gap = 520 / (n - 1);
  let s = `<defs><linearGradient id="trayg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a5a46"/><stop offset="1" stop-color="#1f2a1e"/></linearGradient><radialGradient id="soil" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="#6b4a2c"/><stop offset="1" stop-color="#2a1a0e"/></radialGradient><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9ad65f"/><stop offset="1" stop-color="#3f7a34"/></linearGradient></defs>`;
  s += `<rect x="6" y="56" width="588" height="68" rx="12" fill="url(#trayg)"/><rect x="6" y="56" width="588" height="6" rx="3" fill="rgba(255,255,255,.14)"/>`;
  seed = 3;
  for (let i = 0; i < n; i++) {
    const cx = 40 + i * gap;
    s += `<g class="sd" data-st="0" data-i="${i}"><path d="M${cx - 27} 68h54l-6 46h-42z" fill="#1a110a"/><ellipse cx="${cx}" cy="76" rx="27" ry="8" fill="url(#soil)"/>`;
    for (let k = 0; k < 16; k++) s += `<circle cx="${(cx - 22 + rnd() * 44).toFixed(1)}" cy="${(73 + rnd() * 6).toFixed(1)}" r="${(.5 + rnd() * 1.1).toFixed(1)}" fill="rgba(${rnd() > .5 ? '20,10,0' : '120,90,55'},.55)"/>`;
    s += `<ellipse cx="${cx}" cy="76" rx="3" ry="1.6" fill="#d9c28a"/>`;
    s += `<g transform="translate(${cx} 76)"><g class="grow"><g class="sway"><path d="M0 0C0 -12 1 -22 0 -34" fill="none" stroke="#4f8a3a" stroke-width="3" stroke-linecap="round"/><path d="M0 -20C-16 -29 -27 -21 -29 -12C-15 -10 -6 -12 0 -20z" fill="url(#lg)"/><path d="M0 -24C16 -33 27 -25 29 -16C15 -14 6 -16 0 -24z" fill="url(#lg)"/><path d="M0 -32C-8 -43 -4 -54 0 -60C4 -54 8 -43 0 -32z" fill="url(#lg)"/><path d="M0 -20L-22 -15M0 -24L22 -20M0 -32L0 -55" stroke="rgba(30,80,20,.5)" stroke-width=".8" fill="none"/><g class="bloom"><circle cx="0" cy="-64" r="5.5" fill="#f4b740"/><circle cx="-6" cy="-62" r="3.6" fill="#f8d98a"/><circle cx="6" cy="-62" r="3.6" fill="#f8d98a"/><circle cx="0" cy="-70" r="3.6" fill="#f8d98a"/></g></g></g></g></g>`;
  }
  $('#tray').innerHTML = s;
}
function updateTray() {
  const seedlings = $$('#tray .sd'), n = pages.length, done = document.body.classList.contains('submitted');
  seedlings.forEach((g, i) => { g.dataset.st = done ? 3 : i < pageIdx ? 2 : i === pageIdx ? 1 : 0; });
  void n;
}

/* ── 9. SAVING: Firebase plus an offline queue ── */
function setStatus() {
  const q = store.get(KEY_QUEUE, []), st = $('#status'), online = navigator.onLine;
  let txt, off = false;
  if (!fbReady() || !db) { txt = 'Test mode: not linked to the admin yet. Answers stay on this phone.'; off = true; }
  else if (!online) { txt = 'You are offline. Your report will be sent when the signal returns.'; off = true; }
  else txt = 'Connected to the admin.';
  if (q.length) { txt += ' ' + q.length + ' report' + (q.length > 1 ? 's' : '') + ' waiting to send.'; off = off || q.length > 0; }
  st.className = 'status' + (off ? ' off' : ''); st.innerHTML = '<b></b>' + esc(txt);
}
async function flushQueue() {
  if (!db || !navigator.onLine) return setStatus();
  let q = store.get(KEY_QUEUE, []); if (!q.length) return setStatus();
  const C = window.GT_COLLECTIONS;
  for (const rec of [...q]) {
    try { await db.collection(C.submissions).add({ ...rec, receivedAt: firebase.firestore.FieldValue.serverTimestamp() }); q = q.filter(r => r.clientId !== rec.clientId); store.set(KEY_QUEUE, q); }
    catch (e) { break; }                              /* still no luck: try again later */
  }
  setStatus();
}
async function submit() {
  if (busy) return; busy = true; const btn = $('#next'); btn.disabled = true; btn.textContent = 'Sending…';
  const { a, l } = collect(), rec = {
    clientId: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    submittedAt: new Date().toISOString(), formVersion: FORM.version || 1,
    signature: signField.sig.value.trim(), answers: a, labels: l,
    name: a.name || '', phone: a.phone || '', activity: a.activity || '', place: a.place || '', date: a.date || '',
    tz: (Intl.DateTimeFormat().resolvedOptions().timeZone || ''), device: /Mobi|Android/i.test(navigator.userAgent) ? 'phone' : 'computer'
  };
  if (rememberBox.checked) { const p = {}; PROFILE_IDS.forEach(k => { if (a[k]) p[k] = a[k]; }); store.set(KEY_PROFILE, p); } else store.del(KEY_PROFILE);
  const q = store.get(KEY_QUEUE, []); q.push(rec); store.set(KEY_QUEUE, q);   /* always queue first, so nothing is lost */
  store.del(KEY_DRAFT);
  await flushQueue();
  const sent = !store.get(KEY_QUEUE, []).some(r => r.clientId === rec.clientId);
  document.body.classList.add('submitted'); updateTray();
  $('#done-title').textContent = 'Thank you, ' + (rec.name.split(' ')[0] || 'friend');
  $('#done-text').textContent = sent ? 'Your report has reached the admin. Keep planting!' : (fbReady() ? 'You seem to be offline. Your report is saved on this phone and will be sent when the signal returns.' : 'Test mode: your report is saved on this phone only. It will go to the admin once Firebase is connected.');
  $('#stampdate').textContent = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  const done = $('#done'); done.hidden = false; void done.offsetWidth; done.classList.add('show'); busy = false; btn.disabled = false;
}
function resetForm() {
  $('#done').classList.remove('show'); $('#done').hidden = true; document.body.classList.remove('submitted');
  Object.keys(answers).forEach(k => delete answers[k]); buildBook(); const idx = restoreDraft(); pages.forEach(p => p.classList.remove('on', 'out', 'in')); pageIdx = 0; pages[0].classList.add('on');
  signField.tick.checked = false; signField.sig.value = ''; buildTray(pages.length); show(0, 0); setStatus();
}

/* ── 10. START ── */
function startApp() {
  $('#app').hidden = false; buildBook(); buildTray(pages.length); const idx = restoreDraft(); pageIdx = 0; pages[0].classList.add('on'); show(idx, 0);
  $('#next').onclick = () => { if (!validatePage(pageIdx)) return; if (pageIdx === pages.length - 1) submit(); else show(pageIdx + 1, 1); };
  $('#back').onclick = () => { if (pageIdx > 0) show(pageIdx - 1, -1); };
  $('#again').onclick = resetForm; setStatus(); flushQueue();
}
addEventListener('online', flushQueue); addEventListener('offline', setStatus);
$('.menu-btn').addEventListener('click', e => { const o = $('#nav').classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', o); });
paintScene(); initFirebase();
const formReady = loadForm();
setupGate(async () => { await formReady; startApp(); });
