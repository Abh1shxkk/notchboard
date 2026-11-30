// "Focus time" page shown instead of a blocked site while a focus block runs.
'use strict';
const target = new URLSearchParams(location.search).get('u') || '';
let site = '';
try { site = new URL(target).hostname.replace(/^www\./, ''); } catch {}
document.getElementById('site').textContent = site || 'This site';
const RING = 2 * Math.PI * 52;

async function tick() {
  const { focus } = await chrome.storage.local.get('focus');
  const running = focus && !focus.paused && focus.endAt > Date.now();
  if (!running) {                                  // block over (or ended): carry on to the site
    if (/^https?:/i.test(target)) location.replace(target); else history.back();
    return;
  }
  const ms = focus.endAt - Date.now(), total = focus.duration * 6e4;
  document.getElementById('left').textContent = `${String(Math.floor(ms / 6e4)).padStart(2, '0')}:${String(Math.floor((ms % 6e4) / 1000)).padStart(2, '0')}`;
  document.getElementById('fg').style.strokeDashoffset = (RING * (1 - ms / total)).toFixed(2);
  document.title = `Focus · ${document.getElementById('left').textContent} left`;
}
tick(); setInterval(tick, 1000);

document.getElementById('back').addEventListener('click', () => {
  if (history.length > 2) history.go(-2);            // the page before the blocked one
  else location.href = 'newtab.html';
});
document.getElementById('end').addEventListener('click', async () => {
  const { focus, focusLog = {} } = await chrome.storage.local.get(['focus', 'focusLog']);
  if (focus && !focus.paused) {                      // count the minutes actually done
    const done = Math.round((focus.duration * 6e4 - Math.max(0, focus.endAt - Date.now())) / 6e4);
    const k = new Date().toLocaleDateString('en-CA'); focusLog[k] = (focusLog[k] || 0) + Math.max(0, done);
  }
  await chrome.alarms.clear('focus');
  await chrome.storage.local.set({ focus: null, focusLog });
  tick();
});
