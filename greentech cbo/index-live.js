/* ════════════════════════════════════════════════════════════════════════
   GREENTECH MAZINGIRA CBO: THE LIVE PARTS OF THE HOME PAGE (index-live.js)
   Everything the admin page controls on the home page lives in this file:
     1. Events      the "Coming events" cards (from the admin Events screen)
     2. Sponsors    the "Sponsors and partners" cards, with a click counter
     3. Pop-up card appears after a delay; shows a sponsor, or the next event if there is none
     4. Butterfly   wanders over the page; tap it to see the next upcoming event
   Where the data comes from:  Firebase (see firebase-config.js). If Firebase is not
   connected yet, or the phone is offline, the page keeps its built-in cards and uses the
   last saved copy. The page never shows an empty gap.
   Firestore places used:  events, sponsors, config/popup, and clicks (one small record per tap).
   ════════════════════════════════════════════════════════════════════════ */
(function () {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const WA = 'https://wa.me/254705455312';
const CACHE = 'gt_home_cache_v1', CLOSED = 'gt_home_ad_closed';
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ } } };

/* the data: starts from the last saved copy, then updates from Firebase */
const DATA = Object.assign({ popup: null, sponsors: [], events: [] }, store.get(CACHE, {}));
let db = null;
const fbReady = () => { const c = window.GT_FIREBASE_CONFIG; return !!(window.firebase && c && c.projectId && !/PASTE/.test(c.projectId)); };
const COL = Object.assign({ config: 'config', popupDoc: 'popup', events: 'events', sponsors: 'sponsors', clicks: 'clicks' }, window.GT_COLLECTIONS || {});
const slow = p => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 5000))]);
async function loadLive() {
  if (!fbReady()) return false;
  try { if (!firebase.apps.length) firebase.initializeApp(window.GT_FIREBASE_CONFIG); db = firebase.firestore(); } catch (e) { db = null; return false; }
  let got = false;
  try { const s = await slow(db.collection(COL.events).get()); DATA.events = s.docs.map(d => Object.assign({ id: d.id }, d.data())); got = true; } catch (e) { /* keep saved copy */ }
  try { const s = await slow(db.collection(COL.sponsors).get()); DATA.sponsors = s.docs.map(d => Object.assign({ id: d.id }, d.data())); got = true; } catch (e) { /* keep saved copy */ }
  try { const s = await slow(db.collection(COL.config).doc(COL.popupDoc).get()); DATA.popup = s.exists ? s.data() : null; got = true; } catch (e) { /* keep saved copy */ }
  if (got) store.set(CACHE, DATA);
  return got;
}
/* one small record each time a visitor taps a sponsor, the pop-up or the butterfly */
function count(kind, ref) { if (!db) return; try { db.collection(COL.clicks).add({ kind, refId: ref || '', page: 'home', at: new Date().toISOString() }); } catch (e) { /* counting is best effort */ } }

