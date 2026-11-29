// Extras: weather, daily quote and the first-run tour. Uses helpers from app.js ($, $$, esc, toast, Z, P…).
'use strict';

/* ============================== Weather (Open-Meteo: free, no key, no account) ============================== */
// Only the coordinates of the city you choose are sent, and only when a city is set.
// Weather codes (WMO) → line icon + label. Inline SVG, so it looks the same on every OS.
const WXI = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  part: '<path d="M8 4.5v1.2M3.8 8.3H5M4.8 5.1l.9.9M10.8 6.1A3.2 3.2 0 0 0 5.4 9.3"/><path d="M8 19h9a3.5 3.5 0 0 0 .3-7 5 5 0 0 0-9.6 1.2A3 3 0 0 0 8 19z"/>',
  cloud: '<path d="M7 19h10a4 4 0 0 0 .4-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 19z"/>',
  fog: '<path d="M7 14h10a3.5 3.5 0 0 0 .3-7 5.5 5.5 0 0 0-10.6 1.4A2.9 2.9 0 0 0 7 14zM4 18h16M7 21h10"/>',
  rain: '<path d="M7 15h10a3.5 3.5 0 0 0 .3-7 5.5 5.5 0 0 0-10.6 1.4A2.9 2.9 0 0 0 7 15zM8 18l-1 3M12 18l-1 3M16 18l-1 3"/>',
  snow: '<path d="M7 15h10a3.5 3.5 0 0 0 .3-7 5.5 5.5 0 0 0-10.6 1.4A2.9 2.9 0 0 0 7 15z"/><path d="M8 19h.01M12 19h.01M16 19h.01M10 22h.01M14 22h.01" stroke-width="3"/>',
  storm: '<path d="M7 15h10a3.5 3.5 0 0 0 .3-7 5.5 5.5 0 0 0-10.6 1.4A2.9 2.9 0 0 0 7 15zM13 15l-2.5 4h3l-2 4"/>',
};
const wxIcon = (k) => `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${WXI[k] || WXI.cloud}</svg>`;
const WX = {
  0: ['sun', 'Clear'], 1: ['sun', 'Mostly clear'], 2: ['part', 'Partly cloudy'], 3: ['cloud', 'Cloudy'], 45: ['fog', 'Fog'], 48: ['fog', 'Fog'],
  51: ['rain', 'Drizzle'], 53: ['rain', 'Drizzle'], 55: ['rain', 'Drizzle'], 56: ['rain', 'Freezing drizzle'], 57: ['rain', 'Freezing drizzle'],
  61: ['rain', 'Rain'], 63: ['rain', 'Rain'], 65: ['rain', 'Heavy rain'], 66: ['rain', 'Freezing rain'], 67: ['rain', 'Freezing rain'],
  71: ['snow', 'Snow'], 73: ['snow', 'Snow'], 75: ['snow', 'Heavy snow'], 77: ['snow', 'Snow grains'], 80: ['rain', 'Showers'], 81: ['rain', 'Showers'],
  82: ['rain', 'Heavy showers'], 85: ['snow', 'Snow showers'], 86: ['snow', 'Snow showers'], 95: ['storm', 'Thunderstorm'], 96: ['storm', 'Thunderstorm'], 99: ['storm', 'Thunderstorm'],
};
async function geocode(name) {
  const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=1&language=en&format=json&name=${encodeURIComponent(name)}`);
  const j = await r.json(); const c = j.results?.[0];
  return c ? { city: [c.name, c.admin1, c.country].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).slice(0, 2).join(', '), lat: c.latitude, lon: c.longitude } : null;
}
async function loadWeather(force = false) {
  const w = P().weather, el = $('#tzName');
  if (w.lat == null) { delete el.dataset.wx; el.title = ''; return; }
  const key = `${w.lat},${w.lon},${w.unit}`;
  let cache = null; try { cache = JSON.parse(localStorage.getItem('nb.wx')); } catch {}
  if (force || !cache || cache.key !== key || Date.now() - cache.at > 30 * 6e4) {
    try {
      const u = `https://api.open-meteo.com/v1/forecast?latitude=${w.lat}&longitude=${w.lon}&current=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1${w.unit === 'f' ? '&temperature_unit=fahrenheit' : ''}`;
      const j = await (await fetch(u)).json();
      cache = { key, at: Date.now(), t: j.current.temperature_2m, code: j.current.weather_code, day: j.current.is_day, hi: j.daily.temperature_2m_max[0], lo: j.daily.temperature_2m_min[0] };
      localStorage.setItem('nb.wx', JSON.stringify(cache));
    } catch { if (!cache || cache.key !== key) { el.dataset.wx = '1'; el.textContent = 'Weather offline'; return; } }
  }
  const [ico, label] = WX[cache.code] || ['cloud', 'Weather'];
  el.dataset.wx = '1';
  el.innerHTML = `<span class="wx">${wxIcon(!cache.day && cache.code <= 1 ? 'moon' : ico)}</span> ${Math.round(cache.t)}° · ${esc(w.city.split(',')[0])}`;
  el.title = `${label} in ${w.city} · high ${Math.round(cache.hi)}°, low ${Math.round(cache.lo)}°`;
}
loadWeather();
setInterval(() => { if (!document.hidden) loadWeather(); }, 10 * 6e4);
let wxKey = JSON.stringify(P().weather);
Prefs.on(() => { const k = JSON.stringify(P().weather); if (k !== wxKey) { wxKey = k; loadWeather(true); } });

