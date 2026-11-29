// Customize panel + Arrange mode. Everything here edits window.Prefs (prefs.js), which applies the
// change immediately and syncs it to your other PCs. Uses helpers from app.js ($, $$, esc, toast…).
'use strict';
(() => {
  const PALETTES = [
    ['ember', 'Ember', ['#ff5b1f', '#8cc0a4', '#f4c84f', '#e9a48c']],
    ['ocean', 'Ocean', ['#2f6bff', '#6fd3c4', '#a99bff', '#8ec5ff']],
    ['forest', 'Forest', ['#23945a', '#b9d77a', '#e6c35c', '#7cc0a0']],
    ['grape', 'Grape', ['#7c4dff', '#ff8fc7', '#7fb4ff', '#c9a0ff']],
    ['rose', 'Rose', ['#e5396f', '#ffb36b', '#c18cff', '#ff9fb5']],
    ['teal', 'Teal', ['#0d9a9a', '#8bd3ff', '#f7c96b', '#7ee0c3']],
    ['sunset', 'Sunset', ['#e4572e', '#ffc145', '#ff5d8f', '#b07cff']],
    ['mono', 'Mono', ['#2a2a28', '#c9c9c4', '#7d7d78', '#b3b3ae']],
  ];
  const BGS = [['glow', 'Glow', 'Soft colours that drift'], ['calm', 'Calm', 'Same colours, standing still'], ['mesh', 'Mesh', 'Static gradient, lightest'], ['plain', 'Plain', 'Just the base colour'], ['daily', 'Daily photo', 'A new photo every day'], ['image', 'Image', 'Your own wallpaper']];
  const CLOCKS = [['digital', 'Digital', '11:42'], ['analog', 'Analog', '◷'], ['flip', 'Flip', '11 42'], ['words', 'Words', 'Twenty to six']];
  const ENG = [['default', 'Chrome default'], ['google', 'Google'], ['ddg', 'DuckDuckGo'], ['bing', 'Bing'], ['brave', 'Brave'], ['perplexity', 'Perplexity'], ['chatgpt', 'ChatGPT'], ['youtube', 'YouTube']];
  const TZS = (Intl.supportedValuesOf?.('timeZone') || []).concat('UTC');

  const seg = (name, opts, cur) => `<div class="seg c-seg" data-k="${name}" style="grid-template-columns:repeat(${opts.length},1fr)">${opts.map(([v, l]) => `<button type="button" data-v="${v}" class="${String(v) === String(cur) ? 'active' : ''}">${l}</button>`).join('')}</div>`;
  const row = (label, body, hint = '') => `<div class="c-row"><div class="c-lab">${label}${hint ? `<small>${hint}</small>` : ''}</div>${body}</div>`;

  /* ---------- Panel shell ---------- */
  const panel = document.createElement('aside');
  panel.className = 'cz'; panel.id = 'customize'; panel.hidden = true;
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Customize');
  panel.innerHTML = `
    <header class="cz-h"><h2>Customize</h2><button class="cz-x" aria-label="Close">✕</button></header>
    <nav class="seg cz-tabs" id="czTabs"><button class="active" data-tab="theme">Theme</button><button data-tab="layout">Layout</button><button data-tab="clock">Clock</button><button data-tab="content">Content</button><button data-tab="tools">Tools</button></nav>
    <div class="cz-body" id="czBody"></div>
    <footer class="cz-f"><span class="muted">Saved and synced to your Chrome profile</span><button class="btn sm" id="czReset">Reset all</button></footer>`;
  document.body.appendChild(panel);
  let tab = 'theme';

  function render() {
    const p = Prefs.get(), body = $('#czBody');
    const mode = localStorage.getItem('theme') || 'auto';
    if (tab === 'theme') body.innerHTML = `
      ${row('Mode', seg('mode', [['light', 'Light'], ['dark', 'Dark'], ['auto', 'Auto']], mode))}
      <div class="c-row col"><div class="c-lab">Colours</div>
        <div class="swatches">${PALETTES.map(([id, name, c]) => `
          <button type="button" class="sw ${p.palette === id ? 'on' : ''}" data-pal="${id}" title="${name}">
            <span class="dots">${c.map((x) => `<i style="background:${x}"></i>`).join('')}</span><span>${name}</span></button>`).join('')}
          <label class="sw custom ${p.palette === 'custom' ? 'on' : ''}" title="Pick any colour">
            <span class="dots"><i style="background:${esc(p.accent)}"></i><input type="color" id="czAccent" value="${esc(p.accent)}"></span><span>Custom</span></label>
        </div></div>
      <div class="c-row col"><div class="c-lab">Background</div>
        <div class="bgs">${BGS.map(([id, name, d]) => `<button type="button" class="bg-opt ${p.bg === id ? 'on' : ''}" data-bg="${id}"><b>${name}</b><small>${d}</small></button>`).join('')}</div>
        <div class="wall ${p.bg === 'image' ? '' : 'off'}">
          <button type="button" class="btn sm" data-pick="czWall">Upload image</button><input type="file" accept="image/*" id="czWall" hidden>
          ${Prefs.wallpaper.get() ? '<button type="button" class="btn sm" id="czWallX">Remove</button>' : '<span class="muted">JPG or PNG, any size</span>'}
          <label class="dim">Dim <input type="range" min="0" max="0.7" step="0.05" value="${p.dim}" id="czDim"></label>
        </div></div>
      ${row('Cards', seg('glass', [['frosted', 'Frosted glass'], ['solid', 'Solid']], p.glass), 'Solid is lighter on slow laptops')}
      ${row('Corners', seg('corners', [['sharp', 'Sharp'], ['soft', 'Soft'], ['round', 'Round']], p.corners))}
      ${row('Spacing', seg('density', [['tight', 'Tight'], ['normal', 'Normal'], ['airy', 'Airy']], p.density))}`;
    if (tab === 'layout') body.innerHTML = `
      <div class="c-row col"><div class="c-lab">Board<small>Pick a base, then drag cards to swap. Bigger slots make cards bigger.</small></div>
        <div class="tpls">${Object.entries(Prefs.TEMPLATES).map(([id, rows]) => `
          <button type="button" class="tpl ${p.layout.preset === id ? 'on' : ''}" data-tpl="${id}">
            <span class="mini" style="grid-template-areas:${rows.map((r) => `'${r}'`).join(' ')}">${Prefs.CARDS.map((c) => `<i style="grid-area:${c}" class="${c === 'hero' ? 'hero' : ''}"></i>`).join('')}</span>
            <span>${id[0].toUpperCase() + id.slice(1)}</span></button>`).join('')}</div>
        <button type="button" class="btn primary" id="czArrange">Arrange on the board</button></div>
      <div class="c-row col"><div class="c-lab">Cards<small>Rename them, or switch one off. Its space goes to a neighbour.</small></div>
        <ul class="cards-l">${Prefs.CARDS.filter((c) => c !== 'hero').map((c) => `
          <li><label class="tog"><input type="checkbox" data-show="${c}" ${p.layout.hidden.includes(c) ? '' : 'checked'}><i></i></label>
          <input class="txt" data-title="${c}" value="${esc(p.titles[c] || '')}" placeholder="${esc(Prefs.TITLES[c])}" maxlength="24"></li>`).join('')}</ul>
        <button type="button" class="btn sm" id="czLayoutReset">Reset layout and names</button></div>`;
    if (tab === 'clock') body.innerHTML = `
      <div class="c-row col"><div class="c-lab">Clock style</div>
        <div class="clocks">${CLOCKS.map(([id, name, demo]) => `<button type="button" class="clk ${p.clock === id ? 'on' : ''}" data-clock="${id}"><b class="demo-${id}">${demo}</b><span>${name}</span></button>`).join('')}</div></div>
      ${row('Format', seg('hour12', [['auto', 'Auto'], ['12', '12-hour'], ['24', '24-hour']], p.hour12))}
      ${row('Seconds', `<label class="tog"><input type="checkbox" id="czSec" ${p.seconds ? 'checked' : ''}><i></i></label>`)}
      ${row('Day progress', `<label class="tog"><input type="checkbox" id="czDayBar" ${p.dayBar !== false ? 'checked' : ''}><i></i></label>`, 'The bar showing how much of today has passed')}
      <div class="c-row col"><div class="c-lab">World clocks<small>Up to three. Type a city label and pick its time zone.</small></div>
        <datalist id="czTz">${TZS.map((z) => `<option value="${z}">`).join('')}</datalist>
        ${[0, 1, 2].map((i) => { const [l, z] = p.zones[i] || ['', '']; return `
          <div class="pair"><input class="txt" data-zl="${i}" value="${esc(l)}" placeholder="Label" maxlength="14"><input class="txt" data-zt="${i}" value="${esc(z)}" placeholder="e.g. Asia/Tokyo" list="czTz"></div>`; }).join('')}</div>`;
    if (tab === 'content') body.innerHTML = `
      ${row('Your name', `<input class="txt" id="czName" value="${esc(nameEl.textContent === 'there' ? '' : nameEl.textContent)}" placeholder="there" maxlength="24">`)}
      <div class="c-row col"><div class="c-lab">Quick links<small>The buttons next to your greeting. Up to four.</small></div>
        ${p.quick.map((q, i) => `<div class="pair q"><input class="txt" data-qn="${i}" value="${esc(q.name)}" placeholder="Name" maxlength="16"><input class="txt" data-qu="${i}" value="${esc(q.url)}" placeholder="site.com"><button type="button" class="mini-x on" data-qx="${i}" aria-label="Remove">✕</button></div>`).join('')}
        ${p.quick.length < 4 ? '<button type="button" class="btn sm" id="czQAdd">+ Add link</button>' : ''}</div>
      <div class="c-row col"><div class="c-lab">Focus timer presets<small>Minutes, shown as the four buttons on the Focus card.</small></div>
        <div class="nums">${[0, 1, 2, 3].map((i) => `<input class="txt" type="number" min="1" max="240" data-fp="${i}" value="${p.focus[i] ?? ''}">`).join('')}</div></div>
      <div class="c-row col"><div class="c-lab">Weather<small>Shown in the Time card. Uses Open-Meteo (free, no account); only the city’s location is sent.</small></div>
        <form class="pair wx" id="czWxForm"><input class="txt" id="czWxCity" value="${esc(p.weather.city)}" placeholder="Your city, e.g. Meerut"><button class="btn sm" id="czWxFind">${p.weather.lat != null ? 'Change' : 'Set'}</button></form>
        ${p.weather.lat != null ? `<div class="wx-row">${seg('wxunit', [['c', '°C'], ['f', '°F']], p.weather.unit)}<button type="button" class="btn sm" id="czWxOff">Turn off</button></div>` : ''}</div>
      ${row('Daily quote', `<label class="tog"><input type="checkbox" id="czQuote" ${p.quote ? 'checked' : ''}><i></i></label>`, 'Under your greeting. Click it for another.')}
      ${row('Show my email', `<label class="tog"><input type="checkbox" id="czEmail" ${p.showEmail ? 'checked' : ''}><i></i></label>`, 'The Google account Chrome is signed in with')}
      ${row('Search with', `<select class="txt" id="czEngine">${ENG.map(([v, l]) => `<option value="${v}" ${p.engine === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`)}`;
    if (tab === 'tools') body.innerHTML = `
      <div class="c-row col"><div class="c-lab">Tab sleep<small>Tabs you haven’t opened for a while go to sleep: they keep their place but use no memory. Clicking one wakes it.</small></div>
        <div class="tool-row"><label class="tog"><input type="checkbox" id="czSleepOn" ${p.sleep.on ? 'checked' : ''}><i></i></label>
          <span>After</span><select class="txt" id="czSleepMins" ${p.sleep.on ? '' : 'disabled'}>${[15, 30, 60, 120, 240].map((m) => `<option value="${m}" ${+p.sleep.mins === m ? 'selected' : ''}>${m < 60 ? m + ' min' : m / 60 + ' hour' + (m > 60 ? 's' : '')}</option>`).join('')}</select></div>
        <input class="txt" id="czSleepKeep" value="${esc((p.sleep.keep || []).join(', '))}" placeholder="Never sleep: e.g. web.whatsapp.com, mail.google.com"></div>
      <div class="c-row col"><div class="c-lab">Focus blocking<small>While a focus block runs, these sites show a “Focus time” page instead.</small></div>
        <div class="tool-row"><label class="tog"><input type="checkbox" id="czBlockOn" ${p.block.on ? 'checked' : ''}><i></i></label><span>Block distracting sites</span></div>
        <textarea class="txt area" id="czBlockSites" rows="3" placeholder="youtube.com, instagram.com" ${p.block.on ? '' : 'disabled'}>${esc((p.block.sites || []).join(', '))}</textarea></div>
      <div class="c-row col"><div class="c-lab">Screen time<small>Counts time on each site while its tab is the one you’re looking at. Stays on this computer; kept for 14 days.</small></div>
        <div class="tool-row"><label class="tog"><input type="checkbox" id="czScreenOn" ${p.screen.on ? 'checked' : ''}><i></i></label><span>Track screen time</span><button type="button" class="btn sm" id="czScreenClear">Clear history</button></div></div>
      <div class="c-row col"><div class="c-lab">Backup<small>Everything in one file: settings, dock, tasks, dates, notes, workspaces and reading list. Use it to move to a new PC.</small></div>
        <div class="tool-row"><button type="button" class="btn sm primary" id="czExport">Export backup</button><button type="button" class="btn sm" data-pick="czImport">Import backup</button><input type="file" accept=".json,application/json" id="czImport" hidden></div>
        <div class="import-confirm" id="czImportConfirm" hidden></div></div>
      ${row('Tour', '<button type="button" class="btn sm" id="czTour">Show me around</button>', 'The 1-minute walkthrough from the first run')}`;
    $$('.c-seg, .cz-tabs', panel).forEach(segInd);
  }

  /* ---------- Events ---------- */
  const setSeg = (k, v) => {
    if (k === 'mode') { v === 'auto' ? localStorage.removeItem('theme') : localStorage.setItem('theme', v); Prefs.applyMode(); return; }
    if (k === 'wxunit') { Prefs.set({ weather: { ...Prefs.get().weather, unit: v } }); return; }
    Prefs.set({ [k]: v });
  };
  panel.addEventListener('click', async (e) => {
    // Only match elements inside the panel: <html> itself carries data-bg / data-clock / data-palette
    // (that's how prefs are applied), so an unscoped closest() would match it on every click.
    const t = e.target, hit = (sel) => { const el = t.closest(sel); return el && panel.contains(el) ? el : null; };
    if (hit('.cz-x')) return close();
    const tb = hit('[data-tab]');
    if (tb) { tab = tb.dataset.tab; $$('#czTabs button').forEach((b) => b.classList.toggle('active', b === tb)); segInd($('#czTabs')); render(); $('#czBody').scrollTop = 0; return; }
    const sb = hit('.c-seg button');
    if (sb) { setSeg(sb.closest('.c-seg').dataset.k, sb.dataset.v); render(); return; }
    const pal = hit('[data-pal]'); if (pal) { Prefs.set({ palette: pal.dataset.pal }); render(); return; }
    const bg = hit('[data-bg]');
    if (bg) {
      if (bg.dataset.bg === 'image' && !Prefs.wallpaper.get()) { $('#czWall').click(); return; }
      Prefs.set({ bg: bg.dataset.bg }); render(); return;
    }
    if (hit('#czWallX')) { Prefs.wallpaper.clear(); Prefs.set({ bg: 'glow' }); render(); return; }
    const tp = hit('[data-tpl]'); if (tp) { Prefs.setLayout({ preset: tp.dataset.tpl }); render(); return; }
    if (hit('#czArrange')) { close(); arrange(true); return; }
    if (hit('#czLayoutReset')) { Prefs.set({ layout: Prefs.DEFAULTS.layout, titles: {} }); render(); toast('Layout reset'); return; }
    const ck = hit('[data-clock]'); if (ck) { Prefs.set({ clock: ck.dataset.clock }); render(); return; }
    if (hit('#czQAdd')) { Prefs.set({ quick: [...Prefs.get().quick, { name: '', url: '' }] }); render(); $$('[data-qu]', panel).pop()?.focus(); return; }
    const qx = hit('[data-qx]'); if (qx) { const q = [...Prefs.get().quick]; q.splice(+qx.dataset.qx, 1); Prefs.set({ quick: q }); render(); return; }
    const pick = hit('[data-pick]'); if (pick) { $('#' + pick.dataset.pick).click(); return; }
    if (hit('#czWxOff')) { Prefs.set({ weather: { ...Prefs.get().weather, city: '', lat: null, lon: null } }); render(); return; }
    if (hit('#czScreenClear')) { await store.set({ screen: {} }); toast('Screen time history cleared'); return; }
    if (hit('#czTour')) { close(); setTimeout(() => window.Tour?.start(), 280); return; }
    if (hit('#czExport')) { exportBackup(); return; }
    if (hit('#czImportGo')) { applyBackup(); return; }
    if (hit('#czImportNo')) { pendingBackup = null; $('#czImportConfirm').hidden = true; return; }
    if (hit('#czReset')) {
      const before = JSON.parse(JSON.stringify(Prefs.get()));
      Prefs.reset(); render();
      toast('Everything is back to default', { label: 'Undo', run: () => { Prefs.set(before); render(); } });
    }
  });
  // Text fields save as you type (Prefs batches the sync writes).
  panel.addEventListener('input', (e) => {
    const t = e.target, p = Prefs.get();
    if (t.id === 'czAccent') { Prefs.set({ accent: t.value, palette: 'custom' }); $$('.sw', panel).forEach((s) => s.classList.toggle('on', s.classList.contains('custom'))); t.previousElementSibling.style.background = t.value; return; }
    if (t.id === 'czDim') return Prefs.set({ dim: +t.value });
    if (t.dataset.title) return Prefs.set({ titles: { ...p.titles, [t.dataset.title]: t.value.trim() } });
    if (t.dataset.zl || t.dataset.zt) {
      const z = [0, 1, 2].map((i) => [$(`[data-zl="${i}"]`, panel).value.trim(), $(`[data-zt="${i}"]`, panel).value.trim()]).filter(([l, tz]) => l || tz);
      const valid = z.filter(([, tz]) => { try { Intl.DateTimeFormat(undefined, { timeZone: tz }); return true; } catch { return false; } });
      t.classList.toggle('bad', !!t.dataset.zt && !!t.value.trim() && !valid.some(([, tz]) => tz === t.value.trim()));
      return Prefs.set({ zones: valid.map(([l, tz]) => [l || tz.split('/').pop().replace(/_/g, ' '), tz]) });
    }
    if (t.dataset.qn || t.dataset.qu) {
      const q = p.quick.map((x, i) => ({ name: $(`[data-qn="${i}"]`, panel).value.trim(), url: $(`[data-qu="${i}"]`, panel).value.trim() }));
      return Prefs.set({ quick: q });
    }
    if (t.dataset.fp) {
      const f = [0, 1, 2, 3].map((i) => Math.round(+$(`[data-fp="${i}"]`, panel).value)).filter((n) => n >= 1 && n <= 240);
      if (f.length) Prefs.set({ focus: f });
      return;
    }
    if (t.id === 'czName') { nameEl.textContent = t.value.trim() || 'there'; store.set({ name: t.value.trim() }); return; }
    const list = (v) => v.split(/[\s,]+/).map((s) => s.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '')).filter(Boolean);
    if (t.id === 'czSleepKeep') return Prefs.set({ sleep: { ...p.sleep, keep: list(t.value) } });
    if (t.id === 'czBlockSites') return Prefs.set({ block: { ...p.block, sites: list(t.value) } });
  });
  panel.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.dataset.show) {
      const hidden = new Set(Prefs.get().layout.hidden);
      t.checked ? hidden.delete(t.dataset.show) : hidden.add(t.dataset.show);
      Prefs.setLayout({ hidden: [...hidden] });
    }
    if (t.id === 'czSec') Prefs.set({ seconds: t.checked });
    if (t.id === 'czDayBar') Prefs.set({ dayBar: t.checked });
    if (t.id === 'czEmail') Prefs.set({ showEmail: t.checked });
    if (t.id === 'czEngine') Prefs.set({ engine: t.value });
    const p = Prefs.get();
    if (t.id === 'czQuote') Prefs.set({ quote: t.checked });
    if (t.id === 'czSleepOn') { Prefs.set({ sleep: { ...p.sleep, on: t.checked } }); $('#czSleepMins').disabled = !t.checked; }
    if (t.id === 'czSleepMins') Prefs.set({ sleep: { ...p.sleep, mins: +t.value } });
    if (t.id === 'czBlockOn') { Prefs.set({ block: { ...p.block, on: t.checked } }); $('#czBlockSites').disabled = !t.checked; }
    if (t.id === 'czScreenOn') Prefs.set({ screen: { on: t.checked } });
    if (t.id === 'czImport' && t.files[0]) { readBackup(t.files[0]); t.value = ''; }
    if (t.id === 'czWall' && t.files[0]) {
      const ok = await setWallpaper(t.files[0]);
      if (ok) { Prefs.set({ bg: 'image' }); render(); toast('Wallpaper set'); } else toast('Could not use that image');
    }
  });

  // Weather: look the city up (Open-Meteo geocoding), then the Time card shows it.
  panel.addEventListener('submit', async (e) => {
    if (e.target.id !== 'czWxForm') return;
    e.preventDefault();
    const q = $('#czWxCity').value.trim(); if (!q) return;
    $('#czWxFind').textContent = '…';
    const r = await geocode(q).catch(() => null);
    if (!r) { $('#czWxFind').textContent = 'Set'; $('#czWxCity').classList.add('bad'); toast('City not found (or you are offline)'); return; }
    Prefs.set({ weather: { ...Prefs.get().weather, ...r } }); render(); toast(`Weather for ${r.city}`);
  });

  /* ---------- Backup: one JSON file with everything ---------- */
  const BACKUP_KEYS = ['tools', 'toolsVersion', 'todos', 'dates', 'later', 'doneLog', 'pages', 'notes', 'workspaces', 'focusLog', 'name'];
  async function exportBackup() {
    const local = await store.get(BACKUP_KEYS);
    const data = { app: 'notchboard', version: VERSION, exported: new Date().toISOString(), prefs: Prefs.get(), local,
      device: { theme: localStorage.getItem('theme'), wallpaper: Prefs.wallpaper.get() } };
    const a = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' })),
      download: `notchboard-backup-${new Date().toLocaleDateString('en-CA')}.json`,
    });
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('Backup downloaded');
  }
  let pendingBackup = null;
  async function readBackup(file) {
    let data; try { data = JSON.parse(await file.text()); } catch { data = null; }
    if (data?.app !== 'notchboard' || typeof data.local !== 'object') { toast('That file is not a Notchboard backup'); return; }
    pendingBackup = data;
    const l = data.local, n = (x) => (Array.isArray(x) ? x.length : 0);
    const box = $('#czImportConfirm'); box.hidden = false;
    box.innerHTML = `<p>Replace everything here with the backup from <b>${esc(new Date(data.exported).toLocaleString())}</b>?<br>
      <small>${n(l.tools)} dock tools · ${n(l.todos)} tasks · ${n(l.dates)} dates · ${n(l.pages) || (l.notes ? 1 : 0)} notes · ${n(l.workspaces)} workspaces · ${n(l.later)} saved for later</small></p>
      <div class="tool-row"><button type="button" class="btn sm primary" id="czImportGo">Replace</button><button type="button" class="btn sm" id="czImportNo">Cancel</button></div>`;
  }
  async function applyBackup() {
    const data = pendingBackup; if (!data) return;
    const local = Object.fromEntries(Object.entries(data.local).filter(([k]) => BACKUP_KEYS.includes(k)));
    await store.set(local);
    if (data.prefs) Prefs.set(data.prefs);
    if (data.device?.theme) localStorage.setItem('theme', data.device.theme);
    if (data.device?.wallpaper) Prefs.wallpaper.set(data.device.wallpaper);
    toast('Backup restored · reloading');
    setTimeout(() => location.reload(), 700);
  }

  // Store a downscaled JPEG (a 4K photo would not fit in local storage, and doesn't need to).
  async function setWallpaper(file) {
    try {
      const bmp = await createImageBitmap(file);
      for (const [max, q] of [[2560, .85], [1920, .78], [1440, .72]]) {
        const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
        const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
        c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
        if (Prefs.wallpaper.set(c.toDataURL('image/jpeg', q))) return true;
      }
    } catch { /* not an image */ }
    return false;
  }

  /* ---------- Open / close ---------- */
  function open() {
    if (arranging) arrange(false);
    panel.hidden = false; render();
    requestAnimationFrame(() => panel.classList.add('show'));
  }
  function close() {
    panel.classList.remove('show');
    setTimeout(() => { if (!panel.classList.contains('show')) panel.hidden = true; }, 260);
  }
  $('#customBtn').addEventListener('click', () => (panel.hidden ? open() : close()));
  document.addEventListener('pointerdown', (e) => { if (!panel.hidden && !e.target.closest('#customize, #customBtn, .toast')) close(); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!panel.hidden) { e.stopImmediatePropagation(); close(); }
    else if (arranging) { e.stopImmediatePropagation(); arrange(false); }
  }, true);
  Prefs.on(() => { if (!panel.hidden && !panel.contains(document.activeElement)) render(); });

  /* ---------- Arrange mode: drag a card onto another to swap; hide from its corner ---------- */
  let arranging = false, dragging = null;
  const pill = document.createElement('div');
  pill.className = 'arr-pill'; pill.innerHTML = '<span>Drag a card onto another to swap them</span><button class="btn sm primary">Done</button>';
  document.body.appendChild(pill);
  pill.querySelector('button').addEventListener('click', () => arrange(false));
  const movable = () => $$('.board > .card:not(.ghost)').filter((c) => c.dataset.card !== 'hero');
  function arrange(on) {
    arranging = on;
    if (on && expanded) collapseCard();
    document.documentElement.classList.toggle('arranging', on);
    movable().forEach((c) => {
      c.draggable = on;
      $('.arr-tools', c)?.remove();
      if (on) c.insertAdjacentHTML('beforeend', `<div class="arr-tools"><span class="grip">⠿ ${esc(Prefs.title(c.dataset.card))}</span><button class="arr-hide" title="Hide this card">Hide</button></div>`);
    });
    if (on) toast('Arrange mode · Esc or Done to finish');
  }
  // FLIP: cards glide from their old slot to the new one.
  function glide(change) {
    const z = Z(), cards = movable(), before = new Map(cards.map((c) => [c, c.getBoundingClientRect()]));
    change();
    cards.forEach((c) => {
      const a = before.get(c), b = c.getBoundingClientRect(); if (!b.width) return;
      c.animate([{ transform: `translate(${(a.left - b.left) / z}px, ${(a.top - b.top) / z}px) scale(${a.width / b.width}, ${a.height / b.height})`, transformOrigin: '0 0' },
        { transform: 'none', transformOrigin: '0 0' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
    requestAnimationFrame(() => { segIndAll(); fitRanked(); });
  }
  const board = $('.board');
  board.addEventListener('dragstart', (e) => {
    if (!arranging) return;
    const c = e.target.closest('.card'); if (!c || c.dataset.card === 'hero') { e.preventDefault(); return; }
    dragging = c.dataset.card; c.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragging);
  });
  board.addEventListener('dragover', (e) => {
    if (!arranging || !dragging) return;
    const c = e.target.closest('.card'); if (!c || c.dataset.card === 'hero') return;
    e.preventDefault();
    $$('.drop-on').forEach((x) => x !== c && x.classList.remove('drop-on'));
    if (c.dataset.card !== dragging) c.classList.add('drop-on');
  });
  board.addEventListener('drop', (e) => {
    if (!arranging || !dragging) return;
    e.preventDefault();
    const c = e.target.closest('.card'), from = dragging;
    if (c && c.dataset.card !== from && c.dataset.card !== 'hero') glide(() => Prefs.swap(from, c.dataset.card));
  });
  board.addEventListener('dragend', () => { dragging = null; $$('.dragging, .drop-on').forEach((x) => x.classList.remove('dragging', 'drop-on')); });
  board.addEventListener('click', (e) => {
    const h = e.target.closest('.arr-hide'); if (!h || !arranging) return;
    const card = h.closest('.card').dataset.card, prev = [...Prefs.get().layout.hidden];
    glide(() => Prefs.setLayout({ hidden: [...new Set([...prev, card])] }));
    toast(`Hid ${Prefs.title(card)}`, { label: 'Undo', run: () => glide(() => Prefs.setLayout({ hidden: prev })) });
  }, true);

  window.Customize = { open, close, arrange };
})();
