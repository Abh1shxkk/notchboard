// Notchboard preferences: theme, background, layout, clock, content.
// Loaded in <head> so the first paint already has the right colours and layout (no flash).
//
// Where things live:
//  - localStorage 'nb.prefs'  instant copy for first paint
//  - chrome.storage.sync      the source of truth, so the same setup follows you to other PCs
//  - localStorage 'nb.wall'   the wallpaper image (too big for sync; per device)
//  - light/dark mode, display size and effects stay per device (fit.js / 'theme').
'use strict';
(() => {
  const root = document.documentElement;
  const KEY = 'nb.prefs', WALL = 'nb.wall';

  const CARDS = ['hero', 'focus', 'time', 'tabs', 'today', 'freq', 'week', 'todo', 'ws', 'notes'];
  const TITLES = { focus: 'Focus', time: 'Time', tabs: 'Tabs', today: 'Today', freq: 'Most used', week: 'Your week', todo: 'To-do', ws: 'Workspaces', notes: 'Scratchpad' };
  // 12 × 6 bento. Each name is a slot; cards are placed into slots (and can swap).
  const CLASSIC = [
    'hero hero hero hero hero hero focus focus focus time time time',
    'hero hero hero hero hero hero focus focus focus time time time',
    'hero hero hero hero hero hero tabs tabs tabs today today today',
    'freq freq freq week week week tabs tabs tabs today today today',
    'freq freq freq week week week tabs tabs tabs todo todo todo',
    'ws ws ws notes notes notes tabs tabs tabs todo todo todo',
  ];
  const TEMPLATES = {
    classic: CLASSIC,
    mirror: CLASSIC.map((r) => r.split(' ').reverse().join(' ')),
    // The greeting card (hero) needs three rows: greeting, search and Resume don't fit in two.
    center: [
      'focus focus focus hero hero hero hero hero hero time time time',
      'focus focus focus hero hero hero hero hero hero time time time',
      'today today today hero hero hero hero hero hero todo todo todo',
      'today today today tabs tabs tabs freq freq freq todo todo todo',
      'week week week tabs tabs tabs freq freq freq todo todo todo',
      'week week week tabs tabs tabs ws ws ws notes notes notes',
    ],
  };

  const DEFAULTS = {
    palette: 'ember', accent: '#ff5b1f',
    bg: 'glow', dim: 0.35,
    density: 'normal', corners: 'soft', glass: 'frosted',
    layout: { preset: 'classic', slots: {}, hidden: [] },
    titles: {},
    quick: [
      { name: 'Gmail', url: 'https://mail.google.com' },
      { name: 'Drive', url: 'https://drive.google.com' },
      { name: 'Calendar', url: 'https://calendar.google.com' },
    ],
    zones: [['UTC', 'UTC'], ['London', 'Europe/London'], ['New York', 'America/New_York']],
    focus: [25, 50, 90, 5],
    engine: 'default', showEmail: true,
    quote: true,
    weather: { city: '', lat: null, lon: null, unit: 'c' },
    // Read by background.js too.
    sleep: { on: false, mins: 60, keep: [] },
    block: { on: true, sites: ['youtube.com', 'instagram.com', 'facebook.com', 'x.com', 'twitter.com', 'reddit.com', 'netflix.com'] },
    screen: { on: true },
    clock: 'digital', hour12: 'auto', seconds: true, dayBar: true,
  };

  const clone = (o) => JSON.parse(JSON.stringify(o));
  const NESTED = ['layout', 'weather', 'sleep', 'block', 'screen'];
  const merge = (p) => {
    const m = { ...clone(DEFAULTS), ...(p || {}) };
    for (const k of NESTED) m[k] = { ...clone(DEFAULTS[k]), ...(p?.[k] || {}) };
    return m;
  };
  let prefs;
  try { prefs = merge(JSON.parse(localStorage.getItem(KEY))); } catch { prefs = merge(); }

  /* ---------- Layout: slots → grid-template-areas ---------- */
  function areas(layout) {
    const tpl = TEMPLATES[layout.preset] || CLASSIC;
    const slots = { ...Object.fromEntries(CARDS.map((c) => [c, c])), ...layout.slots };
    let g = tpl.map((r) => r.split(' ').map((s) => slots[s] || s));
    const rect = (n) => {
      let t = 9, b = -1, l = 99, r = -1;
      g.forEach((row, y) => row.forEach((c, x) => { if (c === n) { t = Math.min(t, y); b = Math.max(b, y); l = Math.min(l, x); r = Math.max(r, x); } }));
      return b < 0 ? null : { t, b, l, r };
    };
    // A hidden card gives its cells to a neighbour that shares a whole edge, so the board stays a
    // clean set of rectangles. With no such neighbour the slot is left empty.
    for (const h of layout.hidden || []) {
      if (h === 'hero') continue;
      const a = rect(h); if (!a) continue;
      const names = [...new Set(g.flat())].filter((n) => n !== h && n !== '.');
      const fit = names.map((n) => [n, rect(n)]).find(([, o]) =>
        (o.t === a.t && o.b === a.b && (o.l === a.r + 1 || o.r === a.l - 1)) ||
        (o.l === a.l && o.r === a.r && (o.t === a.b + 1 || o.b === a.t - 1)));
      g = g.map((row) => row.map((c) => (c === h ? (fit ? fit[0] : '.') : c)));
    }
    const wide = g.map((r) => `"${r.join(' ')}"`).join(' ');
    // Narrow windows: two columns, hero on top, then cards in reading order.
    const order = [...new Set(g.flat())].filter((n) => n !== '.' && n !== 'hero');
    const rows = ['"hero hero"'];
    for (let i = 0; i < order.length; i += 2) rows.push(`"${order[i]} ${order[i + 1] || order[i]}"`);
    // Phones: one column, same order.
    const phone = ['"hero"', ...order.map((n) => `"${n}"`)].join(' ');
    return { wide, narrow: rows.join(' '), phone };
  }

  /* ---------- Apply to the page ---------- */
  function applyMode() {
    const m = localStorage.getItem('theme');
    root.dataset.theme = m === 'dark' || m === 'light' ? m : (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  }
  function apply() {
    const p = prefs, d = root.dataset;
    d.palette = p.palette; d.bg = p.bg; d.density = p.density; d.corners = p.corners; d.glass = p.glass; d.clock = p.clock; d.daybar = p.dayBar === false ? 'off' : 'on';
    root.style.setProperty('--custom', /^#[0-9a-f]{6}$/i.test(p.accent) ? p.accent : '#ff5b1f');
    root.style.setProperty('--dim', String(Math.min(.8, Math.max(0, +p.dim || 0))));
    // 'daily': a new photo each day (picsum.photos serves Unsplash photos; the date is the seed).
    const day = new Date().toLocaleDateString('en-CA').replace(/-/g, '');
    const wall = p.bg === 'image' ? localStorage.getItem(WALL) : p.bg === 'daily' ? `https://picsum.photos/seed/nb${day}/2560/1440` : null;
    if (wall) root.style.setProperty('--wall', `url("${wall}")`); else root.style.removeProperty('--wall');
    const a = areas(p.layout);
    root.style.setProperty('--areas-wide', a.wide);
    root.style.setProperty('--areas-narrow', a.narrow);
    root.style.setProperty('--areas-phone', a.phone);
    d.hide = (p.layout.hidden || []).join(' ');
  }
  applyMode(); apply();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyMode);

  /* ---------- Store + sync ---------- */
  const listeners = new Set();
  const notify = () => listeners.forEach((fn) => { try { fn(prefs); } catch (e) { console.error(e); } });
  const hasSync = () => typeof chrome !== 'undefined' && chrome.storage?.sync;
  let pushTimer;
  function save(push = true) {
    localStorage.setItem(KEY, JSON.stringify(prefs));
    apply(); notify();
    // chrome.storage.sync allows ~120 writes a minute: batch quick edits (typing, sliders).
    if (push && hasSync()) { clearTimeout(pushTimer); pushTimer = setTimeout(() => chrome.storage.sync.set({ prefs }).catch(() => {}), 800); }
  }
  // Every local edit is stamped. A synced value only wins if it is newer, so our own write echoing
  // back (or a slow one from another PC) can never undo a click made in the meantime.
  const newer = (remote) => (remote?._t || 0) > (prefs._t || 0);
  const stamp = () => { prefs._t = Date.now(); };
  if (hasSync()) {
    chrome.storage.sync.get('prefs').then(({ prefs: remote }) => {
      if (!remote) { chrome.storage.sync.set({ prefs }).catch(() => {}); return; }
      if (newer(remote)) { prefs = merge(remote); save(false); }
    }).catch(() => {});
    chrome.storage.onChanged.addListener((ch, area) => {
      if (area !== 'sync' || !ch.prefs?.newValue) return;
      if (newer(ch.prefs.newValue)) { prefs = merge(ch.prefs.newValue); save(false); }
    });
  }

  window.Prefs = {
    CARDS, TITLES, TEMPLATES, DEFAULTS,
    get: () => prefs,
    set(patch) { prefs = merge({ ...prefs, ...patch }); stamp(); save(); },
    setLayout(patch) { prefs = merge({ ...prefs, layout: { ...prefs.layout, ...patch } }); stamp(); save(); },
    reset() { prefs = merge(); stamp(); save(); },
    on(fn) { listeners.add(fn); },
    title: (card) => prefs.titles[card] || TITLES[card] || card,
    // Swap two cards' slots (dragging one onto another).
    swap(a, b) {
      if (a === b || a === 'hero' || b === 'hero') return;
      const slots = { ...Object.fromEntries(CARDS.map((c) => [c, c])), ...prefs.layout.slots };
      const sa = Object.keys(slots).find((s) => slots[s] === a), sb = Object.keys(slots).find((s) => slots[s] === b);
      slots[sa] = b; slots[sb] = a;
      this.setLayout({ slots });
    },
    wallpaper: {
      get: () => localStorage.getItem(WALL),
      set(dataUrl) { try { localStorage.setItem(WALL, dataUrl); } catch { return false; } apply(); notify(); return true; },
      clear() { localStorage.removeItem(WALL); apply(); notify(); },
    },
    applyMode,
  };
})();
