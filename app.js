// Notchboard v3. Everything comes from local Chrome APIs; nothing is sent anywhere.
'use strict';
const VERSION = '3.3.0';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const DAY = 864e5;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Theme, palette, background and layout are applied before first paint by prefs.js. */
const P = () => window.Prefs.get();

/* ============================== Helpers ============================== */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const fav = (u, size = 64) => `chrome-extension://${chrome.runtime.id}/_favicon/?pageUrl=${encodeURIComponent(u)}&size=${size}`;
// App-icon style tile around a favicon (64px source so it stays crisp on HiDPI).
const fi = (u, cls = '') => `<span class="fi ${cls}"><img src="${fav(u)}" alt="" loading="lazy"></span>`;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const todayKey = () => new Date().toLocaleDateString('en-CA');
const ago = (t) => {
  const m = Math.round((Date.now() - t) / 6e4);
  if (m < 1) return 'now'; if (m < 60) return m + 'm';
  const h = Math.round(m / 60); return h < 24 ? h + 'h' : Math.round(h / 24) + 'd';
};
const store = { get: (k) => chrome.storage.local.get(k), set: (o) => chrome.storage.local.set(o) };
const isWeb = (u) => /^https?:/i.test(u || '');
const has = (api) => typeof chrome[api] !== 'undefined';
// Display scale from fit.js. Screen values (clientX, getBoundingClientRect, innerWidth) are divided
// by this before they go into a style, because the zoomed page multiplies every length it is given.
const Z = () => window.UI?.z() || 1;

/* ============================== Naming & categories ============================== */
const KNOWN = {
  'github.com': 'GitHub', 'web.whatsapp.com': 'WhatsApp', 'claude.ai': 'Claude', 'app.clickup.com': 'ClickUp',
  'mail.google.com': 'Gmail', 'gemini.google.com': 'Gemini', 'drive.google.com': 'Drive', 'calendar.google.com': 'Calendar',
  'docs.google.com': 'Docs', 'meet.google.com': 'Meet', 'chatgpt.com': 'ChatGPT', 'youtube.com': 'YouTube',
  'linkedin.com': 'LinkedIn', 'figma.com': 'Figma', 'vercel.com': 'Vercel', 'notion.so': 'Notion', 'lovable.dev': 'Lovable',
  'x.com': 'X', 'console.cloud.google.com': 'Cloud Console', 'console.firebase.google.com': 'Firebase', 'supabase.com': 'Supabase',
  'stackoverflow.com': 'Stack Overflow', 'perplexity.ai': 'Perplexity', 'canva.com': 'Canva', 'instagram.com': 'Instagram',
  'one.one.one.one': 'Cloudflare DNS',
};
const CATS = {
  Work: 'var(--c-work)', Dev: 'var(--c-dev)', AI: 'var(--c-ai)', University: 'var(--c-university)',
  Google: 'var(--c-google)', Social: 'var(--c-social)', Other: 'var(--c-other)',
};
const RULES = [
  [/github|gitlab|vercel|localhost|127\.0\.0\.1|pgadmin|swagger|stackoverflow|npmjs|figma|supabase|firebase|console\.cloud|aws|amazonaws/i, 'Dev'],
  [/claude|chatgpt|openai|gemini|perplexity|copilot|lovable/i, 'AI'],
  [/university|college|\.edu\b|\.ac\.|\blms\b|moodle|canvas|classroom|attendance/i, 'University'],
  [/clickup|notion|linear|slack|jira|asana|trello|teams|zoom|meet\.google/i, 'Work'],
  [/google\.com/i, 'Google'],
  [/whatsapp|instagram|facebook|twitter|x\.com|linkedin|youtube|reddit|telegram/i, 'Social'],
];
const categorize = (url, name = '') => (RULES.find(([re]) => re.test(url) || re.test(name)) || [0, 'Other'])[1];
function prettyHost(url) {
  let u; try { u = new URL(url); } catch { return url; }
  const h = u.hostname.replace(/^www\./, '');
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(h)) return 'Localhost' + (u.port ? ':' + u.port : '');
  if (/amazonaws\.com|aws\.amazon\.com/.test(h)) return 'AWS Console';
  const parts = h.split('.');
  let i = parts.length - 2;
  if (i > 0 && /^(co|ac|edu|gov|org|com|net)$/.test(parts[i])) i--;
  const main = parts[Math.max(i, 0)];
  const sub = i > 0 && !/^(www|app|web|portal|m)$/.test(parts[0]) ? parts[0] : '';
  const fmt = (s) => (s.length <= 4 ? s.toUpperCase() : cap(s));
  return sub ? `${fmt(sub)} · ${cap(main)}` : cap(main);
}
const GENERIC = /^(home|not found|404|new (session|tab|chat)|dashboard|login|log in|sign in|untitled|index|welcome|loading.*|redirecting.*|localhost)$/i;
function cleanName(title, url) {
  const h = host(url);
  if (KNOWN[h]) return KNOWN[h];
  if (/amazonaws|aws\.amazon/.test(h)) return 'AWS Console';
  let t = String(title || '').replace(/^\(\d+\+?\)\s*/, '').split(/\s+[|\-–—:·]\s+|[|–—]/)[0].trim();
  if (!t || GENERIC.test(t) || t.length > 22 || /^[\d\W]/.test(t)) t = prettyHost(url);
  return t;
}
const isJunk = (url) => {
  const h = host(url);
  if (!isWeb(url) || !h) return true;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h) && !/^127\./.test(h)) return true; // bare public IPs like 1.1.1.1
  return /\d{7,}/.test(h) || /googleusercontent|accounts\.google|oauth/i.test(url);
};
const toolKey = (url) => { try { const u = new URL(url); return u.hostname.replace(/^www\./, '') + (u.port ? ':' + u.port : ''); } catch { return url; } };
const DEFAULT_TOOLS = [
  ['GitHub', 'https://github.com'], ['WhatsApp', 'https://web.whatsapp.com'], ['Claude', 'https://claude.ai'],
  ['ClickUp', 'https://app.clickup.com'], ['Gmail', 'https://mail.google.com'], ['Gemini', 'https://gemini.google.com'],
];

/* ============================== State ============================== */
const S = { tools: [], editing: false, tabs: [], groups: new Map(), later: [], history: [], todos: [], dates: [], workspaces: [], focus: null, focusPreset: 25, focusLog: {}, doneLog: {} };
const loaded = chrome.runtime.getManifest().version;
const NEEDS_RELOAD = loaded !== VERSION || !has('tabs') || !has('alarms');

/* ============================== Favicon contrast ============================== */
// Some favicons are white-on-transparent (GitHub, Vercel, Notion in dark mode) and vanish on a white tile.
// Sample each icon once; if its visible pixels are mostly light, flip its tile to dark.
const lightCache = new Map();
const probe = document.createElement('canvas'); probe.width = probe.height = 16;
const pctx = probe.getContext('2d', { willReadFrequently: true });
function isLightIcon(img) {
  if (lightCache.has(img.src)) return lightCache.get(img.src);
  let light = false;
  try {
    pctx.clearRect(0, 0, 16, 16); pctx.drawImage(img, 0, 0, 16, 16);
    const d = pctx.getImageData(0, 0, 16, 16).data;
    let sum = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 100) continue;
      sum += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255; n++;
    }
    light = n > 8 && sum / n > 0.86;
  } catch { /* cross-origin or not decoded: leave as is */ }
  lightCache.set(img.src, light);
  return light;
}
document.addEventListener('load', (e) => {
  const img = e.target;
  if (img.tagName !== 'IMG') return;
  const tile = img.closest('.fi, .dock-item.tool, .modal-hero .tile');
  if (tile) tile.classList.toggle('inv', isLightIcon(img));
}, true);

/* ============================== Effects: encrypted (typewriter) text ============================== */
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789#%&@$*+=<>/';
const scrambling = new WeakMap();
function encrypt(el, text = el.textContent, dur = 700) {
  if (REDUCED) { el.textContent = text; return; }
  cancelAnimationFrame(scrambling.get(el));
  const t0 = performance.now();
  const frame = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    const revealed = Math.floor(k * text.length);
    el.textContent = [...text].map((ch, i) => (i < revealed || ch === ' ' || ch === ',' ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0])).join('');
    if (k < 1) scrambling.set(el, requestAnimationFrame(frame));
  };
  scrambling.set(el, requestAnimationFrame(frame));
}
// Card titles: the user's own names (Customize → Layout), decoded once on load (staggered).
function applyTitles(animate) {
  $$('.board > .card:not(.ghost) .card-h h2').forEach((h, i) => {
    const t = Prefs.title(h.closest('.card').dataset.card);
    if (animate) setTimeout(() => encrypt(h, t, 500), 150 + i * 60);
    else if (h.textContent !== t) encrypt(h, t, 400);
  });
}
applyTitles(true);

/* ============================== Effects: squiggly text ============================== */
function squiggle(el) {
  let timer, i = 0;
  el.addEventListener('mouseenter', () => { if (REDUCED) return; timer = setInterval(() => { el.style.filter = `url(#sq${i++ % 5})`; }, 70); });
  el.addEventListener('mouseleave', () => { clearInterval(timer); el.style.filter = ''; });
}

/* ============================== Effects: ripple + burst ============================== */
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.fx, .ws li');
  if (!el) return;
  const z = Z(), r = el.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2 / z;
  const s = document.createElement('span');
  s.className = 'ripple';
  s.style.cssText = `width:${d}px;height:${d}px;left:${(e.clientX - r.left) / z - d / 2}px;top:${(e.clientY - r.top) / z - d / 2}px`;
  el.appendChild(s); setTimeout(() => s.remove(), 650);
});
function burst(x, y) {
  if (REDUCED) return;
  x /= Z(); y /= Z();
  for (let i = 0; i < 10; i++) {
    const p = document.createElement('i'), a = (Math.PI * 2 * i) / 10, dist = 22 + Math.random() * 22;
    p.className = 'burst';
    p.style.cssText = `left:${x - 2}px;top:${y - 2}px;--dx:${Math.cos(a) * dist}px;--dy:${Math.sin(a) * dist}px;${i % 2 ? 'background:var(--ink)' : ''}`;
    document.body.appendChild(p); setTimeout(() => p.remove(), 700);
  }
}

/* ============================== Toast ============================== */
let toastTimer;
function toast(msg, action) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button>${esc(action.label)}</button>` : ''}`;
  if (action) t.querySelector('button').onclick = () => { action.run(); t.classList.remove('show'); };
  t.classList.add('show'); clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), action ? 6000 : 2600);
}