/* ── helpers ── */
const pad = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const fmtDate = s => { try { return new Date(s + 'T00:00').toLocaleDateString('en-KE', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return s || ''; } };
const safeUrl = u => { u = String(u || '').trim(); if (!u) return ''; if (/^(https?:|tel:|mailto:)/i.test(u)) return u; if (/^[\w-]+(\.[\w-]+)+(\/|$)/.test(u)) return 'https://' + u; return ''; };
const safeImg = u => { u = String(u || '').trim(); return /^(https?:\/\/|[\w./-]+\.(png|jpe?g|webp|gif|svg)$)/i.test(u) ? u : ''; };
const telHref = p => 'tel:' + String(p || '').replace(/[^\d+]/g, '');
const upcoming = () => DATA.events.filter(e => e && e.title && e.date && e.date >= today()).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
const eventWhen = e => [fmtDate(e.date), e.time].filter(Boolean).join(' · ');
const eventHref = e => safeUrl(e.link) || WA + '?text=' + encodeURIComponent('Hello GreenTech Mazingira CBO, I would like to know more about: ' + e.title);
const liveSponsors = () => { const t = today(); return DATA.sponsors.filter(s => s && s.name && s.active !== false && (!s.start || s.start <= t) && (!s.end || s.end >= t)).sort((a, b) => (a.order || 99) - (b.order || 99)); };
const sponsorHref = s => safeUrl(s.link) || (s.phone ? telHref(s.phone) : '');

/* ── 1. events ── */
const evBox = $('#event-list'), evOriginal = evBox ? evBox.innerHTML : '';
function renderEvents() {
  if (!evBox) return; const up = upcoming().slice(0, 6);
  if (!up.length) { evBox.innerHTML = evOriginal; return; }
  evBox.innerHTML = up.map(e => `<article class="event"><p class="when">${esc(eventWhen(e))}</p><h3>${esc(e.title)}</h3>${e.place ? `<p class="place">${esc(e.place)}</p>` : ''}${e.description ? `<p>${esc(e.description)}</p>` : ''}<a href="${esc(eventHref(e))}" target="_blank" rel="noopener">Ask to attend</a></article>`).join('');
}

/* ── 2. sponsors ── */
const spBox = $('#sponsor-list'), spOriginal = spBox ? spBox.innerHTML : '';
function renderSponsors() {
  if (!spBox) return; const list = liveSponsors();
  if (!list.length) { spBox.innerHTML = spOriginal; return; }
  spBox.innerHTML = list.map(s => { const href = sponsorHref(s), img = safeImg(s.logoUrl), isTel = href.startsWith('tel:');
    return `<article class="sponsor live">${img ? `<img src="${esc(img)}" alt="${esc(s.name)} logo" loading="lazy">` : ''}<h3>${esc(s.name)}</h3>${s.tagline ? `<p>${esc(s.tagline)}</p>` : ''}${s.details ? `<p class="small">${esc(s.details)}</p>` : ''}${href ? `<a class="btn dark" data-sp="${esc(s.id)}" href="${esc(href)}"${isTel ? '' : ' target="_blank" rel="noopener"'}>${isTel ? 'Call ' + esc(s.phone) : 'Visit website'}</a>` : ''}</article>`; }).join('');
}
if (spBox) spBox.addEventListener('click', e => { const a = e.target.closest('a[data-sp]'); if (a) count('sponsor', a.dataset.sp); });

/* ── 3. pop-up card ── */
function adContent() {
  const P = DATA.popup || {}, live = liveSponsors();
  if (P.enabled === false) return null;
  const sp = DATA.popup ? (P.sponsorId ? live.find(s => s.id === P.sponsorId) : null) : live[0];
  if (sp) { const href = safeUrl(P.link) || (P.phone ? telHref(P.phone) : '') || sponsorHref(sp); return { tag: 'Featured sponsor', title: P.title || sp.name, text: P.text || sp.tagline || '', img: safeImg(P.image) || safeImg(sp.logoUrl), label: P.buttonLabel || 'Learn more', href, kind: 'popup', ref: sp.id }; }
  const ev = upcoming()[0]; if (!ev) return null;
  return { tag: 'Coming up', title: ev.title, text: [eventWhen(ev), ev.place].filter(Boolean).join(' · ') + (ev.description ? '. ' + ev.description : ''), img: '', label: 'Ask to attend', href: eventHref(ev), kind: 'popup', ref: ev.id || '' };
}
let adTimer = 0, adHide = 0;
function showAd() {
  let closed = false; try { closed = sessionStorage.getItem(CLOSED) === '1'; } catch (e) { /* private mode */ }
  const c = adContent(); if (!c || closed) return;
  const el = document.createElement('aside'); el.id = 'adcard'; el.setAttribute('aria-label', 'Featured');
  const secs = Math.max(4, +(DATA.popup && DATA.popup.showSec) || 10);
  el.innerHTML = `<button class="card-x" aria-label="Close this card">&times;</button><p class="where">${esc(c.tag)}</p>${c.img ? `<img src="${esc(c.img)}" alt="" loading="lazy">` : ''}<h3>${esc(c.title)}</h3>${c.text ? `<p>${esc(c.text)}</p>` : ''}${c.href ? `<a class="btn" href="${esc(c.href)}"${c.href.startsWith('tel:') ? '' : ' target="_blank" rel="noopener"'}>${esc(c.label)}</a>` : ''}<i class="bar"></i>`;
  document.body.appendChild(el); requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('show')));
  const bar = $('.bar', el); if (bar && !reduce) bar.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: secs * 1000, fill: 'forwards' });
  const close = remember => { if (remember) { try { sessionStorage.setItem(CLOSED, '1'); } catch (e) { /* ok */ } } el.classList.remove('show'); clearTimeout(adHide); setTimeout(() => el.remove(), 500); };
  $('.card-x', el).addEventListener('click', () => close(true));
  const a = $('a.btn', el); if (a) a.addEventListener('click', () => count(c.kind, c.ref));
  adHide = setTimeout(() => close(false), secs * 1000);
}
function startAd() { const d = Math.max(0, +(DATA.popup && DATA.popup.delaySec)); clearTimeout(adTimer); adTimer = setTimeout(showAd, (isNaN(d) ? 20 : d) * 1000); }

