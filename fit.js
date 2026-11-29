// Fit-to-screen: the board is laid out for a desktop monitor. On a smaller or more zoomed-in screen
// (a laptop at 125–150% Windows scaling, say), scale the whole UI down so it keeps the same layout
// instead of squashing every card. Loaded in <head> so the first paint is already the right size.
//
// "auto" (default) picks the scale from the window size; a fixed scale can be chosen per device
// from the Display size control. Big screens stay at 100%, so nothing changes where it already fits.
'use strict';
(() => {
  const DESIGN_W = 1440;  // smallest window the full layout is comfortable at…
  const DESIGN_H = 820;   // …in CSS pixels (viewport, not screen)
  const STACKED = 1100;   // below this width styles.css switches to the scrolling 2-column layout
  const MIN = 0.6, MAX = 1.5, STEP = 0.05;
  const KEY = 'uiScale';
  const root = document.documentElement;
  const clamp = (z) => Math.round(Math.min(MAX, Math.max(MIN, z)) * 100) / 100;

  const pref = () => {
    const v = localStorage.getItem(KEY);
    return v && v !== 'auto' && isFinite(+v) ? clamp(+v) : 'auto';
  };
  const autoScale = () => {
    const w = innerWidth, h = innerHeight;
    if (w < STACKED) return 1;  // narrow window: the stacked layout scrolls, no need to shrink
    return clamp(Math.min(1, w / DESIGN_W, h / DESIGN_H));
  };

  let current = 1;
  const listeners = new Set();
  function apply() {
    const p = pref();
    const z = p === 'auto' ? autoScale() : p;
    if (z === current && root.style.zoom) return;
    current = z;
    root.style.zoom = z;
    root.style.setProperty('--ui', z);
    listeners.forEach((fn) => fn(state()));
  }
  const state = () => ({ scale: current, mode: pref() === 'auto' ? 'auto' : 'manual', auto: autoScale() });

  // Public API for app.js. `z()` converts between screen pixels (clientX, getBoundingClientRect,
  // innerWidth) and the board's own pixels: divide screen values by it before writing them to styles.
  window.UI = {
    z: () => current,
    state,
    set(v) { v === 'auto' ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, String(clamp(v))); apply(); },
    bump(dir) { this.set(clamp(current + dir * STEP)); },
    onChange(fn) { listeners.add(fn); },
    MIN, MAX,
  };

  apply();
  addEventListener('resize', apply);
  // Another Notchboard tab changed the size: follow it.
  addEventListener('storage', (e) => { if (e.key === KEY) apply(); if (e.key === FX || e.key === FX_AUTO) applyFx(); });

  /* ---------- Effects: full glass, or lighter on slow GPUs ---------- */
  // 'auto' (default) watches real frame times once and remembers the verdict for this device.
  const FX = 'effects', FX_AUTO = 'effectsAuto';
  const fxPref = () => (['full', 'lite'].includes(localStorage.getItem(FX)) ? localStorage.getItem(FX) : 'auto');
  const fxLite = () => (fxPref() === 'auto' ? localStorage.getItem(FX_AUTO) === 'lite' : fxPref() === 'lite');
  function applyFx() { root.classList.toggle('lite', fxLite()); root.dispatchEvent(new Event('fxchange')); }
  applyFx();

  // Sample ~2 s of frames after the entrance animations. If over 15% of frames miss their slot
  // (>1.7x the typical frame time), this machine can't keep the moving glass smooth.
  function measure() {
    if (fxPref() !== 'auto' || localStorage.getItem(FX_AUTO)) return;
    if (document.hidden) { document.addEventListener('visibilitychange', measure, { once: true }); return; }
    const d = []; let last = 0;
    const tick = (t) => {
      if (document.hidden) return;                 // throttled timings would be meaningless
      if (last) d.push(t - last);
      last = t;
      if (d.length < 120) return requestAnimationFrame(tick);
      const typical = [...d].sort((a, b) => a - b)[d.length >> 1];
      const slow = d.filter((x) => x > typical * 1.7 && x > 20).length / d.length;
      localStorage.setItem(FX_AUTO, slow > 0.15 ? 'lite' : 'full');
      applyFx();
    };
    requestAnimationFrame(tick);
  }
  addEventListener('load', () => setTimeout(measure, 1500));

  Object.assign(window.UI, {
    fx: () => ({ mode: fxPref(), lite: fxLite() }),
    setFx(m) {
      if (m === 'auto') { localStorage.removeItem(FX); localStorage.removeItem(FX_AUTO); setTimeout(measure, 300); }
      else localStorage.setItem(FX, m);
      applyFx();
    },
  });
})();