/* ============================== Clock, greeting, summary ============================== */
// 05–11 morning · 12–16 afternoon · 17–20 evening · 21–04 night
const greetingFor = (h) => (h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : h < 21 ? 'Good evening' : 'Good night');
const isoWeek = (d) => {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
  return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / DAY + 1) / 7);
};
const zones = () => (P().zones || []).filter(([, tz]) => { try { Intl.DateTimeFormat(undefined, { timeZone: tz }); return true; } catch { return false; } }).slice(0, 3);
const h12 = () => ({ '12': true, '24': false }[P().hour12]);   // undefined = follow the system locale
// Clock in words: "Twenty past eleven", "Quarter to six", "Eleven o'clock".
const NUM = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'quarter', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const minWords = (m) => (m === 15 ? 'quarter' : m === 30 ? 'half' : m <= 20 ? NUM[m] : 'twenty-' + NUM[m - 20]);
function timeInWords(d) {
  const h = d.getHours(), m = d.getMinutes(), next = NUM[(h + 1) % 12], cur = NUM[h % 12];
  const s = m === 0 ? `${cur} o’clock` : m <= 30 ? `${minWords(m)} past ${cur}` : `${minWords(60 - m)} to ${next}`;
  const when = h < 5 ? 'at night' : h < 12 ? 'in the morning' : h < 17 ? 'in the afternoon' : h < 21 ? 'in the evening' : 'at night';
  return [s.charAt(0).toUpperCase() + s.slice(1), when];
}
// Analog dial ticks are drawn once.
$('#dialTicks').innerHTML = Array.from({ length: 60 }, (_, i) => {
  const a = i * 6 * Math.PI / 180, big = i % 5 === 0, r1 = big ? 40 : 43, r2 = 46;
  return `<line class="${big ? 'tk big' : 'tk'}" x1="${50 + r1 * Math.sin(a)}" y1="${50 - r1 * Math.cos(a)}" x2="${50 + r2 * Math.sin(a)}" y2="${50 - r2 * Math.cos(a)}"/>`;
}).join('');
function flip(el, text) {
  if (el.dataset.v === text) return;
  const prev = el.dataset.v || ''; el.dataset.v = text;
  if (prev.length !== text.length || el.children.length !== text.length) {
    el.innerHTML = [...text].map((c) => (c === ':' ? '<b class="fsep">:</b>' : `<span class="ft">${esc(c)}</span>`)).join('');
    return;
  }
  [...text].forEach((c, i) => {
    if (c === prev[i] || c === ':') return;
    const t = el.children[i]; t.textContent = c;
    if (!REDUCED) t.animate([{ transform: 'perspective(200px) rotateX(-90deg)', filter: 'brightness(.6)' }, { transform: 'none', filter: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.7,.3,1.2)' });
  });
}
const tzShort = Intl.DateTimeFormat(undefined, { timeZoneName: 'short' }).formatToParts(new Date()).find((p) => p.type === 'timeZoneName')?.value || '';
/* ---------- Micro-interaction: rolling digits ---------- */
// Each character sits in its own slot; when it changes, the old glyph rolls up and the new one rolls in.
function roll(el, text) {
  if (el.dataset.v === text) return;
  const prev = el.dataset.v || '';
  el.dataset.v = text;
  const slot = (c) => `<span class="dg${c === ':' ? ' colon' : ''}"><span>${esc(c)}</span></span>`;
  if (REDUCED || prev.length !== text.length || el.children.length !== text.length) {
    el.innerHTML = [...text].map(slot).join('');
    return;
  }
  [...text].forEach((c, i) => {
    if (c === prev[i]) return;
    const box = el.children[i], old = box.lastElementChild;
    const nw = document.createElement('span'); nw.textContent = c; box.appendChild(nw);
    const o = { duration: 320, easing: 'cubic-bezier(.3,.7,.2,1)' };
    old.animate([{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(-60%)', opacity: 0 }], o).onfinish = () => old.remove();
    nw.animate([{ transform: 'translateY(60%)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], o);
  });
}

/* ---------- Micro-interaction: sliding highlight in segmented toggles ---------- */
function segInd(seg) {
  if (!seg) return;
  let ind = seg.querySelector('.seg-ind');
  if (!ind) { ind = document.createElement('span'); ind.className = 'seg-ind'; seg.prepend(ind); }
  const a = seg.querySelector('button.active'); if (!a) return;
  ind.style.left = a.offsetLeft + 'px'; ind.style.width = a.offsetWidth + 'px';
}
const segIndAll = () => $$('.board > .card:not(.ghost) .seg').forEach(segInd);
addEventListener('resize', segIndAll);

let zonesDirty = true;
function renderTime(d) {
  const p = P(), style = p.clock;
  const parts = Object.fromEntries(new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: h12() })
    .formatToParts(d).map((x) => [x.type, x.value]));
  const hm = `${parts.hour}:${parts.minute}`;
  $('[data-card="time"]').classList.toggle('no-sec', !p.seconds);
  if (style === 'analog') {
    const s = d.getSeconds(), m = d.getMinutes() + s / 60, h = (d.getHours() % 12) + m / 60;
    $('#hHand').style.transform = `rotate(${h * 30}deg)`;
    $('#mHand').style.transform = `rotate(${m * 6}deg)`;
    $('#sHand').style.transform = `rotate(${s * 6}deg)`;
  } else if (style === 'flip') {
    flip($('#tFlip'), p.seconds ? `${hm}:${parts.second}` : hm);
  } else if (style === 'words') {
    const [w, when] = timeInWords(d);
    if ($('#tWords').dataset.v !== w) { $('#tWords').dataset.v = w; $('#tWords').innerHTML = `${esc(w)}<small>${when}</small>`; }
  } else {
    roll($('#tHM'), hm);
    roll($('#tS'), parts.second);
  }
  $('#tAP').textContent = parts.dayPeriod || '24h';
  if (!$('#tzName').dataset.wx) $('#tzName').textContent = tzShort;   // extras.js puts the weather here when a city is set
  $('#tDate').textContent = `${d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} · W${isoWeek(d)}`;
  const mid = new Date(d); mid.setHours(0, 0, 0, 0);
  const pct = (d - mid) / DAY, left = DAY - (d - mid);
  $('#dayBar').style.width = (pct * 100).toFixed(2) + '%';
  $('#dayPct').textContent = `Day ${Math.floor(pct * 100)}%`;
  $('#dayLeft').textContent = `${Math.floor(left / 36e5)}h ${Math.floor((left % 36e5) / 6e4)}m to midnight`;
  if (d.getSeconds() === 0 || zonesDirty) {
    zonesDirty = false;
    const localDay = d.toLocaleDateString('en-CA');
    $('#zones').innerHTML = zones().map(([label, tz]) => {
      const t = d.toLocaleTimeString(undefined, { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: h12() });
      const h = +d.toLocaleString('en-GB', { timeZone: tz, hour: '2-digit', hour12: false });
      const day = d.toLocaleDateString('en-CA', { timeZone: tz });
      // Two lines per city. Only say the day when it differs from yours.
      const rel = day < localDay ? '−1 day' : day > localDay ? '+1 day' : '';
      return `<li title="${esc(label)}: ${day < localDay ? 'yesterday' : day > localDay ? 'tomorrow' : 'today'}"><span class="z"><i class="${h >= 7 && h < 19 ? 'day' : ''}"></i>${esc(label)}</span><b>${t}${rel ? `<small>${rel}</small>` : ''}</b></li>`;
    }).join('');
  }
}
function tick() {
  const d = new Date();
  $('#heroDate').textContent = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  renderTime(d);
  const g = greetingFor(d.getHours());
  if ($('#greeting').dataset.text !== g) { $('#greeting').dataset.text = g; encrypt($('#greeting'), g, 900); }
  renderFocus();
}
const nameEl = $('#name');
nameEl.contentEditable = 'plaintext-only'; nameEl.spellcheck = false; nameEl.title = 'Click to set your name';
nameEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); nameEl.blur(); } });
nameEl.addEventListener('blur', () => store.set({ name: nameEl.textContent.trim() || '' }));
squiggle(nameEl);

/* ---------- User content from Customize: quick links, focus presets, search engine ---------- */
const safeUrl = (u) => { try { const x = new URL(/^[a-z]+:\/\//i.test(u) ? u : 'https://' + u); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; } };
function renderQuick() {
  $('#quick').innerHTML = (P().quick || []).slice(0, 4).map((q) => {
    const u = safeUrl(q.url); if (!u) return '';
    return `<a class="qa fx" href="${esc(u)}"><img src="${fav(u)}" alt="">${esc(q.name || cleanName('', u))}</a>`;
  }).join('');
}
function renderPresets() {
  const list = (P().focus || [25, 50, 90, 5]).map((n) => Math.min(240, Math.max(1, Math.round(+n) || 25))).slice(0, 4);
  if (!list.includes(S.focusPreset)) S.focusPreset = list[0];
  $('#focusPresets').style.gridTemplateColumns = `repeat(${list.length}, 1fr)`;
  $('#focusPresets').innerHTML = list.map((m) => `<button class="${m === S.focusPreset ? 'active' : ''}" data-m="${m}">${String(m).padStart(2, '0')}</button>`).join('');
  requestAnimationFrame(() => segInd($('#focusPresets')));
}
const ENGINES = {
  google: ['Google', 'https://www.google.com/search?q='], ddg: ['DuckDuckGo', 'https://duckduckgo.com/?q='],
  bing: ['Bing', 'https://www.bing.com/search?q='], brave: ['Brave', 'https://search.brave.com/search?q='],
  perplexity: ['Perplexity', 'https://www.perplexity.ai/search?q='], chatgpt: ['ChatGPT', 'https://chatgpt.com/?q='],
  youtube: ['YouTube', 'https://www.youtube.com/results?search_query='],
};
function webSearch(q) {
  const e = ENGINES[P().engine];
  if (e) location.href = e[1] + encodeURIComponent(q);
  else chrome.search.query({ text: q, disposition: 'CURRENT_TAB' });
}
const engineName = () => ENGINES[P().engine]?.[0] || 'the web';

/* ---------- Signed-in Google account (shown under the date, with a quiet copy button) ---------- */
// chrome.identity only reads the email Chrome already knows; nothing is fetched or sent anywhere.
let myEmail = '';
async function loadEmail() {
  try { myEmail = (await chrome.identity?.getProfileUserInfo({ accountStatus: 'ANY' }))?.email || ''; } catch { myEmail = ''; }
  renderEmail();
}
function renderEmail() {
  const show = !!myEmail && P().showEmail !== false;
  $('#who').hidden = !show;
  if (!show) return;
  $('#whoAv').textContent = myEmail[0].toUpperCase();
  $('#whoMail').textContent = myEmail;
  $('#whoMail').href = 'https://mail.google.com/mail/?authuser=' + encodeURIComponent(myEmail);
}
const COPY_ICON = $('#whoCopy').innerHTML;
const TICK_ICON = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
$('#whoCopy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(myEmail); } catch { toast('Could not copy'); return; }
  const b = $('#whoCopy'); b.innerHTML = TICK_ICON; b.classList.add('done');
  toast('Email copied');
  clearTimeout(b.t); b.t = setTimeout(() => { b.innerHTML = COPY_ICON; b.classList.remove('done'); }, 1400);
});

function renderSummary() {
  const open = S.todos.filter((t) => !t.done).length;
  const dupes = dupeGroups().reduce((n, g) => n + g.length - 1, 0);
  const parts = [
    [S.tabs.length, 'tabs open'], [dupes, dupes === 1 ? 'duplicate' : 'duplicates'],
    [open, 'tasks open'], [S.focusLog[todayKey()] || 0, 'min focused'], [brief.length, 'in brief'],
  ];
  $('#summary').innerHTML = parts.map(([n, l]) => `<span><b>${n}</b> ${l}</span>`).join('<span>/</span>');
}
function countUp(el, to) {
  const from = +el.textContent || 0, t0 = performance.now();
  const step = (t) => { const k = Math.min(1, (t - t0) / 800), e = 1 - (1 - k) ** 3; el.textContent = Math.round(from + (to - from) * e); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

/* ============================== Tabs ============================== */
async function loadTabs() {
  if (!has('tabs')) return;
  S.tabs = (await chrome.tabs.query({})).filter((t) => isWeb(t.url));
  S.groups = new Map((await chrome.tabGroups?.query({}).catch(() => []) || []).map((g) => [g.id, g]));
  if (S.winId === undefined) { try { S.winId = (await chrome.windows.getCurrent()).id; } catch { S.winId = null; } }
  renderTabs(); renderDock(); renderSummary(); renderResume(); renderWs();
  countUp($('#kTabs'), S.tabs.length);
}
const dupeGroups = () => {
  const m = new Map();
  for (const t of S.tabs) { const k = t.url.split('#')[0]; m.set(k, [...(m.get(k) || []), t]); }
  return [...m.values()].filter((g) => g.length > 1);
};
async function switchTo(tab) { await chrome.tabs.update(tab.id, { active: true }); await chrome.windows.update(tab.windowId, { focused: true }); }
function renderTabs() {
  const dupeIds = new Set(dupeGroups().flatMap((g) => g.slice(1).map((t) => t.id)));
  $('#closeDupesBtn').hidden = !dupeIds.size;
  $('#segOpen').textContent = `Open ${S.tabs.length}`;
  segInd($('#tabsSeg'));
  if ($('[data-card="tabs"]').dataset.view !== 'open') $('#closeDupesBtn').hidden = true;
  const list = [...S.tabs].sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0));
  const row = (t) => `
    <li class="${t.discarded ? 'asleep' : ''}">
      <button class="row-btn" data-switch="${t.id}">${fi(t.url)}
        <span class="t-main"><span class="t-title">${esc(t.title || host(t.url))}</span>
        <span class="t-sub">${esc(host(t.url))}${t.lastAccessed ? ' · ' + ago(t.lastAccessed) : ''}</span></span></button>
      ${t.discarded ? '<span class="badge zz" title="Asleep: uses no memory. Click to wake.">zz</span>' : ''}
      ${dupeIds.has(t.id) ? '<span class="badge">dupe</span>' : ''}
      <button class="mini-x" data-later="${t.id}" title="Save for later and close" aria-label="Save for later">${ICON_LATER}</button>
      <button class="mini-x" data-close="${t.id}" title="Close tab" aria-label="Close tab">✕</button>
    </li>`;
  // Tabs in Chrome tab groups are listed under their group, with one click to close the whole group.
  const grouped = new Map(), loose = [];
  for (const t of list) (t.groupId > -1 ? (grouped.get(t.groupId) || grouped.set(t.groupId, []).get(t.groupId)).push(t) : loose.push(t));
  let html = loose.map(row).join('');
  for (const [gid, tabs] of grouped) {
    const g = S.groups?.get(gid) || {};
    html += `<li class="grp" style="--gc:${GROUP_COLORS[g.color] || 'var(--muted)'}"><i></i><b>${esc(g.title || 'Group')}</b><small>${tabs.length} tab${tabs.length > 1 ? 's' : ''}</small>
      <button class="btn sm" data-closegroup="${gid}">Close group</button></li>` + tabs.map(row).join('');
  }
  $('#tabsList').innerHTML = html || `<p class="empty">${NEEDS_RELOAD ? 'Click “Apply update” in the Daily brief to enable tab features.' : 'No web tabs open.'}</p>`;
  const asleep = S.tabs.filter((t) => t.discarded).length;
  $('#sleepBtn').classList.toggle('on', asleep > 0);
  $('#sleepBtn').title = asleep ? `${asleep} tab${asleep > 1 ? 's' : ''} asleep · click to put the rest of your inactive tabs to sleep` : 'Put inactive tabs to sleep (frees memory)';
}
const ICON_LATER = '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path d="M6 3h12v18l-6-4.5L6 21z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
const GROUP_COLORS = { grey: '#8a8a8a', blue: '#2f6bff', red: '#e5484d', yellow: '#f2b01e', green: '#23945a', pink: '#e5396f', purple: '#7c4dff', cyan: '#0d9a9a', orange: '#ff5b1f' };
const CAT_GROUP = { Work: 'orange', Dev: 'blue', AI: 'purple', University: 'green', Google: 'cyan', Social: 'pink', Other: 'grey' };

/* ---------- Group tabs by type (Chrome tab groups) ---------- */
async function groupTabs() {
  if (!chrome.tabGroups) { toast('Apply the update first (see Daily brief)'); return; }
  const tabs = (await chrome.tabs.query({})).filter((t) => isWeb(t.url) && !t.pinned && t.groupId === -1);
  const buckets = new Map();
  for (const t of tabs) { const k = t.windowId + '|' + categorize(t.url, t.title); (buckets.get(k) || buckets.set(k, []).get(k)).push(t.id); }
  const made = [];
  for (const [k, ids] of buckets) {
    if (ids.length < 2) continue;                       // a group of one isn't a group
    const [windowId, cat] = k.split('|');
    const gid = await chrome.tabs.group({ tabIds: ids, createProperties: { windowId: +windowId } });
    await chrome.tabGroups.update(gid, { title: cat, color: CAT_GROUP[cat] || 'grey' });
    made.push(...ids);
  }
  if (!made.length) { toast('Nothing to group: need 2+ tabs of the same type'); return; }
  toast(`Grouped ${made.length} tabs`, { label: 'Undo', run: () => chrome.tabs.ungroup(made) });
  refreshTabsSoon();
}
$('#groupBtn').addEventListener('click', groupTabs);
$('#sleepBtn').addEventListener('click', async () => {
  const r = await chrome.runtime.sendMessage({ type: 'sleepNow' }).catch(() => null);
  toast(r?.n ? `${r.n} tab${r.n > 1 ? 's' : ''} asleep · they wake when you open them` : 'No inactive tabs to put to sleep');
  refreshTabsSoon();
});

/* ---------- Later (reading list) ---------- */
function renderLater() {
  const n = S.later.length;
  $('#segLater').textContent = n ? `Later ${n}` : 'Later';
  segInd($('#tabsSeg'));
  $('#laterList').innerHTML = S.later.map((r, i) => `
    <li><button class="row-btn" data-read="${i}">${fi(r.url)}
      <span class="t-main"><span class="t-title">${esc(r.title || host(r.url))}</span><span class="t-sub">${esc(host(r.url))} · saved ${ago(r.added)} ago</span></span></button>
      <button class="mini-x" data-unlater="${i}" title="Remove" aria-label="Remove">✕</button></li>`).join('')
    || '<p class="empty">Nothing saved. Use the bookmark icon on any open tab to read it later.</p>';
}
const saveLater = () => { store.set({ later: S.later }); renderLater(); };
async function readLater(tab) {
  S.later = S.later.filter((r) => r.url !== tab.url);
  S.later.unshift({ url: tab.url, title: tab.title, added: Date.now() });
  saveLater();
  await chrome.tabs.remove(tab.id).catch(() => {});
  toast('Saved for later', { label: 'Undo', run: () => { S.later = S.later.filter((r) => r.url !== tab.url); saveLater(); chrome.tabs.create({ url: tab.url, active: false }); } });
}
$('#laterList').addEventListener('click', (e) => {
  const x = e.target.closest('[data-unlater]');
  if (x) { const [r] = S.later.splice(+x.dataset.unlater, 1); saveLater(); toast('Removed', { label: 'Undo', run: () => { S.later.splice(+x.dataset.unlater, 0, r); saveLater(); } }); return; }
  const o = e.target.closest('[data-read]'); if (!o) return;
  const [r] = S.later.splice(+o.dataset.read, 1); saveLater();
  e.ctrlKey || e.metaKey ? chrome.tabs.create({ url: r.url, active: false }) : (location.href = r.url);
});
// Resume: the tabs you were in most recently, one click to jump back.
function renderResume() {
  const recent = [...S.tabs].filter((t) => !t.active).sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0)).slice(0, 5);
  $('#resume').innerHTML = recent.map((t) => `
    <button class="qa fx" data-switch="${t.id}" title="${esc(t.title)}">${fi(t.url, 'sm')}
      <span>${esc(cleanName(t.title, t.url))}</span>${t.lastAccessed ? `<small>${ago(t.lastAccessed)}</small>` : ''}</button>`).join('')
    || '<span class="muted">Your recent tabs will show up here.</span>';
}
$('#resume').addEventListener('click', (e) => {
  const b = e.target.closest('[data-switch]'); if (!b) return;
  const t = S.tabs.find((x) => x.id === +b.dataset.switch); if (t) switchTo(t);
});
$('#tabsList').addEventListener('click', async (e) => {
  const sw = e.target.closest('[data-switch]'), cl = e.target.closest('[data-close]'), lt = e.target.closest('[data-later]'), cg = e.target.closest('[data-closegroup]');
  if (cl) { cl.closest('li').classList.add('leaving'); await chrome.tabs.remove(+cl.dataset.close).catch(() => {}); }
  else if (lt) { const t = S.tabs.find((x) => x.id === +lt.dataset.later); if (t) { lt.closest('li').classList.add('leaving'); readLater(t); } }
  else if (cg) {
    const ids = S.tabs.filter((t) => t.groupId === +cg.dataset.closegroup).map((t) => t.id);
    await chrome.tabs.remove(ids).catch(() => {});
    toast(`Closed ${ids.length} tabs`, { label: 'Undo', run: async () => { for (let i = 0; i < ids.length; i++) await chrome.sessions.restore().catch(() => {}); } });
  }
  else if (sw) { const t = S.tabs.find((x) => x.id === +sw.dataset.switch); if (t) switchTo(t); }
});
async function closeDupes() {
  const ids = dupeGroups().flatMap((g) => g.slice(1).map((t) => t.id));
  if (!ids.length) return 0;
  await chrome.tabs.remove(ids);
  toast(`Closed ${ids.length} duplicate tab${ids.length > 1 ? 's' : ''}`, { label: 'Undo', run: () => chrome.sessions.restore() });
  return ids.length;
}
$('#closeDupesBtn').addEventListener('click', (e) => { burst(e.clientX, e.clientY); closeDupes(); });
let tabsTimer;
const refreshTabsSoon = () => { clearTimeout(tabsTimer); tabsTimer = setTimeout(() => { loadTabs(); buildBrief(); }, 250); };
if (has('tabs')) ['onCreated', 'onRemoved', 'onUpdated', 'onActivated', 'onReplaced'].forEach((ev) => chrome.tabs[ev]?.addListener(refreshTabsSoon));
if (chrome.tabGroups) ['onCreated', 'onRemoved', 'onUpdated'].forEach((ev) => chrome.tabGroups[ev].addListener(refreshTabsSoon));

/* ============================== Floating dock ============================== */
const ICONS = {
  add: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M12 5v14M5 12h14"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M4 20h4L19 9l-4-4L4 16v4z"/></svg>',
  cmd: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="m21 21-4.3-4.3M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z"/></svg>',
};
function openTabFor(url) {
  if (!S.tabs.length) return null;
  const k = toolKey(url);
  return S.tabs.filter((t) => toolKey(t.url) === k).sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0))[0];
}
function renderDock() {
  const dock = $('#dock');
  dock.classList.toggle('editing', S.editing);
  dock.innerHTML = S.tools.map((t, i) => {
    const live = openTabFor(t.url);
    return `<a class="dock-item tool" href="${esc(t.url)}" data-i="${i}" draggable="${S.editing}" style="--c:${CATS[t.cat] || CATS.Other}" aria-label="${esc(t.name)}">
      <img src="${fav(t.url, 64)}" alt=""><span class="cat-dot"></span>
      ${live ? '<i class="live"></i>' : ''}<button class="x" data-del="${i}" aria-label="Remove ${esc(t.name)}">×</button></a>`;
  }).join('') + `<span class="dock-sep"></span>
    <button class="dock-item util" data-act="add" aria-label="Add tool">${ICONS.add}</button>
    <button class="dock-item util edit" data-act="edit" aria-label="${S.editing ? 'Done editing' : 'Edit dock'}">${ICONS.edit}</button>
    <button class="dock-item util" data-act="cmd" aria-label="Command palette">${ICONS.cmd}</button>`;
}
// Magnification: items near the cursor grow, like the macOS dock.
const BASE = 46, MAXS = 74, RANGE = 150;
// At most one update per frame: mice fire mousemove far more often than the screen refreshes,
// and each update resizes icons and re-blurs the glass dock. Read every rect first, then write.
let dockX = null, dockRaf = 0;
$('#dock').addEventListener('mousemove', (e) => {
  if (S.editing || REDUCED || innerWidth < 1100) return;   // small screens: the dock scrolls instead
  dockX = e.clientX;
  dockRaf ||= requestAnimationFrame(() => {
    dockRaf = 0; if (dockX === null) return;
    const items = $$('.dock-item', $('#dock')), z = Z();
    const sizes = items.map((it) => {
      const r = it.getBoundingClientRect(), d = Math.abs(dockX - (r.left + r.width / 2)) / z;
      return BASE + (MAXS - BASE) * Math.max(0, Math.cos(Math.min(d / RANGE, 1) * Math.PI / 2));
    });
    items.forEach((it, i) => it.style.setProperty('--s', sizes[i].toFixed(1) + 'px'));
  });
});
$('#dock').addEventListener('mouseleave', () => { dockX = null; $$('.dock-item', $('#dock')).forEach((it) => it.style.removeProperty('--s')); });
function launchTool(t, e) {
  if (e && (e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1)) return false;
  const live = openTabFor(t.url);
  if (live) switchTo(live); else location.href = t.url;
  return true;
}
$('#dock').addEventListener('click', (e) => {
  const act = e.target.closest('[data-act]');
  if (act) {
    if (act.dataset.act === 'add') openModal();
    if (act.dataset.act === 'cmd') openPalette();
    if (act.dataset.act === 'edit') { S.editing = !S.editing; renderDock(); if (S.editing) toast('Drag icons to reorder · × removes'); }
    return;
  }
  const del = e.target.closest('[data-del]');
  if (del) {
    e.preventDefault();
    const i = +del.dataset.del, [removed] = S.tools.splice(i, 1);
    saveTools();
    toast(`Removed ${removed.name}`, { label: 'Undo', run: () => { S.tools.splice(i, 0, removed); saveTools(); } });
    return;
  }
  const a = e.target.closest('.dock-item.tool'); if (!a) return;
  if (S.editing) { e.preventDefault(); return; }
  // macOS-style launch bounce
  if (!REDUCED) { a.classList.remove('launch'); void a.offsetWidth; a.classList.add('launch'); a.addEventListener('animationend', () => a.classList.remove('launch'), { once: true }); }
  if (launchTool(S.tools[+a.dataset.i], e)) e.preventDefault();
});
let dragFrom = null;
$('#dock').addEventListener('dragstart', (e) => { const a = e.target.closest('.dock-item.tool'); if (a) dragFrom = +a.dataset.i; });
$('#dock').addEventListener('dragover', (e) => {
  const a = e.target.closest('.dock-item.tool'); if (!a || dragFrom === null) return;
  e.preventDefault(); $$('.drag-over').forEach((x) => x.classList.remove('drag-over')); a.classList.add('drag-over');
});
$('#dock').addEventListener('drop', (e) => {
  const a = e.target.closest('.dock-item.tool'); if (!a || dragFrom === null) return;
  e.preventDefault(); const [m] = S.tools.splice(dragFrom, 1); S.tools.splice(+a.dataset.i, 0, m); dragFrom = null; saveTools();
});
const saveTools = () => { store.set({ tools: S.tools }); renderDock(); };
function addTool(name, url, cat) {
  if (!/^[a-z]+:\/\//i.test(url)) url = 'https://' + url;
  if (S.tools.some((t) => toolKey(t.url) === toolKey(url))) { toast('Already in your dock'); return false; }
  name = name || cleanName('', url);
  S.tools.push({ name, url, cat: cat || categorize(url, name) });
  saveTools(); return true;
}

/* ============================== Animated modal ============================== */
const modal = $('#modal');
$('#tCat').innerHTML = Object.keys(CATS).map((c) => `<option>${c}</option>`).join('');
function modalTiles(url) {
  const urls = url ? [url] : S.tools.slice(0, 3).map((t) => t.url);
  $('#modalTiles').innerHTML = urls.map((u) => `<span class="tile"><img src="${fav(u, 64)}" alt=""></span>`).join('');
}
function openModal(url = '', name = '') {
  $('#toolForm').reset(); $('#tUrl').value = url; $('#tName').value = name;
  $('#tCat').value = categorize(url, name); modalTiles(url);
  modal.classList.add('show'); modal.setAttribute('aria-hidden', 'false');
  setTimeout(() => $('#tUrl').focus(), 80);
}
function closeModal() { modal.classList.remove('show'); modal.setAttribute('aria-hidden', 'true'); }
const normUrl = (v) => (/^[a-z]+:\/\//i.test(v) ? v : 'https://' + v);
let tileTimer;
$('#tUrl').addEventListener('input', (e) => {
  const v = e.target.value.trim();
  $('#tCat').value = categorize(v, $('#tName').value);
  $('#tName').placeholder = v ? cleanName('', normUrl(v)) : 'Auto from the URL';
  clearTimeout(tileTimer); tileTimer = setTimeout(() => v.includes('.') && modalTiles(normUrl(v)), 350);
});
$('#toolForm').addEventListener('submit', (e) => {
  e.preventDefault();
  if (addTool($('#tName').value.trim(), $('#tUrl').value.trim(), $('#tCat').value)) { closeModal(); toast('Added to your dock'); }
});
$('#modalCancel').addEventListener('click', closeModal);
modal.addEventListener('mousedown', (e) => { if (e.target === modal) closeModal(); });

/* ============================== Expandable cards ============================== */
// Once a card has played its entrance, it must never replay it (that caused the flash on close).
$$('.board > .card').forEach((c) => c.addEventListener('animationend', (e) => { if (e.target === c) c.classList.add('settled'); }));
let expanded = null, animating = false;
function expandCard(card) {
  if (expanded || animating) return;
  card.classList.add('settled');
  const r = card.getBoundingClientRect();
  // A static, dimmed copy holds the slot so the grid never shows a hole.
  const ph = card.cloneNode(true);
  ph.classList.add('ghost', 'settled'); ph.setAttribute('inert', ''); ph.setAttribute('aria-hidden', 'true');
  $$('[id]', ph).forEach((el) => el.removeAttribute('id'));
  const ta = $('textarea', card); if (ta) $('textarea', ph).value = ta.value;
  card.after(ph);
  const z = Z(), vw = innerWidth / z, vh = innerHeight / z;
  Object.assign(card.style, { top: r.top / z + 'px', left: r.left / z + 'px', width: r.width / z + 'px', height: r.height / z + 'px' });
  card.classList.add('floating');
  card.getBoundingClientRect(); // commit start frame
  const w = Math.min(860, vw * .9), h = Math.min(640, vh * .82);
  Object.assign(card.style, { top: (vh - h) / 2 + 'px', left: (vw - w) / 2 + 'px', width: w + 'px', height: h + 'px' });
  card.classList.add('expanded');
  $('#scrim').classList.add('show');
  // The genie on close is drawn from a snapshot of the card, taken now (in idle time) while it sits
  // open, so closing has no setup cost. One canvas, so it runs on slower laptops too.
  const strips = REDUCED ? null : new GenieShot(card, { top: (vh - h) / 2, left: (vw - w) / 2, width: w, height: h });
  expanded = { card, ph, strips };
}
// Genie, the way macOS does it. Phase 1 stretches the bottom down to the dock while the sides curve
// into a funnel; phase 2 slides the content down through it and into the dock. funnel() describes
// that shape; GenieShot (below) paints the card into it row by row.
const smooth = (x) => x * x * (3 - 2 * x);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
// matrix3d taking the rect [0,w]×[y0,y0+hb] onto quad p0 p1 p2 p3 (TL, TR, BR, BL). Heckbert's square→quad.
function quadMatrix(w, y0, hb, [x0, Y0], [x1, Y1], [x2, Y2], [x3, Y3]) {
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = Y1 - Y2, dy2 = Y3 - Y2, dy3 = Y0 - Y1 + Y2 - Y3;
  const den = dx1 * dy2 - dx2 * dy1 || 1e-9;
  const g = (dx3 * dy2 - dx2 * dy3) / den, h = (dx1 * dy3 - dx3 * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, c = x0, d = Y1 - Y0 + g * Y1, e = Y3 - Y0 + h * Y3, f = Y0;
  // compose with (x, y) → (x / w, (y − y0) / hb)
  const m = [[a / w, b / hb, c - b * y0 / hb], [d / w, e / hb, f - e * y0 / hb], [g / w, h / hb, 1 - h * y0 / hb]];
  return `matrix3d(${m[0][0]},${m[1][0]},0,${m[2][0]},${m[0][1]},${m[1][1]},0,${m[2][1]},0,0,1,0,${m[0][2]},${m[1][2]},0,${m[2][2]})`;
}
// The funnel for a card at screen rect r: screen Y of source row y at progress p, and the funnel's
// left/right edges at screen Y.
function funnel(r) {
  const z = Z(), dk = $('#dock').getBoundingClientRect();
  const L = r.left, T = r.top, W = r.width, H = r.height, R = L + W, B = T + H;
  const tx = dk.left + dk.width / 2, ty = dk.top + dk.height * .45, tw = 34 * z;   // the slot it drains into
  const shape = (p) => {
    const c = smooth(clamp01(p / .42));                 // funnel forms
    const q = clamp01((p - .28) / .72) ** 2;            // content slides in, accelerating
    const span = (B + (ty - B) * c) - T;                 // window stretches toward the dock
    const top = T + q * (ty - T + 2);
    const Y = (y) => Math.min(ty, top + y * span / H);
    const edge = (Y) => {
      const f = smooth(smooth(clamp01((Y - T) / (ty - T)))) * c;   // S-curve: wide on top, pinches fast, long neck
      return [L + (tx - tw / 2 - L) * f, R + (tx + tw / 2 - R) * f];
    };
    return { Y, edge, top, span };
  };
  return { z, L, T, W, H, ty, shape };
}
const genieEase = (t) => .3 * t + .7 * t * t;          // eases in, pulled faster as it nears the dock
const genieFade = (t) => (t < .82 ? 1 : 1 - (t - .82) / .18);   // the last sliver dissolves into the dock icon

// Light genie (slow devices, or when the strips aren't ready): the card itself is mapped onto the
// funnel's outline with one perspective transform. No copies, no layout, no repaint: frames are
// computed up front and run as a Web Animation on the compositor thread.
function genieFlat(card, done) {
  const { z, L, T, W, H, ty, shape } = funnel(card.getBoundingClientRect());
  const D = document.documentElement.classList.contains('lite') ? 440 : 500, K = 30;
  const P = (X, Yv) => [(X - L) / z, (Yv - T) / z];
  const frames = [];
  for (let k = 0; k <= K; k++) {
    const t = k / K, { Y, edge } = shape(genieEase(t));
    const Y0 = Math.min(Y(0), ty - .6), Y1 = Math.max(Y0 + .6, Y(H));   // never fully flat
    const [l0, r0] = edge(Y0);
    let [l1, r1] = edge(Y1);
    // One perspective map foreshortens hard when the bottom is much narrower than the top (the header
    // balloons, rows crush into the neck). Keep the bottom at least ~45% of the top so it reads as the
    // card pouring in, then both edges shrink into the dock together.
    const bw = Math.max(r1 - l1, .45 * (r0 - l0)), bc = (l1 + r1) / 2;
    l1 = bc - bw / 2; r1 = bc + bw / 2;
    frames.push({
      offset: t,
      transform: quadMatrix(W / z, 0, H / z, P(l0, Y0), P(r0, Y0), P(r1, Y1), P(l1, Y1)),
      opacity: genieFade(t),
    });
  }
  card.classList.add('genie');
  card.style.transformOrigin = '0 0';
  const anim = card.animate(frames, { duration: D, easing: 'linear', fill: 'forwards' });
  anim.onfinish = () => { done(); anim.cancel(); };
}

// The genie, drawn the way macOS draws it: a picture of the card is warped one screen row at a time.
// Each row of the funnel takes its row of the card and squeezes it between the funnel's edges at that
// height, so the content bends smoothly into the dock with no seams and no ghosting. The picture is a
// snapshot of the card (its DOM and the page's CSS rendered through an SVG image), taken in idle time
// while the card sits open and refreshed when its content changes. Closing then only paints a canvas.
// If the snapshot isn't ready (or can't be made), the light genie runs instead, so closing never waits.
const idle = window.requestIdleCallback || ((fn) => setTimeout(() => fn({ timeRemaining: () => 8 }), 30));
let SNAP_CSS = null;
// The stylesheets' own source text. (Re-serialized CSSOM rules won't do: a shorthand that uses var(),
// like `font: 13.5px var(--sans)`, comes back as empty longhands and the snapshot loses its fonts.)
async function snapCss() {
  if (SNAP_CSS != null) return SNAP_CSS;
  let t = '';
  for (const el of $$('link[rel="stylesheet"], style')) {
    try { t += (el.tagName === 'STYLE' ? el.textContent : await (await fetch(el.href)).text()) + '\n'; } catch { /* unreachable sheet */ }
  }
  // Inside the snapshot there is no html/body: point those selectors at the wrapper divs.
  t = t.replace(/:root/g, '.snap-root')
    .replace(/(^|[\s,>+~(}])html(?=[\s.,:[>{#)])/g, '$1.snap-root')
    .replace(/(^|[\s,>+~(}])body(?=[\s.,:[>{#)])/g, '$1.snap-body');
  return (SNAP_CSS = t.replace(/&/g, '&amp;').replace(/</g, '&lt;'));
}
const imgCache = new Map();
function imgData(im) {
  const key = im.currentSrc || im.src;
  if (imgCache.has(key)) return imgCache.get(key);
  if (!im.complete || !im.naturalWidth) return null;
  let url = null;
  try { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d').drawImage(im, 0, 0); url = c.toDataURL(); } catch { /* cross-origin */ }
  imgCache.set(key, url);
  return url;
}
const escAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
async function snapshotCard(card, w, h) {
  const c = card.cloneNode(true), src = [card, ...$$('*', card)], dst = [c, ...$$('*', c)];
  src.forEach((s, i) => {                       // live state that cloning and serializing can't see
    const d = dst[i];
    if (s.tagName === 'TEXTAREA') d.textContent = s.value;
    else if (s.tagName === 'INPUT') {
      if (s.type === 'checkbox' || s.type === 'radio') s.checked ? d.setAttribute('checked', '') : d.removeAttribute('checked');
      else d.setAttribute('value', s.value);
    } else if (s.tagName === 'IMG') {
      const u = imgData(s); d.removeAttribute('loading'); d.removeAttribute('srcset');
      u ? d.setAttribute('src', u) : d.removeAttribute('src');
    } else if (s.tagName === 'CANVAS' && s.width) {
      try { const im = document.createElement('img'); im.src = s.toDataURL(); im.className = s.className; im.style.cssText = s.style.cssText;
        im.style.width = s.offsetWidth + 'px'; im.style.height = s.offsetHeight + 'px'; d.replaceWith(im); } catch { /* tainted */ }
    }
    if (i && (s.scrollTop || s.scrollLeft)) {   // keep scrolled lists where they are
      d.style.overflow = 'hidden';
      [...d.children].forEach((k) => { k.style.translate = `${-s.scrollLeft}px ${-s.scrollTop}px`; });
    }
  });
  c.classList.remove('floating'); c.classList.add('genie', 'settled');
  c.style.cssText = `position:relative;top:0;left:0;margin:0;width:${w}px;height:${h}px;transform:none;visibility:visible;animation:none;transition:none`;
  const html = document.documentElement, body = document.body, cs = getComputedStyle(html);
  let vars = '';
  for (const p of cs) if (p.startsWith('--')) vars += `${p}:${cs.getPropertyValue(p)};`;
  const attrs = (el) => [...el.attributes].filter((a) => a.name !== 'style' && a.name !== 'class').map((a) => `${a.name}="${escAttr(a.value)}"`).join(' ');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject x="0" y="0" width="${w}" height="${h}">`
    + `<div xmlns="http://www.w3.org/1999/xhtml" class="snap-root ${escAttr(html.className)}" ${attrs(html)} style="${escAttr(vars)}">`
    + `<style>${await snapCss()}</style>`
    + `<div class="snap-body ${escAttr(body.className)}" ${attrs(body)} style="margin:0;padding:0;overflow:hidden;background:none;width:${w}px;height:${h}px">`
    + `<div class="board" style="display:block;margin:0;padding:0;gap:0;background:none;transform:none;width:${w}px;height:${h}px">`
    + new XMLSerializer().serializeToString(c)
    + '</div></div></div></foreignObject></svg>';
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode();
  // Rasterize at screen resolution so the warp stays sharp.
  const k = Z() * (devicePixelRatio || 1), out = document.createElement('canvas');
  out.width = Math.round(w * k); out.height = Math.round(h * k);
  const ctx = out.getContext('2d'); ctx.scale(k, k); ctx.drawImage(img, 0, 0, w, h);
  return out;
}

class GenieShot {
  constructor(card, rect) {
    this.card = card; this.rect = rect;           // the card's open position, in board pixels
    this.ready = false; this.gen = 0; this.src = null;
    // Live content (the clock, a running stopwatch, hover highlights) changes many times a second.
    // Those are soft changes: the snapshot already made stays usable and is refreshed in the background
    // at most about once a second. Scrolling or typing are hard changes: an old snapshot would show the
    // wrong content, so it isn't used until the new one lands (a few dozen ms later).
    this.mo = new MutationObserver(() => this.invalidate(false));
    this.mo.observe(card, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'data-view'] });
    this.onScroll = () => this.invalidate(true);
    card.addEventListener('scroll', this.onScroll, true);
    card.addEventListener('input', this.onScroll, true);
    this.timer = setTimeout(() => this.build(), 460);   // once the open animation has settled
  }
  invalidate(hard) {
    if (hard) { this.ready = false; this.gen++; clearTimeout(this.timer); this.timer = setTimeout(() => this.build(), 150); return; }
    if (!this.timer) this.timer = setTimeout(() => this.build(), 1000);   // throttle, not debounce
  }
  build() {
    this.timer = null;
    const gen = ++this.gen;
    idle(async () => {
      if (gen !== this.gen || this.dead) return;
      try {
        const src = await snapshotCard(this.card, this.rect.width, this.rect.height);
        if (gen !== this.gen || this.dead) return;
        this.src = src; this.ready = true;
      } catch { /* keep whatever was ready; the light genie covers the rest */ }
    }, { timeout: 300 });
  }
  // Play the genie from the card's current screen position. Returns false if not ready.
  play(done) {
    if (!this.ready || !this.src) return false;
    this.stop();
    const { H, ty, shape } = funnel(this.card.getBoundingClientRect());
    const z = Z(), dpr = devicePixelRatio || 1, vw = innerWidth, vh = innerHeight;
    const cv = document.createElement('canvas');
    cv.className = 'genie-canvas'; cv.width = Math.ceil(vw * dpr); cv.height = Math.ceil(vh * dpr);
    cv.style.width = vw / z + 'px'; cv.style.height = vh / z + 'px';   // the page is zoomed by z
    document.body.appendChild(cv); this.cv = cv;
    const ctx = cv.getContext('2d'), src = this.src, sw = src.width, perRow = src.height / H;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    const D = document.documentElement.classList.contains('lite') ? 500 : 580, t0 = performance.now(), step = 1 / Math.min(2, dpr);
    const draw = (t) => {
      const { edge, top, span } = shape(genieEase(t));
      ctx.clearRect(0, 0, vw, vh);
      ctx.globalAlpha = t < .9 ? 1 : 1 - (t - .9) / .1;   // the last sliver melts into the dock
      const y0 = Math.max(0, top), y1 = Math.min(ty, top + span, vh), k = H / span;   // card rows per screen row
      for (let Y = y0; Y < y1; Y += step) {
        const [l, r] = edge(Y + step / 2);
        ctx.drawImage(src, 0, (Y - top) * k * perRow, sw, Math.max(1, step * k * perRow), l, Y, r - l, step + .5);
      }
    };
    this.card.style.visibility = 'hidden';
    draw(0);
    const frame = (now) => {
      const t = Math.min(1, (now - t0) / D);
      draw(t);
      if (t < 1) { this.raf = requestAnimationFrame(frame); return; }
      done(); this.destroy();
    };
    this.raf = requestAnimationFrame(frame);
    return true;
  }
  stop() { this.gen++; clearTimeout(this.timer); this.timer = null; this.mo.disconnect(); this.card.removeEventListener('scroll', this.onScroll, true); this.card.removeEventListener('input', this.onScroll, true); }
  destroy() { this.dead = true; this.stop(); cancelAnimationFrame(this.raf); this.cv?.remove(); this.cv = null; this.src = null; }
}

function collapseCard() {
  if (!expanded || animating) return;
  const { card, ph, strips } = expanded; expanded = null; animating = true;
  // Fade only the dimming: re-blurring the whole screen every frame of the fade is what stutters.
  const scrim = $('#scrim'); scrim.classList.add('closing'); scrim.classList.remove('show');
  setTimeout(() => scrim.classList.remove('closing'), 400);
  ph.classList.add('back');
  const finish = () => {
    card.classList.remove('floating', 'expanded', 'genie');
    card.removeAttribute('style');
    ph.remove(); animating = false;
  };
  if (REDUCED) { strips?.destroy(); finish(); return; }
  const landed = () => {
    finish();
    $('#dock').animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-5px) scale(1.015)' }, { transform: 'translateY(0)' }],
      { duration: 260, easing: 'cubic-bezier(.34,1.5,.64,1)' });
  };
  if (!strips?.play(landed)) { strips?.destroy(); genieFlat(card, landed); }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('.exp'); if (!b) return;
  const card = b.closest('.card');
  card.classList.contains('expanded') ? collapseCard() : expandCard(card);
});
$('#scrim').addEventListener('click', collapseCard);

/* ============================== History ============================== */
async function loadHistory() {
  const now = Date.now();
  S.history = (await chrome.history.search({ text: '', startTime: now - 30 * DAY, maxResults: 5000 })).filter((i) => isWeb(i.url));
  const by = new Map();
  for (const it of S.history) {
    const k = toolKey(it.url);
    const c = by.get(k) || { key: k, url: it.url, title: it.title, visits: 0 };
    c.visits += it.visitCount || 1;
    if (it.url.length < c.url.length) { c.url = it.url; c.title = it.title || c.title; }
    by.set(k, c);
  }
  const top = [...by.values()].filter((s) => !isJunk(s.url)).sort((a, b) => b.visits - a.visits).slice(0, 25);
  const max = top[0]?.visits || 1;
  $('#freqCount').textContent = `${by.size} sites · 30d`;
  $('#frequent').innerHTML = top.map((s, i) => `
    <li>
      <span class="n">${String(i + 1).padStart(2, '0')}</span>
      ${fi(s.url)}
      <span class="nm"><a href="${esc(s.url)}" title="${esc(s.title || s.key)}">${esc(cleanName(s.title, s.url))}</a><small>${esc(s.key)} · ${s.visits} visits</small></span>
      <span class="meter"><b style="width:${Math.max(4, (s.visits / max) * 100)}%;animation-delay:${i * 40}ms"></b></span>
      <button class="pin" data-url="${esc(new URL(s.url).origin)}" data-name="${esc(cleanName(s.title, s.url))}" title="Add to dock">＋</button>
    </li>`).join('') || '<p class="empty">No history yet.</p>';
  fitRanked();

  const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
  const today = S.history.filter((i) => i.lastVisitTime >= +midnight);
  countUp($('#kVisits'), today.length);
  countUp($('#kSites'), new Set(today.map((i) => host(i.url))).size);
  const hours = Array(24).fill(0); today.forEach((i) => hours[new Date(i.lastVisitTime).getHours()]++);
  const hmax = Math.max(1, ...hours), nowH = new Date().getHours();
  $('#spark').innerHTML = hours.map((v, h) => `<i class="${h === nowH ? 'now' : ''}" data-h="${h}" data-v="${v}" style="height:${Math.max(6, (v / hmax) * 100)}%;--i:${h}"></i>`).join('');
  const peakH = hours.indexOf(Math.max(...hours));
  $('#todayMeta').dataset.rest = today.length ? `busiest ${String(peakH).padStart(2, '0')}:00` : '';
  $('#todayMeta').textContent = $('#todayMeta').dataset.rest;
  return top;
}
// Show only the rows that fit fully, so the card never ends on a half-cut row.
function fitRanked() {
  const box = $('[data-card="freq"]:not(.ghost) .card-b'), rows = $$('#frequent li');
  if (!box || !rows.length) return;
  rows.forEach((r) => r.classList.remove('over'));
  if (box.closest('.expanded')) return;
  const rowH = rows[0].offsetHeight + 2, room = box.clientHeight - 12;
  const n = Math.max(1, Math.floor(room / rowH));
  rows.forEach((r, i) => r.classList.toggle('over', i >= n));
}
new ResizeObserver(() => fitRanked()).observe($('[data-card="freq"] .card-b'));
$('#frequent').addEventListener('click', (e) => {
  const b = e.target.closest('.pin'); if (!b) return;
  if (addTool(b.dataset.name, b.dataset.url)) {
    burst(e.clientX, e.clientY); toast(`Added ${b.dataset.name} to your dock`);
    b.textContent = '✓'; b.classList.add('pinned');   // + morphs into a tick
  }
});

/* ---------- Today → Screen time (tracked by background.js, stored locally) ---------- */
const dur = (s) => (s < 60 ? `${Math.round(s)}s` : s < 3600 ? `${Math.round(s / 60)}m` : `${Math.floor(s / 3600)}h ${Math.round((s % 3600) / 60)}m`);
async function renderScreen() {
  const card = $('[data-card="today"]:not(.ghost)');
  if (!P().screen.on) { $('#screenList').innerHTML = '<p class="empty">Screen time is off. Turn it on in Customize → Tools.</p>'; return; }
  await chrome.runtime.sendMessage({ type: 'flushScreen' }).catch(() => {});   // include the current minute
  const { screen = {} } = await store.get('screen');
  const day = Object.entries(screen[todayKey()] || {}).sort((a, b) => b[1] - a[1]);
  const total = day.reduce((n, [, s]) => n + s, 0), max = day[0]?.[1] || 1;
  if (card.dataset.view === 'screen') $('#todayMeta').textContent = total ? `${dur(total)} today` : '';
  $('#screenList').innerHTML = day.slice(0, 12).map(([h, s]) => `
    <li>${fi('https://' + h, 'sm')}<span class="sn">${esc(cleanName('', 'https://' + h))}</span>
      <span class="meter"><b style="width:${Math.max(4, (s / max) * 100)}%"></b></span><span class="st">${dur(s)}</span></li>`).join('')
    || '<p class="empty">Nothing yet today. Time on each site shows up here as you browse.</p>';
}
$('#todaySeg').addEventListener('click', (e) => {
  const b = e.target.closest('[data-v]'); if (!b) return;
  const card = $('[data-card="today"]'); card.dataset.view = b.dataset.v;
  $$('#todaySeg button').forEach((x) => x.classList.toggle('active', x === b)); segInd($('#todaySeg'));
  if (b.dataset.v === 'screen') renderScreen(); else $('#todayMeta').textContent = $('#todayMeta').dataset.rest || '';
});
setInterval(() => { if ($('[data-card="today"]').dataset.view === 'screen' && !document.hidden) renderScreen(); }, 30e3);

/* ---------- Micro-interaction: live readouts on hover ---------- */
// Today: hovering an hour bar shows its count in the header.
$('#spark').addEventListener('mouseover', (e) => {
  const i = e.target.closest('i[data-h]'); if (!i) return;
  $('#todayMeta').textContent = `${String(i.dataset.h).padStart(2, '0')}:00 · ${i.dataset.v} pages`;
  $('#todayMeta').classList.add('live');
});
$('#spark').addEventListener('mouseleave', () => { $('#todayMeta').textContent = $('#todayMeta').dataset.rest || ''; $('#todayMeta').classList.remove('live'); });
// Week: crosshair over the hovered day + hour, with a readout in the header.
let heatHL = [];
$('#heat').addEventListener('mouseover', (e) => {
  const c = e.target.closest('i[data-d]'); if (!c) return;
  heatHL.forEach((x) => x.classList.remove('hl', 'focus')); heatHL = [];
  $$('#heat i').forEach((x) => { if (x.dataset.d === c.dataset.d || x.dataset.h === c.dataset.h) { x.classList.add('hl'); heatHL.push(x); } });
  c.classList.add('focus');
  $('#heat').classList.add('probing');
  $('#peak').textContent = `${c.dataset.day} ${String(c.dataset.h).padStart(2, '0')}:00 · ${c.dataset.v} visits`;
  $('#peak').classList.add('live');
});
$('#heat').addEventListener('mouseleave', () => {
  heatHL.forEach((x) => x.classList.remove('hl', 'focus')); heatHL = [];
  $('#heat').classList.remove('probing');
  $('#peak').textContent = $('#peak').dataset.rest || ''; $('#peak').classList.remove('live');
});
async function loadHeatmap() {
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const from = +start - 6 * DAY;
  const items = S.history.filter((i) => i.lastVisitTime >= from).slice(0, 400);
  const grid = Array.from({ length: 7 }, () => Array(24).fill(0));
  const visits = await Promise.all(items.map((i) => chrome.history.getVisits({ url: i.url }).catch(() => [])));
  for (const v of visits.flat()) {
    if (v.visitTime < from) continue;
    const d = Math.floor((v.visitTime - from) / DAY);
    if (d >= 0 && d < 7) grid[d][new Date(v.visitTime).getHours()]++;
  }
  const max = Math.max(1, ...grid.flat());
  let peak = { v: 0, d: 0, h: 0 }, html = '';
  grid.forEach((row, d) => {
    const day = new Date(from + d * DAY);
    html += `<span>${d === 6 ? 'Tod' : day.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 3)}</span>`;
    row.forEach((v, h) => {
      if (v > peak.v) peak = { v, d, h };
      html += `<i data-d="${d}" data-h="${h}" data-v="${v}" data-day="${d === 6 ? 'Today' : day.toLocaleDateString(undefined, { weekday: 'short' })}" style="--v:${v ? (0.12 + 0.88 * (v / max)).toFixed(2) : 0};--d:${d * 24 + h}"></i>`;
    });
  });
  $('#heat').innerHTML = html;
  $('#peak').dataset.rest = peak.v ? `peak ${new Date(from + peak.d * DAY).toLocaleDateString(undefined, { weekday: 'short' })} ${String(peak.h).padStart(2, '0')}:00` : '';
  $('#peak').textContent = $('#peak').dataset.rest;
}

/* ============================== Search + palette ============================== */
function score(q, ...fields) {
  q = q.toLowerCase(); let best = 0;
  for (const f of fields) {
    const s = (f || '').toLowerCase(); if (!s) continue;
    if (s.startsWith(q)) best = Math.max(best, 3);
    else if (s.split(/[\s.\-/·]/).some((w) => w.startsWith(q))) best = Math.max(best, 2);
    else if (s.includes(q)) best = Math.max(best, 1);
  }
  return best;
}
const looksLikeUrl = (q) => !/\s/.test(q) && /^(https?:\/\/|localhost|[\w-]+(\.[\w-]+)+)(:\d+)?(\/\S*)?$/i.test(q);
function buildResults(q) {
  q = q.trim();
  const out = [];
  const go = (url) => (e) => (e?.ctrlKey || e?.metaKey ? chrome.tabs.create({ url, active: false }) : (location.href = url));
  const toolRow = (t) => ({ icon: fav(t.url), title: t.name, sub: host(t.url), kind: openTabFor(t.url) ? 'switch' : 'tool', run: (e) => launchTool(t, e) || go(t.url)(e) });
  if (!q) { out.push({ group: 'Tools' }, ...S.tools.slice(0, 6).map(toolRow), { group: 'Actions' }, ...ACTIONS.slice(0, 5)); return out; }
  if (/^todo:\s*/i.test(q)) {
    const text = q.replace(/^todo:\s*/i, '');
    if (text) out.push({ glyph: '✓', title: `Add to-do: “${text}”`, kind: 'action', run: () => { addTodo(text); toast('Added to your to-do list'); } });
    return out;
  }
  if (looksLikeUrl(q)) out.push({ glyph: '↗', title: `Go to ${q}`, kind: 'url', run: go(/^https?:\/\//i.test(q) ? q : 'https://' + q) });
  const tools = S.tools.map((t) => [score(q, t.name, host(t.url), t.cat), t]).filter(([s]) => s).sort((a, b) => b[0] - a[0]).slice(0, 5);
  const tabs = S.tabs.map((t) => [score(q, t.title, host(t.url)), t]).filter(([s]) => s).sort((a, b) => b[0] - a[0]).slice(0, 5);
  const seen = new Set();
  const hist = S.history.map((h) => [score(q, h.title, host(h.url), h.url), h])
    .filter(([s, h]) => { const k = host(h.url) + '|' + (h.title || h.url); return s && !seen.has(k) && seen.add(k); })
    .sort((a, b) => b[0] - a[0] || b[1].visitCount - a[1].visitCount).slice(0, 6);
  const acts = ACTIONS.filter((a) => score(q, a.title, a.alias));
  if (tools.length) out.push({ group: 'Tools' }, ...tools.map(([, t]) => toolRow(t)));
  if (tabs.length) out.push({ group: 'Open tabs' }, ...tabs.map(([, t]) => ({ icon: fav(t.url), title: t.title, sub: host(t.url), kind: 'switch', run: () => switchTo(t) })));
  if (acts.length) out.push({ group: 'Actions' }, ...acts);
  if (hist.length) out.push({ group: 'History' }, ...hist.map(([, h]) => ({ icon: fav(h.url), title: h.title || h.url, sub: host(h.url), kind: ago(h.lastVisitTime), run: go(h.url) })));
  out.push({ group: 'Web' }, { glyph: 'G', title: `Search ${engineName()} for “${q}”`, kind: 'enter', run: () => webSearch(q) });
  return out;
}
class ResultList {
  constructor(input, list, onClose) { this.input = input; this.list = list; this.items = []; this.idx = 0; this.onClose = onClose; this.bind(); }
  render(q) {
    this.items = buildResults(q);
    const sel = this.items.findIndex((r) => !r.group); this.idx = sel < 0 ? 0 : sel;
    this.list.innerHTML = this.items.map((r, i) => r.group ? `<li class="group" role="presentation">${esc(r.group)}</li>` : `
      <li role="option" data-i="${i}" aria-selected="${i === this.idx}">
        ${r.icon ? `<span class="fi sm"><img src="${r.icon}" alt=""></span>` : `<span class="glyph">${esc(r.glyph || '•')}</span>`}
        <span class="t">${esc(r.title)}</span>${r.sub ? `<span class="s">${esc(r.sub)}</span>` : ''}${r.kind ? `<span class="k">${esc(r.kind)}</span>` : ''}
      </li>`).join('');
  }
  move(d) {
    const opts = this.items.map((r, i) => (r.group ? -1 : i)).filter((i) => i >= 0);
    const p = opts.indexOf(this.idx); this.idx = opts[(p + d + opts.length) % opts.length];
    $$('[role=option]', this.list).forEach((li) => li.setAttribute('aria-selected', +li.dataset.i === this.idx));
    $(`[data-i="${this.idx}"]`, this.list)?.scrollIntoView({ block: 'nearest' });
  }
  run(i, e) { const r = this.items[i]; if (!r || r.group) return; this.onClose?.(); r.run(e); }
  bind() {
    this.input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); this.move(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); this.move(-1); }
      else if (e.key === 'Enter') { e.preventDefault(); this.run(this.idx, e); }
    });
    this.list.addEventListener('mousedown', (e) => { const li = e.target.closest('[data-i]'); if (li) { e.preventDefault(); this.run(+li.dataset.i, e); } });
    this.list.addEventListener('mousemove', (e) => {
      const li = e.target.closest('[data-i]'); if (!li || +li.dataset.i === this.idx) return;
      this.idx = +li.dataset.i; $$('[role=option]', this.list).forEach((x) => x.setAttribute('aria-selected', x === li));
    });
  }
}
// Hero search: the bar stays put; the button grows into "Search →" while you type.
const searchBox = $('#gooey');
const heroList = new ResultList($('#q'), $('#heroResults'), () => $('#heroResults').classList.remove('show'));
$('#q').addEventListener('focus', () => { searchBox.classList.add('active'); if ($('#q').value.trim()) $('#heroResults').classList.add('show'); });
$('#q').addEventListener('blur', () => setTimeout(() => { $('#heroResults').classList.remove('show'); searchBox.classList.remove('active'); }, 120));
$('#q').addEventListener('input', (e) => {
  const has = !!e.target.value.trim();
  heroList.render(e.target.value);
  $('#heroResults').classList.toggle('show', has);
  searchBox.classList.toggle('typing', has);
});
$('#searchForm').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!$('#q').value.trim()) { $('#q').focus(); return; }
  heroList.run(heroList.idx, e);
});
// Clicking anywhere on the bar (icon, padding) focuses the input.
$('#searchForm').addEventListener('mousedown', (e) => { if (!e.target.closest('input, .s-go')) { e.preventDefault(); $('#q').focus(); } });

const pal = $('#palette');
const palList = new ResultList($('#pq'), $('#paletteResults'), () => closePalette());
function openPalette(prefill = '') { pal.hidden = false; $('#pq').value = prefill; palList.render(prefill); $('#pq').focus(); }
function closePalette() { pal.hidden = true; }
$('#pq').addEventListener('input', (e) => palList.render(e.target.value));
$('#paletteBtn').addEventListener('click', () => openPalette());
pal.addEventListener('mousedown', (e) => { if (e.target === pal) closePalette(); });

const ACTIONS = [
  { glyph: '◔', title: 'Start a 25-minute focus block', alias: 'focus pomodoro timer', kind: 'action', run: () => startFocus(25) },
  { glyph: '⧉', title: 'Close duplicate tabs', alias: 'dupes clean', kind: 'action', run: () => closeDupes().then((n) => !n && toast('No duplicates')) },
  { glyph: '▣', title: 'Save this window as a workspace', alias: 'workspace session save', kind: 'action', run: () => showWsForm() },
  { glyph: '+', title: 'Add a tool to the dock', alias: 'pin new tool', kind: 'action', run: () => openModal() },
  { glyph: '⚙', title: 'Customize: theme, layout, clock, links', alias: 'settings customize edit theme colour color palette wallpaper background layout cards clock style rename preferences', kind: 'action', run: () => window.Customize?.open() },
  { glyph: '⇄', title: 'Arrange cards (drag to swap, hide)', alias: 'layout move swap rearrange cards edit board', kind: 'action', run: () => window.Customize?.arrange(true) },
  { glyph: '◐', title: 'Toggle light / dark', alias: 'theme dark light mode', kind: 'action', run: () => toggleTheme() },
  { glyph: '⤢', title: 'Display size: fit to this screen', alias: 'zoom scale size auto fit laptop screen resolution responsive', kind: 'action', run: () => sizeTo('auto') },
  { glyph: 'A', title: 'Display size: bigger', alias: 'zoom in scale size larger increase', kind: 'action', run: () => sizeTo(1) },
  { glyph: 'a', title: 'Display size: smaller', alias: 'zoom out scale size decrease compact', kind: 'action', run: () => sizeTo(-1) },
  { glyph: '≈', title: 'Effects: smooth (lighter, for slower laptops)', alias: 'performance lag slow laggy fast lite blur glass battery', kind: 'action', run: () => { UI.setFx('lite'); toast('Effects: smooth'); } },
  { glyph: '✦', title: 'Effects: full glass', alias: 'performance blur glass pretty', kind: 'action', run: () => { UI.setFx('full'); toast('Effects: full'); } },
  { glyph: '⟳', title: 'Effects: auto-detect', alias: 'performance auto lag', kind: 'action', run: () => { UI.setFx('auto'); toast('Effects: auto, checking this device'); } },
  { glyph: '✎', title: 'Write in scratchpad', alias: 'notes', kind: 'action', run: () => $('#notes').focus() },
  { glyph: '↺', title: 'Reopen last closed tab', alias: 'restore undo', kind: 'action', run: () => chrome.sessions.restore() },
];

/* ============================== Keyboard ============================== */
document.addEventListener('keydown', (e) => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); pal.hidden ? openPalette() : closePalette(); return; }
  // Ctrl+Alt + / − / 0: display size (plain Ctrl +/− stays the browser's own zoom)
  if (window.UI && e.ctrlKey && e.altKey && !e.metaKey) {
    const step = { '=': 1, '+': 1, '-': -1, '_': -1, '0': 'auto' }[e.key] ?? { Equal: 1, NumpadAdd: 1, Minus: -1, NumpadSubtract: -1, Digit0: 'auto', Numpad0: 'auto' }[e.code];
    if (step !== undefined) { e.preventDefault(); sizeTo(step); return; }
  }
  if (e.key === 'Escape') {
    if (!sizePop.hidden) setSizePop(false);
    else if (!pal.hidden) closePalette(); else if (modal.classList.contains('show')) closeModal(); else if (expanded) collapseCard();
    setNotch(false); if (document.activeElement === $('#q')) $('#q').blur(); return;
  }
  if (e.altKey && /^[1-9]$/.test(e.key)) { const t = S.tools[+e.key - 1]; if (t) { e.preventDefault(); launchTool(t); } return; }
  if (typing) return;
  if (e.key === '/') { e.preventDefault(); $('#q').focus(); }
  if (e.key === 'b') { e.preventDefault(); setNotch($('#notch').dataset.open !== 'true'); }
});

/* ============================== Theme ============================== */
function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  const swap = () => { document.documentElement.dataset.theme = next; localStorage.setItem('theme', next); };
  document.startViewTransition ? document.startViewTransition(swap) : swap();
}
$('#themeBtn').addEventListener('click', toggleTheme);

/* ============================== Display size (see fit.js) ============================== */
const sizePop = $('#sizePop');
function renderSize({ scale, mode, auto } = UI.state()) {
  $('#sizeVal').textContent = Math.round(scale * 100) + '%';
  $('#sizeHint').textContent = mode === 'auto' ? 'auto' : `fit is ${Math.round(auto * 100)}%`;
  $('#sizeAuto').setAttribute('aria-pressed', mode === 'auto');
  $('#sizeAuto').textContent = mode === 'auto' ? 'Fitting to this screen' : 'Fit to this screen';
  $$('.size-step', sizePop).forEach((b) => { b.disabled = +b.dataset.step < 0 ? scale <= UI.MIN : scale >= UI.MAX; });
  const fx = UI.fx();
  $$('#fxSeg button').forEach((b) => b.classList.toggle('active', b.dataset.fx === fx.mode));
  $('#fxHint').textContent = fx.mode === 'auto' ? (fx.lite ? 'using smooth' : 'using full') : '';
  segInd($('#fxSeg'));
}
document.documentElement.addEventListener('fxchange', () => { if (!sizePop.hidden) renderSize(); });
function setSizePop(open) {
  sizePop.hidden = !open; $('#sizeBtn').setAttribute('aria-expanded', open);
  if (open) renderSize();
}
function sizeTo(v) {
  if (v === 'auto') UI.set('auto'); else UI.bump(v);
  const { scale, mode } = UI.state();
  if (sizePop.hidden) toast(mode === 'auto' ? `Display size: fit to screen (${Math.round(scale * 100)}%)` : `Display size: ${Math.round(scale * 100)}%`);
}
if (window.UI) {
  UI.onChange((st) => {
    if (expanded) collapseCard();           // its fixed position was measured at the old scale
    segIndAll(); fitRanked();
    if (!sizePop.hidden) renderSize(st);
  });
  $('#sizeBtn').addEventListener('click', () => setSizePop(sizePop.hidden));
  sizePop.addEventListener('click', (e) => {
    const s = e.target.closest('.size-step'); if (s) UI.bump(+s.dataset.step);
    if (e.target.closest('#sizeAuto')) UI.set('auto');
    const f = e.target.closest('[data-fx]');
    if (f) { UI.setFx(f.dataset.fx); renderSize(); }
  });
  document.addEventListener('pointerdown', (e) => { if (!sizePop.hidden && !e.target.closest('.size-wrap')) setSizePop(false); });
} else $('.size-wrap').hidden = true;

/* ============================== Focus timer ============================== */
const RING = 2 * Math.PI * 52;
// Stopwatch mode (Focus card → Stopwatch). Kept in localStorage so it survives closing the tab.
const W0 = () => ({ run: false, start: 0, acc: 0, laps: [] });
const W = { get: () => { try { return JSON.parse(localStorage.getItem('nb.watch')) || W0(); } catch { return W0(); } },
  set: (w) => localStorage.setItem('nb.watch', JSON.stringify(w)) };
const watchMs = (w) => w.acc + (w.run ? Date.now() - w.start : 0);
const hms = (ms) => { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(x).padStart(2, '0'); };
const focusMode = () => (localStorage.getItem('nb.focusMode') === 'watch' ? 'watch' : 'timer');
function renderWatch() {
  const w = W.get(), ms = watchMs(w), card = $('[data-card="focus"]');
  roll($('#focusTime'), hms(ms));
  $('#ringFg').style.strokeDashoffset = (RING * (1 - ((ms / 1000) % 60) / 60)).toFixed(2);   // one lap of the ring per minute
  const state = w.run ? 'running' : ms ? 'paused' : 'idle';
  card.dataset.state = state;
  $('#focusState').textContent = { idle: 'Stopwatch', paused: 'Paused', running: 'Running' }[state];
  $('#focusStart').textContent = { idle: 'Start', paused: 'Resume', running: 'Pause' }[state];
  $('#focusReset').textContent = w.run ? 'Lap' : 'Reset';
  $('#focusNote').textContent = w.laps.length ? '' : (w.run ? 'Lap marks a split.' : 'Counts up. Keeps going if you close this tab.');
  $('#laps').innerHTML = w.laps.slice(-3).map((l, i, a) => `<li><span>Lap ${w.laps.length - a.length + i + 1}</span><b>${hms(l)}</b></li>`).join('');
  $('#focusToday').textContent = `${S.focusLog[todayKey()] || 0} min today`;
  document.title = w.run ? `${hms(ms)} · Stopwatch` : 'New Tab';
}
function setFocusMode(m) {
  localStorage.setItem('nb.focusMode', m);
  $('[data-card="focus"]').dataset.mode = m;
  $$('#focusMode button').forEach((x) => x.classList.toggle('active', x.dataset.mode === m)); segInd($('#focusMode'));
  $('#focusReset').textContent = 'Reset'; $('#laps').innerHTML = '';
  renderFocus();
}
$('#focusMode').addEventListener('click', (e) => { const b = e.target.closest('[data-mode]'); if (b) setFocusMode(b.dataset.mode); });
// The page clock ticks once a second; a running stopwatch refreshes faster so it never shows a stale second.
setInterval(() => { if (!document.hidden && focusMode() === 'watch' && W.get().run) renderWatch(); }, 200);

function renderFocus() {
  if (focusMode() === 'watch') return renderWatch();
  const f = S.focus;
  const total = (f ? f.duration : S.focusPreset) * 6e4;
  const remaining = f ? (f.paused ? f.remaining : Math.max(0, f.endAt - Date.now())) : total;
  const m = Math.floor(remaining / 6e4), s = Math.floor((remaining % 6e4) / 1000);
  const clock = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  roll($('#focusTime'), clock);
  $('#ringFg').style.strokeDashoffset = (RING * (1 - remaining / total)).toFixed(2);
  const state = !f ? 'idle' : f.paused ? 'paused' : remaining <= 0 ? 'done' : 'running';
  $('[data-card="focus"]').dataset.state = state;
  $('#focusState').textContent = { idle: 'Ready', paused: 'Paused', running: 'Deep work', done: 'Done' }[state];
  $('#focusStart').textContent = { idle: 'Start', paused: 'Resume', running: 'Pause', done: 'Start' }[state];
  $('#focusToday').textContent = `${S.focusLog[todayKey()] || 0} min today`;
  const blocking = P().block.on && P().block.sites.length;
  $('#focusNote').textContent = state === 'running'
    ? `Ends at ${new Date(f.endAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}${blocking ? ` · ${blocking} sites blocked` : ''}`
    : blocking ? 'Distracting sites are blocked while it runs.' : 'Notifies you when done, even if this tab is closed.';
  $('#laps').innerHTML = '';
  document.title = state === 'running' ? `${clock} · Focus` : 'New Tab';
}
async function startFocus(min = S.focusPreset) {
  if (!has('alarms')) { toast('Apply the update first (see Daily brief)'); return; }
  S.focus = { duration: min, endAt: Date.now() + min * 6e4, paused: false };
  await chrome.alarms.create('focus', { when: S.focus.endAt });
  await store.set({ focus: S.focus }); renderFocus();
  toast(`Focus started · ${min} min`);
}
$('#focusStart').addEventListener('click', async () => {
  if (focusMode() === 'watch') {
    const w = W.get();
    if (w.run) { w.acc += Date.now() - w.start; w.run = false; } else { w.start = Date.now(); w.run = true; }
    W.set(w); return renderWatch();
  }
  const f = S.focus;
  if (!f || (Date.now() >= f.endAt && !f.paused)) return startFocus();
  if (f.paused) { f.endAt = Date.now() + f.remaining; f.paused = false; delete f.remaining; await chrome.alarms.create('focus', { when: f.endAt }); }
  else { f.remaining = Math.max(0, f.endAt - Date.now()); f.paused = true; await chrome.alarms.clear('focus'); }
  await store.set({ focus: f }); renderFocus();
});
$('#focusReset').addEventListener('click', async () => {
  if (focusMode() === 'watch') {
    const w = W.get();
    if (w.run) { w.laps.push(watchMs(w) - w.laps.reduce((a, b) => a + b, 0)); W.set(w); }   // Lap
    else W.set(W0());                                                                       // Reset
    return renderWatch();
  }
  S.focus = null; if (has('alarms')) await chrome.alarms.clear('focus'); await store.set({ focus: null }); renderFocus(); });
$('#focusPresets').addEventListener('click', (e) => {
  const b = e.target.closest('[data-m]'); if (!b) return;
  S.focusPreset = +b.dataset.m; $$('#focusPresets button').forEach((x) => x.classList.toggle('active', x === b));
  segInd($('#focusPresets'));
  if (!S.focus) renderFocus();
});

/* ============================== To-do ============================== */
// A task: { text, done, created, due?: 'YYYY-MM-DD', repeat?: 'day' | 'week', pri?: 0 | 1 | 2 }
// Quick add understands: today, tomorrow (tmr), mon…sun, every day / daily, every week / weekly, ! and !!
const midnight = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const ymd = (d) => d.toLocaleDateString('en-CA');
const dayDiff = (s) => Math.round((midnight(new Date(s + 'T00:00')) - midnight()) / DAY);
const addDays = (s, n) => { const d = new Date(s + 'T00:00'); d.setDate(d.getDate() + n); return ymd(d); };
const WD = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
function parseTask(raw) {
  let text = ` ${raw} `, due = null, repeat = null, pri = 0;
  const take = (re, fn) => { text = text.replace(re, (...m) => { fn(...m); return ' '; }); };
  take(/\s(every\s*day|daily)\s/i, () => { repeat = 'day'; due = due || ymd(new Date()); });
  take(/\s(every\s*week|weekly)\s/i, () => { repeat = 'week'; due = due || ymd(new Date()); });
  take(/\s(today|tonight)\s/i, () => { due = ymd(new Date()); });
  take(/\s(tomorrow|tmr|tmrw)\s/i, () => { due = addDays(ymd(new Date()), 1); });
  take(/\s(?:on\s+|next\s+)?(sun|mon|tue|wed|thu|fri|sat)[a-z]*\s/i, (_, d) => {
    const want = WD.indexOf(d.slice(0, 3).toLowerCase()), now = new Date().getDay();
    due = addDays(ymd(new Date()), ((want - now + 7) % 7) || 7);
  });
  take(/\s(!{1,3})\s/, (_, b) => { pri = Math.min(2, b.length); });
  text = text.replace(/\s+/g, ' ').trim();
  return { text: text || raw.trim(), due, repeat, pri };
}
function dueLabel(s) {
  const n = dayDiff(s);
  if (n < -1) return [`${-n}d overdue`, 'late'];
  if (n === -1) return ['Yesterday', 'late'];
  if (n === 0) return ['Today', 'now'];
  if (n === 1) return ['Tomorrow', ''];
  if (n < 7) return [new Date(s + 'T00:00').toLocaleDateString(undefined, { weekday: 'short' }), ''];
  return [new Date(s + 'T00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' }), ''];
}
const todoView = () => $('[data-card="todo"]:not(.ghost)').dataset.view;
function visibleTodos() {
  const today = todoView() === 'today';
  return S.todos.filter((t) => !today || (t.due && dayDiff(t.due) <= 0) || (t.done && t.doneOn === todayKey()))
    .sort((a, b) => (a.done - b.done) || ((a.due ? dayDiff(a.due) : 99) - (b.due ? dayDiff(b.due) : 99)) || ((b.pri || 0) - (a.pri || 0)) || (b.created - a.created));
}
function renderTodos() {
  const open = S.todos.filter((t) => !t.done), view = todoView();
  const dueToday = open.filter((t) => t.due && dayDiff(t.due) <= 0).length;
  $('#todoCount').textContent = view === 'dates' ? `${S.dates.filter((d) => dayDiff(d.date) >= 0).length} coming up` : view === 'today' ? `${dueToday} due` : `${open.length} open`;
  const list = visibleTodos();
  $('#todos').innerHTML = list.map((t, i) => {
    const [lab, cls] = t.due ? dueLabel(t.due) : ['', ''];
    return `<li class="${t.done ? 'done' : ''} pri${t.pri || 0}" data-k="${t.created}" style="animation-delay:${i * 25}ms">
      <input type="checkbox" class="check" data-k="${t.created}" ${t.done ? 'checked' : ''} aria-label="Done">
      <span>${esc(t.text)}</span>
      <button class="pri-dot" data-pri="${t.created}" title="Priority: ${['none', 'high', 'urgent'][t.pri || 0]} (click to change)" aria-label="Priority"></button>
      ${t.repeat ? `<span class="chip rep" title="Repeats every ${t.repeat}">↻ ${t.repeat === 'day' ? 'daily' : 'weekly'}</span>` : ''}
      <button class="chip due ${cls} ${t.due ? '' : 'add'}" data-due="${t.created}" title="${t.due ? 'Change date' : 'Add a date'}">${t.due ? lab : '+ date'}</button>
      <button class="mini-x" data-del="${t.created}" title="Delete" aria-label="Delete">✕</button>
    </li>`;
  }).join('') || `<p class="empty">${view === 'today' ? 'Nothing due today.' : 'Add the one thing that matters today.'}</p>`;
  countUp($('#kDone'), S.doneLog[todayKey()] || 0);
  renderSummary();
}
const byKey = (k) => S.todos.find((t) => String(t.created) === String(k));
const saveTodos = () => { store.set({ todos: S.todos, doneLog: S.doneLog }); renderTodos(); buildBrief(); };
function addTodo(raw) { S.todos.unshift({ ...parseTask(raw), done: false, created: Date.now() }); saveTodos(); }
function glideTodos(change) {
  const before = new Map($$('#todos li').map((li) => [li.dataset.k, li.getBoundingClientRect().top]));
  change();
  $$('#todos li').forEach((li) => {
    li.style.animation = 'none';
    const dy = ((before.get(li.dataset.k) ?? li.getBoundingClientRect().top) - li.getBoundingClientRect().top) / Z();
    if (dy && !REDUCED) li.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
  });
}
function setDone(k, done) {
  const t = byKey(k); if (!t || t.done === done) return;
  const day = todayKey(); S.doneLog[day] = Math.max(0, (S.doneLog[day] || 0) + (done ? 1 : -1));
  $(`#todos li[data-k="${t.created}"]`)?.classList.toggle('done', done);
  if (done && t.repeat) {
    // A repeating task rolls forward instead of staying done.
    const step = t.repeat === 'week' ? 7 : 1;
    let next = addDays(t.due || ymd(new Date()), step);
    while (dayDiff(next) < 1) next = addDays(next, step);
    setTimeout(() => { glideTodos(() => { t.due = next; saveTodos(); }); toast(`Done · next ${dueLabel(next)[0].toLowerCase()}`); }, 650);
    store.set({ doneLog: S.doneLog });
    return;
  }
  t.done = done; t.doneOn = done ? day : undefined;
  clearTimeout(setDone.t);
  setDone.t = setTimeout(() => glideTodos(saveTodos), 650);   // let the strike-through play, then glide to the bottom
}
$('#todoForm').addEventListener('submit', (e) => { e.preventDefault(); const v = $('#todoInput').value.trim(); if (v) { addTodo(v); $('#todoInput').value = ''; } });
// One hidden date picker serves every task's date chip.
const duePicker = Object.assign(document.createElement('input'), { type: 'date', className: 'due-picker', tabIndex: -1 });
document.body.appendChild(duePicker);
duePicker.addEventListener('change', () => { const t = byKey(duePicker.dataset.k); if (!t) return; t.due = duePicker.value || null; if (!t.due) t.repeat = null; saveTodos(); });
$('#todos').addEventListener('click', (e) => {
  const del = e.target.closest('[data-del]');
  if (del) {
    const i = S.todos.indexOf(byKey(del.dataset.del)), [t] = S.todos.splice(i, 1); saveTodos();
    toast('Task deleted', { label: 'Undo', run: () => { S.todos.splice(i, 0, t); saveTodos(); } }); return;
  }
  const p = e.target.closest('[data-pri]');
  if (p) { const t = byKey(p.dataset.pri); t.pri = ((t.pri || 0) + 1) % 3; saveTodos(); return; }
  const d = e.target.closest('[data-due]');
  if (d) {
    const t = byKey(d.dataset.due), r = d.getBoundingClientRect(), z = Z();
    Object.assign(duePicker.style, { left: r.left / z + 'px', top: r.bottom / z + 'px' });
    duePicker.dataset.k = t.created; duePicker.value = t.due || ymd(new Date());
    try { duePicker.showPicker(); } catch { duePicker.focus(); }
    return;
  }
  if (e.target.matches('.check')) { if (e.target.checked) burst(e.clientX, e.clientY); setDone(e.target.dataset.k, e.target.checked); }
});
$('#todoSeg').addEventListener('click', (e) => {
  const b = e.target.closest('[data-v]'); if (!b) return;
  $('[data-card="todo"]').dataset.view = b.dataset.v;
  $$('#todoSeg button').forEach((x) => x.classList.toggle('active', x === b)); segInd($('#todoSeg'));
  renderTodos();
  if (b.dataset.v === 'dates') { renderDates(); setTimeout(() => $('#dateName').focus(), 50); }
});

/* ---------- Dates: countdowns to things coming up ---------- */
function renderDates() {
  const list = [...S.dates].sort((a, b) => (dayDiff(a.date) < 0) - (dayDiff(b.date) < 0) || dayDiff(a.date) - dayDiff(b.date));
  $('#dates').innerHTML = list.map((d) => {
    const n = dayDiff(d.date), past = n < 0;
    const big = n === 0 ? 'Today' : n === 1 ? '1 day' : `${Math.abs(n)} days`;
    return `<li class="${past ? 'past' : n <= 1 ? 'soon' : ''}"><b>${big}</b>
      <span class="t-main"><span class="t-title">${esc(d.name)}</span><span class="t-sub">${past ? 'ago · ' : n > 1 ? 'to go · ' : ''}${new Date(d.date + 'T00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span></span>
      <button class="mini-x" data-deldate="${d.id}" title="Delete" aria-label="Delete">✕</button></li>`;
  }).join('') || '<p class="empty">Exams, trips, birthdays, deadlines: add a date and see the days count down.</p>';
}
const saveDates = () => { store.set({ dates: S.dates }); renderDates(); renderTodos(); buildBrief(); };
$('#dateForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('#dateName').value.trim(), date = $('#dateWhen').value;
  if (!name || !date) { (name ? $('#dateWhen') : $('#dateName')).focus(); return; }
  S.dates.push({ id: Date.now(), name, date }); saveDates();
  $('#dateName').value = ''; $('#dateWhen').value = '';
});
$('#dates').addEventListener('click', (e) => {
  const x = e.target.closest('[data-deldate]'); if (!x) return;
  const i = S.dates.findIndex((d) => String(d.id) === x.dataset.deldate), [d] = S.dates.splice(i, 1); saveDates();
  toast(`Deleted “${d.name}”`, { label: 'Undo', run: () => { S.dates.splice(i, 0, d); saveDates(); } });
});

/* ============================== Notes: pages with light formatting ============================== */
// Pages: [{ id, html, pinned }]. The editor is contenteditable; stored HTML is cleaned to a small set
// of tags on the way in and out, so pasted or synced content can never carry scripts or styles.
const ALLOWED = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'UL', 'OL', 'LI', 'BR', 'DIV', 'P']);
function cleanHTML(html) {
  const doc = new DOMParser().parseFromString(`<div>${html || ''}</div>`, 'text/html');
  const walk = (node) => {
    for (const el of [...node.children]) {
      if (/^(SCRIPT|STYLE|TEMPLATE|IFRAME|OBJECT|EMBED|SVG|MATH|NOSCRIPT|TITLE|HEAD|META|LINK)$/.test(el.tagName)) { el.remove(); continue; }   // drop with contents
      walk(el);
      if (!ALLOWED.has(el.tagName)) { el.replaceWith(...el.childNodes); continue; }                                                         // unwrap, keep text
      const keep = el.tagName === 'UL' && el.classList.contains('chk') ? 'chk' : el.tagName === 'LI' && el.classList.contains('on') ? 'on' : '';
      for (const a of [...el.attributes]) el.removeAttribute(a.name);
      if (keep) el.className = keep;
    }
  };
  const root = doc.body.firstElementChild; walk(root);
  return root.innerHTML;
}
const editor = $('#notes');
const curPage = () => S.pages.find((p) => p.id === S.page) || S.pages[0];
// Title = first line. (innerText on a detached element ignores line breaks, so split on block tags instead.)
const pageTitle = (p) => {
  const text = new DOMParser().parseFromString((p.html || '').replace(/<(br|div|p|li|ul|ol)\b[^>]*>/gi, '\n$&'), 'text/html').body.textContent;
  return text.split('\n').map((s) => s.trim()).find(Boolean)?.slice(0, 22) || 'Untitled';
};
function renderPages() {
  const order = [...S.pages].sort((a, b) => (b.pinned || 0) - (a.pinned || 0));
  $('#pages').innerHTML = order.map((p) => `<button class="pg ${p.id === S.page ? 'on' : ''} ${p.pinned ? 'pinned' : ''}" data-pg="${p.id}" title="${esc(pageTitle(p))}">${p.pinned ? '<i>⌖</i>' : ''}${esc(pageTitle(p))}</button>`).join('')
    + '<button class="pg add" data-pg="new" title="New page">+</button>';
  $('.nb-btn[data-cmd="pin"]').classList.toggle('on', !!curPage()?.pinned);
}
function openPage(id) {
  S.page = id; localStorage.setItem('nb.page', id);
  editor.innerHTML = curPage()?.html || '';
  renderPages(); noteMeta('saved');
}
let noteTimer;
function noteMeta(state) {
  const words = (editor.innerText.match(/\S+/g) || []).length;
  $('#savedTag').className = `meta note-${state}`;
  $('#savedTag').innerHTML = `<i class="sv-dot"></i>${words} word${words === 1 ? '' : 's'} · ${state}`;
}
const savePages = () => store.set({ pages: S.pages });
editor.addEventListener('input', () => {
  noteMeta('saving'); clearTimeout(noteTimer);
  noteTimer = setTimeout(() => {
    const p = curPage(); if (!p) return;
    p.html = cleanHTML(editor.innerHTML); savePages(); noteMeta('saved');
    const chip = $(`.pg[data-pg="${p.id}"]`); if (chip && !chip.querySelector('i')) chip.textContent = pageTitle(p);
  }, 400);
});
// Paste as plain text: no fonts, colours or scripts from other pages.
editor.addEventListener('paste', (e) => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); });
// Checklist items toggle when their box (left edge) is clicked.
editor.addEventListener('click', (e) => {
  const li = e.target.closest('ul.chk > li'); if (!li) return;
  if ((e.clientX - li.getBoundingClientRect().left) / Z() < 22) { li.classList.toggle('on'); editor.dispatchEvent(new Event('input')); }
});
$('.note-bar').addEventListener('mousedown', (e) => { if (e.target.closest('.nb-btn')) e.preventDefault(); });   // keep the text selection
$('.note-bar').addEventListener('click', (e) => {
  const pg = e.target.closest('[data-pg]');
  if (pg) {
    if (pg.dataset.pg === 'new') { const p = { id: Date.now(), html: '' }; S.pages.push(p); savePages(); openPage(p.id); editor.focus(); }
    else openPage(+pg.dataset.pg);
    return;
  }
  const b = e.target.closest('.nb-btn'); if (!b) return;
  const cmd = b.dataset.cmd;
  if (cmd === 'pin') { const p = curPage(); p.pinned = !p.pinned; savePages(); renderPages(); return; }
  if (cmd === 'delete') {
    const p = curPage(), i = S.pages.indexOf(p);
    if (S.pages.length === 1) { const old = p.html; p.html = ''; editor.innerHTML = ''; savePages(); noteMeta('saved'); renderPages(); toast('Page cleared', { label: 'Undo', run: () => { p.html = old; savePages(); openPage(p.id); } }); return; }
    S.pages.splice(i, 1); savePages(); openPage(S.pages[Math.max(0, i - 1)].id);
    toast('Page deleted', { label: 'Undo', run: () => { S.pages.splice(i, 0, p); savePages(); openPage(p.id); } });
    return;
  }
  editor.focus();
  if (cmd === 'check') {
    document.execCommand('insertUnorderedList');
    const sel = getSelection(), ul = (sel.anchorNode?.nodeType === 1 ? sel.anchorNode : sel.anchorNode?.parentElement)?.closest('ul');
    if (ul && editor.contains(ul)) ul.classList.toggle('chk');
  } else document.execCommand(cmd);
  editor.dispatchEvent(new Event('input'));
});

/* ============================== Workspaces ============================== */
function renderWs() {
  $('#wsList').innerHTML = S.workspaces.map((w, i) => `
    <li data-open="${i}" title="Open in a new window">
      <span class="stack">${w.urls.slice(0, 4).map((u) => fi(u, 'sm')).join('')}</span>
      <span class="t-main"><span class="t-title">${esc(w.name)}</span><span class="t-sub">${w.urls.length} tabs · ${ago(w.saved)} ago</span></span>
      <button class="mini-x" data-del="${i}" title="Delete workspace" aria-label="Delete workspace">✕</button>
    </li>`).join('');
  if (!S.workspaces.length) {
    // Empty state previews what would be saved: this window's tabs.
    const cur = S.tabs.filter((t) => t.windowId === S.winId);
    $('#wsList').innerHTML = `<button class="ws-empty" id="wsEmpty">
      <span class="pile">${cur.slice(0, 6).map((t) => fi(t.url)).join('') || fi('https://www.google.com')}</span>
      <span class="t-main"><span class="t-title">${cur.length ? `Save these ${cur.length} tabs` : 'Save a window of tabs'}</span>
      <span class="t-sub">Reopen the whole set later in one click</span></span>
      <span class="plus">+</span></button>`;
  }
}
$('#wsList').addEventListener('click', (e) => { if (e.target.closest('#wsEmpty')) showWsForm(); });
function showWsForm() { $('#wsForm').hidden = false; $('#wsName').focus(); }
$('#saveWsBtn').addEventListener('click', showWsForm);
$('#wsForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!has('tabs')) { toast('Apply the update first (see Daily brief)'); return; }
  const tabs = (await chrome.tabs.query({ currentWindow: true })).filter((t) => isWeb(t.url));
  if (!tabs.length) { toast('No web tabs in this window'); return; }
  const name = $('#wsName').value.trim() || `Workspace · ${new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`;
  S.workspaces.unshift({ name, urls: tabs.map((t) => t.url), saved: Date.now() });
  await store.set({ workspaces: S.workspaces });
  $('#wsName').value = ''; $('#wsForm').hidden = true; renderWs();
  toast(`Saved “${name}” · ${tabs.length} tabs`);
});
$('#wsName').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); $('#wsForm').hidden = true; } });
$('#wsList').addEventListener('click', async (e) => {
  const del = e.target.closest('[data-del]');
  if (del) {
    e.stopPropagation();
    const i = +del.dataset.del, [w] = S.workspaces.splice(i, 1); await store.set({ workspaces: S.workspaces }); renderWs();
    toast(`Deleted “${w.name}”`, { label: 'Undo', run: async () => { S.workspaces.splice(i, 0, w); await store.set({ workspaces: S.workspaces }); renderWs(); } });
    return;
  }
  const li = e.target.closest('[data-open]'); if (li) chrome.windows.create({ url: S.workspaces[+li.dataset.open].urls, focused: true });
});

/* ============================== Recently closed ============================== */
async function loadClosed() {
  const sessions = await chrome.sessions.getRecentlyClosed({ maxResults: 25 });
  const rows = sessions.map((s) => {
    if (s.tab && isWeb(s.tab.url)) return { id: s.tab.sessionId, url: s.tab.url, title: s.tab.title, sub: host(s.tab.url), t: s.lastModified };
    if (s.window) { const t = s.window.tabs?.find((x) => isWeb(x.url)); if (t) return { id: s.window.sessionId, url: t.url, title: `Window · ${s.window.tabs.length} tabs`, sub: t.title, t: s.lastModified }; }
    return null;
  }).filter(Boolean);
  $('#closed').innerHTML = rows.map((r) => `
    <li><button class="row-btn" data-sid="${esc(r.id)}">${fi(r.url)}
      <span class="t-main"><span class="t-title">${esc(r.title || host(r.url))}</span><span class="t-sub">${esc(r.sub)}${r.t ? ' · ' + ago(r.t * 1000) : ''}</span></span></button></li>`
  ).join('') || '<p class="empty">Nothing closed recently.</p>';
}
$('#tabsSeg').addEventListener('click', (e) => {
  const b = e.target.closest('[data-v]'); if (!b) return;
  $('[data-card="tabs"]').dataset.view = b.dataset.v;
  $$('#tabsSeg button').forEach((x) => x.classList.toggle('active', x === b));
  segInd($('#tabsSeg'));
  $('#closeDupesBtn').hidden = b.dataset.v !== 'open' || !dupeGroups().length;
  // Crossfade the list that comes into view.
  const list = { open: $('#tabsList'), later: $('#laterList'), closed: $('#closed') }[b.dataset.v];
  if (!REDUCED) list.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
});
$('#closed').addEventListener('click', (e) => { const b = e.target.closest('[data-sid]'); if (b) chrome.sessions.restore(b.dataset.sid); });
chrome.sessions.onChanged.addListener(() => loadClosed());

/* ============================== Fluid notch: Daily brief ============================== */
let brief = [];
const dismissed = new Set(JSON.parse(sessionStorage.getItem('briefDismissed') || '[]'));
function buildBrief() {
  const items = [];
  if (NEEDS_RELOAD) items.push({
    id: 'reload-' + VERSION, kicker: 'Update ready', sticky: true,
    title: 'Apply the new version',
    text: 'Chrome is still running the old manifest, so tab switching, the focus timer and workspaces are off. This reloads the extension (this tab will close; open a new one).',
    meta: [], no: 'Later', yes: 'Apply update', run: () => chrome.runtime.reload(),
  });
  const dupes = dupeGroups(), dupeCount = dupes.reduce((n, g) => n + g.length - 1, 0);
  if (dupeCount) items.push({
    id: 'dupes', kicker: 'Tab hygiene', title: `Close ${dupeCount} duplicate tab${dupeCount > 1 ? 's' : ''}?`,
    text: 'The same page is open more than once. Keeping one copy of each frees memory.',
    meta: dupes.slice(0, 4).map((g) => ({ icon: fav(g[0].url), label: `${cleanName(g[0].title, g[0].url)} ×${g.length}` })),
    no: 'Keep them', yes: 'Close duplicates', run: closeDupes,
  });
  const stale = S.tabs.filter((t) => !t.active && !t.pinned && !t.audible && t.lastAccessed && Date.now() - t.lastAccessed > 2 * DAY);
  if (stale.length >= 2) items.push({
    id: 'stale', kicker: 'Tab hygiene', title: `${stale.length} tabs untouched for 2+ days`,
    text: 'They stay in Recently closed, so any of them is one click away.',
    meta: stale.slice(0, 4).map((t) => ({ icon: fav(t.url), label: cleanName(t.title, t.url) })),
    no: 'Not now', yes: `Close ${stale.length} tabs`, run: async () => { await chrome.tabs.remove(stale.map((t) => t.id)); toast(`Closed ${stale.length} stale tabs`); },
  });
  if (S.tabs.length >= 15) items.push({
    id: 'save-ws', kicker: 'Workspaces', title: `${S.tabs.length} tabs open. Save this window?`,
    text: 'Save it as a workspace so you can close it with confidence and reopen it later.',
    meta: [], no: 'Later', yes: 'Save workspace', run: () => showWsForm(),
  });
  const t = S.todos.find((x) => !x.done);
  if (t) items.push({
    id: 'todo-' + t.created, kicker: 'To-do', title: t.text.length > 60 ? t.text.slice(0, 58) + '…' : t.text,
    text: t.created ? `On your list for ${ago(t.created)}. Done, or push it down?` : 'Done, or push it down?',
    meta: [], no: 'Snooze', yes: 'Mark done',
    run: () => setDone(t.created, true),
    skip: () => { S.todos.splice(S.todos.indexOf(t), 1); S.todos.push(t); saveTodos(); },
  });
  for (const dt of S.dates.filter((x) => [0, 1].includes(dayDiff(x.date)))) items.push({
    id: `date-${dt.id}-${dt.date}-${dayDiff(dt.date)}`, kicker: 'Coming up', title: `${dt.name} is ${dayDiff(dt.date) ? 'tomorrow' : 'today'}`,
    text: 'From your Dates list. Add a task so it gets done, or just keep it in mind.',
    meta: [], no: 'Okay', yes: 'Add a task', run: () => addTodo(`${dt.name} ${dayDiff(dt.date) ? 'tomorrow' : 'today'} !`),
  });
  if (!S.focus && !(S.focusLog[todayKey()] > 0) && new Date().getHours() >= 8 && has('alarms')) items.push({
    id: 'focus', kicker: 'Focus', title: 'No deep work yet today',
    text: 'Start a 25-minute block. You get a desktop notification when it ends, even if this tab is closed.',
    meta: [], no: 'Later', yes: 'Start 25 min', run: () => startFocus(25),
  });
  brief = items.filter((i) => i.sticky || !dismissed.has(i.id));
  renderNotch(); renderSummary();
}
function renderNotch() {
  const n = brief.length, notch = $('#notch'), cnt = $('#notchCount');
  notch.dataset.has = n > 0;
  if (+cnt.textContent !== n) { cnt.classList.add('bump'); setTimeout(() => cnt.classList.remove('bump'), 300); }
  cnt.textContent = n;
  $('#notchLabel').textContent = !n ? 'All clear' : brief[0].sticky ? 'Update ready' : 'Daily brief';
  $('#notchFaces').innerHTML = brief.flatMap((b) => b.meta.map((m) => m.icon)).slice(0, 3).map((u) => `<img src="${u}" alt="">`).join('');
  const b = brief[0];
  if (!b) { if (notch.dataset.open === 'true') setNotch(false); return; }
  $('#notchKicker').textContent = b.kicker; $('#notchStep').textContent = `1 of ${n}`;
  $('#notchTitle').textContent = b.title; $('#notchText').textContent = b.text;
  $('#notchMeta').innerHTML = b.meta.map((m) => `<span><img src="${m.icon}" alt="">${esc(m.label)}</span>`).join('');
  $('#notchNo').textContent = b.no; $('#notchYes').textContent = b.yes;
}
function setNotch(open) {
  if (open && !brief.length) { toast('All clear. Nothing needs you right now.'); return; }
  const was = $('#notch').dataset.open === 'true';
  $('#notch').dataset.open = open; $('#notchPill').setAttribute('aria-expanded', open);
  if (open && !was) encrypt($('#notchTitle'), brief[0].title, 500);
}
$('#notchPill').addEventListener('click', () => setNotch($('#notch').dataset.open !== 'true'));
async function answer(yes, e) {
  const b = brief[0]; if (!b) return;
  if (yes) { burst(e.clientX, e.clientY); await b.run?.(); } else if (b.skip) b.skip();
  if (!b.sticky || !yes) { dismissed.add(b.id); sessionStorage.setItem('briefDismissed', JSON.stringify([...dismissed])); }
  setNotch(false);
  setTimeout(() => { brief = brief.filter((x) => x.id !== b.id); renderNotch(); renderSummary(); }, 380);
}
$('#notchYes').addEventListener('click', (e) => answer(true, e));
$('#notchNo').addEventListener('click', (e) => answer(false, e));
document.addEventListener('mousedown', (e) => { if (!e.target.closest('#notch')) setNotch(false); });

/* ============================== Preferences changed (Customize panel, or another PC via sync) ============================== */
Prefs.on(() => {
  if (expanded) collapseCard();
  renderQuick(); renderPresets(); applyTitles(false); renderEmail();
  zonesDirty = true; $('#tWords').dataset.v = ''; $('#tFlip').dataset.v = ''; $('#tHM').dataset.v = '';
  renderTime(new Date()); renderFocus();
  requestAnimationFrame(() => { segIndAll(); fitRanked(); });
});

/* ============================== Storage sync ============================== */
chrome.storage.onChanged.addListener((ch) => {
  if (ch.focus) { S.focus = ch.focus.newValue || null; renderFocus(); }
  if (ch.focusLog) { S.focusLog = ch.focusLog.newValue || {}; renderFocus(); buildBrief(); }
});

/* ============================== Boot ============================== */
(async function init() {
  renderQuick(); renderPresets(); loadEmail();
  tick(); setInterval(tick, 1000);

  const d = await store.get(['tools', 'toolsVersion', 'notes', 'pages', 'todos', 'dates', 'later', 'doneLog', 'name', 'workspaces', 'focus', 'focusLog']);
  // No name saved yet: show a neutral default. Click the name on the page to set your own (stored locally only).
  nameEl.textContent = d.name || 'there';
  encrypt(nameEl, nameEl.textContent, 1100);
  // Notes: older versions kept one plain-text note; it becomes the first page.
  S.pages = (d.pages || []).map((p) => ({ ...p, html: cleanHTML(p.html) }));
  if (!S.pages.length) S.pages = [{ id: 1, html: esc(d.notes || '').replace(/\n/g, '<br>') }];
  openPage(+localStorage.getItem('nb.page') && S.pages.some((p) => p.id === +localStorage.getItem('nb.page')) ? +localStorage.getItem('nb.page') : S.pages[0].id);
  requestAnimationFrame(segIndAll); document.fonts?.ready.then(segIndAll);
  S.todos = (d.todos || []).map((t, i) => ({ ...t, created: t.created || Date.now() - i }));
  S.dates = d.dates || []; S.later = d.later || [];
  S.doneLog = d.doneLog || {}; S.workspaces = d.workspaces || [];
  S.focus = d.focus || null; S.focusLog = d.focusLog || {};
  $('[data-card="focus"]').dataset.mode = focusMode();
  $$('#focusMode button').forEach((x) => x.classList.toggle('active', x.dataset.mode === focusMode()));
  renderTodos(); renderDates(); renderLater(); renderWs(); renderFocus();

  const [top] = await Promise.all([loadHistory().catch(() => []), loadTabs().catch(() => {}), loadClosed().catch(() => {})]);

  if (d.tools && d.toolsVersion === 3) {
    S.tools = d.tools;
  } else {
    // First run, or upgrading: rebuild names, drop junk, dedupe, keep the user's order.
    const seen = new Set(), list = [];
    const push = (name, url) => {
      if (isJunk(url)) return;
      const k = toolKey(url); if (seen.has(k)) return; seen.add(k);
      const n = cleanName(name, url);
      list.push({ name: n, url, cat: categorize(url, n) });
    };
    (d.tools || []).forEach((t) => push(t.name, t.url));
    if (!d.tools) {
      (await chrome.topSites.get().catch(() => [])).forEach((s) => push(s.title, s.url));
      DEFAULT_TOOLS.forEach(([n, u]) => push(n, u));
      top.slice(0, 6).forEach((s) => push(s.title, new URL(s.url).origin));
    }
    S.tools = list.slice(0, 18);
    store.set({ tools: S.tools, toolsVersion: 3 });
  }
  renderDock();
  buildBrief();
  if (NEEDS_RELOAD) setTimeout(() => setNotch(true), 900);
  loadHeatmap().catch(() => {});
})();