/* ============================== Daily quote ============================== */
const QUOTES = [
  ['We suffer more often in imagination than in reality.', 'Seneca'],
  ['It is not that we have a short time to live, but that we waste a lot of it.', 'Seneca'],
  ['The impediment to action advances action. What stands in the way becomes the way.', 'Marcus Aurelius'],
  ['Waste no more time arguing about what a good man should be. Be one.', 'Marcus Aurelius'],
  ['Well done is better than well said.', 'Benjamin Franklin'],
  ['Lost time is never found again.', 'Benjamin Franklin'],
  ['Either write something worth reading or do something worth writing.', 'Benjamin Franklin'],
  ['Make it work, make it right, make it fast.', 'Kent Beck'],
  ['Simple things should be simple, complex things should be possible.', 'Alan Kay'],
  ['The best way to predict the future is to invent it.', 'Alan Kay'],
  ['Premature optimization is the root of all evil.', 'Donald Knuth'],
  ['Talk is cheap. Show me the code.', 'Linus Torvalds'],
  ['Programs must be written for people to read, and only incidentally for machines to execute.', 'Harold Abelson'],
  ['Simplicity is prerequisite for reliability.', 'Edsger W. Dijkstra'],
  ['The journey of a thousand miles begins with one step.', 'Lao Tzu'],
  ['Knowing others is intelligence; knowing yourself is true wisdom.', 'Lao Tzu'],
  ['We are what we repeatedly do.', 'Will Durant'],
  ['The unexamined life is not worth living.', 'Socrates'],
  ['Well begun is half done.', 'Aristotle'],
  ['Stay hungry. Stay foolish.', 'Whole Earth Catalog'],
  ['You can’t use up creativity. The more you use, the more you have.', 'Maya Angelou'],
  ['The only way to do great work is to love what you do.', 'Steve Jobs'],
  ['Start where you are. Use what you have. Do what you can.', 'Arthur Ashe'],
  ['Perfection is achieved not when there is nothing more to add, but when there is nothing left to take away.', 'Antoine de Saint-Exupéry'],
  ['He who has a why to live can bear almost any how.', 'Friedrich Nietzsche'],
  ['Imagination is more important than knowledge.', 'Albert Einstein'],
  ['Life is like riding a bicycle. To keep your balance you must keep moving.', 'Albert Einstein'],
  ['Genius is one percent inspiration and ninety-nine percent perspiration.', 'Thomas Edison'],
  ['Be so good they can’t ignore you.', 'Steve Martin'],
  ['Nothing in life is to be feared, it is only to be understood.', 'Marie Curie'],
  ['Any sufficiently advanced technology is indistinguishable from magic.', 'Arthur C. Clarke'],
  ['Simplify, then add lightness.', 'Colin Chapman'],
  ['Measure twice, cut once.', 'Proverb'],
  ['Rome wasn’t built in a day.', 'Proverb'],
  ['Slow is smooth, and smooth is fast.', 'Proverb'],
  ['Fortune favours the bold.', 'Latin proverb'],
  ['The best time to plant a tree was twenty years ago. The second best time is now.', 'Proverb'],
  ['Not all those who wander are lost.', 'J. R. R. Tolkien'],
];
let quoteOffset = 0;
function renderQuote() {
  const el = $('#quote');
  el.hidden = !P().quote; if (el.hidden) return;
  const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
  const [q, who] = QUOTES[(day + quoteOffset) % QUOTES.length];
  el.innerHTML = `“${esc(q)}” <span>— ${esc(who)}</span>`;
}
$('#quote').addEventListener('click', () => { quoteOffset++; renderQuote(); });
renderQuote();
Prefs.on(renderQuote);