/* ── 4. the butterfly ── */
const WING = `<path d="M50 47C40 22 16 8 6 16C0 24 10 42 28 52C38 55 46 53 50 50Z"/><path d="M50 50C42 55 24 55 20 67C19 80 36 88 46 72C49 65 50 58 50 50Z"/>`;
const VEINS = `<path d="M50 49C40 40 26 26 12 18M50 49C38 42 22 40 5 28M50 50C38 48 24 48 10 40M50 52C40 56 30 62 24 74M50 52C44 60 42 68 40 80" fill="none" stroke="#1a0f08" stroke-width="1.6" stroke-linecap="round"/>`;
const SPOTS = `<circle cx="9" cy="27" r="1.7"/><circle cx="12" cy="33" r="1.5"/><circle cx="16" cy="39" r="1.5"/><circle cx="8" cy="19" r="1.4"/><circle cx="24" cy="12" r="1.5"/><circle cx="34" cy="14" r="1.3"/><circle cx="24" cy="80" r="1.4"/><circle cx="31" cy="83" r="1.5"/><circle cx="21" cy="72" r="1.4"/>`;
const wingSide = cls => `<g class="wing ${cls}"><g fill="url(#bg)" stroke="#1a0f08" stroke-width="3.2" stroke-linejoin="round">${WING}</g>${VEINS}<g fill="#fff5e0">${SPOTS}</g></g>`;
const BFLY = `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="bg" cx="50" cy="50" r="52" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffb43a"/><stop offset=".55" stop-color="#ef7a14"/><stop offset="1" stop-color="#c24a0a"/></radialGradient></defs>
<g>${wingSide('a')}</g><g transform="matrix(-1 0 0 1 100 0)">${wingSide('b')}</g>
<ellipse cx="50" cy="54" rx="2.4" ry="15" fill="#1b1209"/><circle cx="50" cy="36" r="3.4" fill="#1b1209"/><path d="M49 34C46 25 42 20 37 18M51 34C54 25 58 20 63 18" fill="none" stroke="#1b1209" stroke-width="1.3" stroke-linecap="round"/><circle cx="37" cy="18" r="1.6" fill="#1b1209"/><circle cx="63" cy="18" r="1.6" fill="#1b1209"/></svg>`;
function startButterfly() {
  const b = document.createElement('button'); b.id = 'bfly'; b.setAttribute('aria-label', 'A butterfly. Tap it to see our next event.'); b.innerHTML = BFLY; document.body.appendChild(b);
  let x = innerWidth * .8, y = innerHeight * .4, wx = x, wy = y, vx = 0, vy = 0, ang = 0, t = 0, last = performance.now(), paused = false, wait = 0;
  const newTarget = () => { wx = 40 + Math.random() * (innerWidth - 80); wy = 100 + Math.random() * Math.max(60, innerHeight - 220); };
  newTarget(); setTimeout(() => b.classList.add('on'), 2500);
  if (reduce) { b.classList.add('rest'); x = innerWidth - 60; y = innerHeight - 170; b.style.transform = `translate(${x}px,${y}px)`; }
  function tick(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
    if (!paused && !reduce) {
      const dx = wx - x, dy = wy - y, d = Math.hypot(dx, dy) || 1;
      if (d < 40) { if (wait <= 0) { wait = .4 + Math.random() * 1.2; } wait -= dt; if (wait <= 0) newTarget(); }
      const sp = 70 + 40 * Math.sin(t * .7);
      vx += ((dx / d) * sp - vx) * dt * 1.6; vy += ((dy / d) * sp - vy) * dt * 1.6;
      x += vx * dt + Math.sin(t * 5.1) * .5; y += vy * dt + Math.sin(t * 8.3) * .9;
      const want = Math.atan2(vy, vx) * 180 / Math.PI + 90; let da = ((want - ang + 540) % 360) - 180; ang += da * Math.min(1, dt * 3);
      b.style.transform = `translate(${x}px,${y}px) rotate(${ang}deg)`;
    }
    requestAnimationFrame(tick);
  }
  if (!reduce) requestAnimationFrame(tick);
  let card = null;
  const closeCard = () => { if (!card) return; const c = card; card = null; c.classList.remove('show'); setTimeout(() => c.remove(), 320); paused = false; b.classList.remove('rest'); };
  b.addEventListener('click', e => {
    e.stopPropagation(); if (card) { closeCard(); return; }
    const ev = upcoming()[0]; paused = true; b.classList.add('rest'); if (ev) count('butterfly', ev.id);
    card = document.createElement('div'); card.id = 'bflycard'; card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'Next event');
    card.innerHTML = `<button class="card-x" aria-label="Close">&times;</button>` + (ev
      ? `<p class="where">Next event</p><p class="when">${esc(eventWhen(ev))}</p><h3>${esc(ev.title)}</h3>${ev.place ? `<p>${esc(ev.place)}</p>` : ''}${ev.description ? `<p>${esc(ev.description)}</p>` : ''}<a class="btn" href="${esc(eventHref(ev))}" target="_blank" rel="noopener">Ask to attend</a>`
      : `<p class="where">Next event</p><h3>No date is set yet</h3><p>Send us a message and we will tell you first when the next planting is.</p><a class="btn" href="${WA}?text=${encodeURIComponent('Hello GreenTech Mazingira CBO, please tell me about the next event.')}" target="_blank" rel="noopener">Message us</a>`);
    document.body.appendChild(card);
    const r = b.getBoundingClientRect(), w = Math.min(310, innerWidth - 28), h = card.offsetHeight || 190;
    card.style.left = Math.max(14, Math.min(innerWidth - w - 14, r.left + r.width / 2 - w / 2)) + 'px';
    card.style.top = (r.top > h + 100 ? r.top - h - 8 : Math.min(innerHeight - h - 14, r.bottom + 8)) + 'px';
    requestAnimationFrame(() => card.classList.add('show'));
    $('.card-x', card).addEventListener('click', closeCard);
  });
  document.addEventListener('click', e => { if (card && !card.contains(e.target)) closeCard(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') closeCard(); });
}

/* ── start ── */
renderEvents(); renderSponsors(); startAd(); startButterfly();
loadLive().then(got => { if (got) { renderEvents(); renderSponsors(); startAd(); } });
window.GT_HOME_LIVE = { data: DATA, showAd, renderEvents, renderSponsors };   /* handy for testing in the browser console */
})();
