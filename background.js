// Notchboard background: things that must work even when no new tab is open.
//  - ends focus blocks and notifies
//  - focus mode: sends distracting sites to a "Focus time" page while a block runs
//  - tab sleep: discards tabs you haven't touched for a while (frees memory; one click wakes them)
//  - screen time: counts how long each site is the active, focused tab (stored locally)
// Settings come from chrome.storage.sync 'prefs' (written by the new tab page's prefs.js).
const todayKey = (d = new Date()) => d.toLocaleDateString('en-CA'); // local YYYY-MM-DD
const host = (u) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.hostname.replace(/^www\./, '') : ''; } catch { return ''; } };
const DEFAULT_BLOCK = ['youtube.com', 'instagram.com', 'facebook.com', 'x.com', 'twitter.com', 'reddit.com', 'netflix.com'];

async function prefs() {
  const { prefs: p = {} } = await chrome.storage.sync.get('prefs').catch(() => ({}));
  return {
    sleep: { on: false, mins: 60, keep: [], ...(p.sleep || {}) },
    block: { on: true, sites: DEFAULT_BLOCK, ...(p.block || {}) },
    screen: { on: true, ...(p.screen || {}) },
  };
}
const matches = (h, list) => !!h && list.some((s) => { s = String(s).trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, ''); return s && (h === s || h.endsWith('.' + s)); });

/* ---------- One alarm drives the periodic work ---------- */
function ensureAlarms() { chrome.alarms.get('tick', (a) => { if (!a) chrome.alarms.create('tick', { periodInMinutes: 1 }); }); }
chrome.runtime.onInstalled.addListener(ensureAlarms);
chrome.runtime.onStartup.addListener(ensureAlarms);
ensureAlarms();

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'focus') return endFocus();
  if (alarm.name === 'tick') { await flushScreen(); await sleepIdle(); }
});

/* ---------- Focus end ---------- */
async function endFocus() {
  const { focus, focusLog = {} } = await chrome.storage.local.get(['focus', 'focusLog']);
  if (!focus || focus.paused) return;
  const k = todayKey();
  focusLog[k] = (focusLog[k] || 0) + focus.duration;
  await chrome.storage.local.set({ focus: null, focusLog });
  chrome.notifications.create('focus-done-' + Date.now(), {
    type: 'basic', iconUrl: 'icon.png', title: 'Focus block complete',
    message: `${focus.duration} minutes done. Stand up, stretch, take five.`, priority: 2,
  });
}

/* ---------- Focus mode: block distracting sites ---------- */
async function focusRunning() {
  const { focus } = await chrome.storage.local.get('focus');
  return focus && !focus.paused && focus.endAt > Date.now() ? focus : null;
}
chrome.tabs.onUpdated.addListener(async (tabId, info, tab) => {
  const url = info.url || (info.status === 'loading' ? tab.url : '');
  const h = host(url);
  if (h && tab.active) noteActive(tab);
  if (!h) return;
  const f = await focusRunning(); if (!f) return;
  const { block } = await prefs();
  if (!block.on || !matches(h, block.sites)) return;
  chrome.tabs.update(tabId, { url: chrome.runtime.getURL('blocked.html') + '?u=' + encodeURIComponent(url) }).catch(() => {});
});

/* ---------- Tab sleep ---------- */
async function sleepIdle(force = false) {
  const { sleep } = await prefs();
  if (!force && !sleep.on) return 0;
  const cutoff = Date.now() - Math.max(1, +sleep.mins || 60) * 60e3;
  const tabs = await chrome.tabs.query({ active: false, discarded: false, pinned: false, audible: false });
  let n = 0;
  for (const t of tabs) {
    const h = host(t.url);
    if (!h || t.status !== 'complete' || matches(h, sleep.keep || [])) continue;
    if (!force && (t.lastAccessed || Date.now()) > cutoff) continue;
    try { await chrome.tabs.discard(t.id); n++; } catch { /* already gone or not discardable */ }
  }
  if (n) { const { slept = {} } = await chrome.storage.local.get('slept'); const k = todayKey(); slept[k] = (slept[k] || 0) + n; await chrome.storage.local.set({ slept }); }
  return n;
}
chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg?.type === 'sleepNow') { sleepIdle(true).then((n) => reply({ n })); return true; }
  if (msg?.type === 'flushScreen') { flushScreen().then(() => reply({ ok: true })); return true; }
  return false;
});

/* ---------- Screen time ---------- */
// "Current" = the active tab of the focused window, while the user isn't idle. Kept in
// storage.session so it survives the service worker being stopped between events.
async function current() { return (await chrome.storage.session.get('cur')).cur || null; }
async function setCurrent(h) { await flushScreen(); await chrome.storage.session.set({ cur: h ? { h, since: Date.now() } : null }); }
async function flushScreen() {
  const cur = await current(); if (!cur) return;
  const now = Date.now();
  // Never count more than ~a minute per flush: a longer gap means the PC slept or Chrome was suspended.
  const secs = Math.min(70, Math.max(0, (now - cur.since) / 1000));
  await chrome.storage.session.set({ cur: { h: cur.h, since: now } });
  const { screen: p } = await prefs(); if (!p.on || secs < 1) return;
  const { screen = {} } = await chrome.storage.local.get('screen');
  const k = todayKey(); screen[k] = screen[k] || {};
  screen[k][cur.h] = Math.round((screen[k][cur.h] || 0) + secs);
  for (const d of Object.keys(screen)) if (d < todayKey(new Date(now - 14 * 864e5))) delete screen[d];   // keep two weeks
  await chrome.storage.local.set({ screen });
}
let lastActive = '';
function noteActive(tab) { const h = host(tab.url); if (h !== lastActive) { lastActive = h; setCurrent(h); } }
chrome.tabs.onActivated.addListener(async ({ tabId }) => { try { noteActive(await chrome.tabs.get(tabId)); } catch {} });
chrome.windows.onFocusChanged.addListener(async (winId) => {
  if (winId === chrome.windows.WINDOW_ID_NONE) { lastActive = ''; return setCurrent(''); }
  const [t] = await chrome.tabs.query({ active: true, windowId: winId }); if (t) { lastActive = ''; noteActive(t); }
});
if (chrome.idle) {
  chrome.idle.setDetectionInterval(120);
  chrome.idle.onStateChanged.addListener(async (state) => {
    if (state !== 'active') { lastActive = ''; return setCurrent(''); }
    const [t] = await chrome.tabs.query({ active: true, lastFocusedWindow: true }); if (t) { lastActive = ''; noteActive(t); }
  });
}