/* ============================== First-run tour ============================== */
const TOUR = [
  ['#gooey', 'Search everything', 'Your tools, open tabs, 30 days of history and the web, from one box. Press / to jump here.'],
  ['#dock', 'Your dock', 'Your tools. A dot means it’s already open, and a click switches to that tab instead of opening another. Alt+1–9 opens them by position.'],
  ['#notch', 'Daily brief', 'One question at a time: duplicate tabs, stale tabs, today’s task, a focus block. Press B to open it.'],
  ['.board > [data-card="tabs"]', 'Tabs, Later and sleep', 'See every open tab, save one for later, group them by type, or put idle tabs to sleep to free memory.'],
  ['.board > [data-card="focus"]', 'Focus', 'Start a block and distracting sites are blocked until it ends. There’s a stopwatch here too.'],
  ['#customBtn', 'Make it yours', 'Colours, wallpaper, layout, clock style, quick links, weather and more. Drag cards around with Arrange.'],
  ['#paletteBtn', 'Jump to anything', 'Ctrl+K opens the command palette: every action and setting, by typing. That’s it. Enjoy!'],
];
let tourStep = -1;
const tour = document.createElement('div');
tour.className = 'tour'; tour.hidden = true;
tour.innerHTML = '<div class="tour-hole"></div><div class="tour-tip" role="dialog" aria-live="polite"><small id="tourN"></small><h3 id="tourT"></h3><p id="tourP"></p><div class="tour-row"><button class="btn sm" id="tourSkip">Skip</button><span></span><button class="btn sm" id="tourBack">Back</button><button class="btn sm primary" id="tourNext">Next</button></div></div>';
document.body.appendChild(tour);
function showStep(i) {
  tourStep = i;
  const [sel, title, text] = TOUR[i], target = $(sel);
  if (!target || !target.getClientRects().length) return i + 1 < TOUR.length ? showStep(i + 1) : endTour();
  const z = Z(), r = target.getBoundingClientRect(), pad = 8;
  const hole = $('.tour-hole', tour), tip = $('.tour-tip', tour);
  Object.assign(hole.style, { left: (r.left - pad) / z + 'px', top: (r.top - pad) / z + 'px', width: (r.width + pad * 2) / z + 'px', height: (r.height + pad * 2) / z + 'px' });
  $('#tourN').textContent = `${i + 1} of ${TOUR.length}`; $('#tourT').textContent = title; $('#tourP').textContent = text;
  $('#tourBack').hidden = i === 0; $('#tourNext').textContent = i === TOUR.length - 1 ? 'Done' : 'Next';
  // Tip goes below the target if there's room, otherwise above; kept inside the window.
  const vw = innerWidth / z, vh = innerHeight / z, tw = 320, th = tip.offsetHeight || 160;
  let top = (r.bottom + pad + 12) / z; if (top + th > vh - 10) top = Math.max(10, (r.top - pad - 12) / z - th);
  const left = Math.min(vw - tw - 10, Math.max(10, (r.left + r.width / 2) / z - tw / 2));
  Object.assign(tip.style, { top: top + 'px', left: left + 'px' });
  tip.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
}
function startTour() { if (window.Customize) Customize.close(); tour.hidden = false; showStep(0); }
function endTour() { tour.hidden = true; tourStep = -1; localStorage.setItem('nb.toured', '1'); }
$('#tourNext').addEventListener('click', () => (tourStep + 1 < TOUR.length ? showStep(tourStep + 1) : endTour()));
$('#tourBack').addEventListener('click', () => tourStep > 0 && showStep(tourStep - 1));
$('#tourSkip').addEventListener('click', endTour);
tour.addEventListener('click', (e) => { if (e.target === tour || e.target.classList.contains('tour-hole')) endTour(); });
document.addEventListener('keydown', (e) => {
  if (tour.hidden) return;
  if (e.key === 'Escape') { e.stopImmediatePropagation(); endTour(); }
  else if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); $('#tourNext').click(); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); $('#tourBack').click(); }
}, true);
addEventListener('resize', () => { if (tourStep >= 0) showStep(tourStep); });
if (!localStorage.getItem('nb.toured')) setTimeout(() => { if (!localStorage.getItem('nb.toured')) startTour(); }, 1400);
ACTIONS.push({ glyph: '?', title: 'Take the tour', alias: 'help tour guide intro onboarding how', kind: 'action', run: startTour });
window.Tour = { start: startTour, end: endTour };
