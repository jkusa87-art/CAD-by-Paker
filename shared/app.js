/* CAD by Paker — przeglądarka rysunków 2D (komputer, Android, strona) */
(function () {
  const C = window.PakerCad;
  const desktop = !!(window.paker && window.paker.saveAs), android = !!(window.PakerAndroid && window.PakerAndroid.saveFile);
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem('paker-cad-' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('paker-cad-' + k, JSON.stringify(v)); } catch (e) { /* brak miejsca */ } },
  };
  const I = window.PakerI18n;
  const LANG = I.pick(store.get('lang', ''), navigator.languages && navigator.languages.length ? navigator.languages : navigator.language);
  const T = I.translator(LANG);
  const NAME = I.APP_NAMES[LANG] || I.APP_NAMES.en;
  document.documentElement.lang = LANG; document.title = NAME;
  if (android && window.PakerAndroid.setLang) window.PakerAndroid.setLang(LANG);
  const MAX_FILE = 150 * 1048576;
  const NOTES = { truncated: 'Pominięto część danych: rysunek jest zbyt duży.', deep: 'Zbyt głęboko zagnieżdżone bloki – część pominięto.', hatch: 'Kreskowania (HATCH) nie są rysowane.', other: 'Część obiektów (obrazy, bryły 3D, linie wiodące) nie jest obsługiwana.', macro: 'Część makr apertur Gerbera nie jest obsługiwana.', clear: 'Polaryzacja „clear” w Gerberze jest pominięta.', repeat: 'Powtórzenia (step & repeat) w Gerberze nie są obsługiwane.', pe: 'Binarny HPGL (PE) nie jest obsługiwany.', script: 'SVG zawiera skrypty – nie są uruchamiane.', bad: 'Część obiektów była uszkodzona i została pominięta.' };

  const prefs = Object.assign({ light: false, text: true }, store.get('prefs', {}));
  $('#app').innerHTML = `
  <header>
    <img class="logo" src="icon.png" alt="">
    <div><h1>${esc(NAME)}</h1><small>${T(I.TAGLINE_KEY)}</small></div>
    <div class="sp"></div>
    <select id="lang" style="width:auto" aria-label="${T('Język')}">${Object.keys(I.NAMES).map((c) => `<option value="${c}"${c === LANG ? ' selected' : ''}>${I.NAMES[c]}</option>`).join('')}</select>
  </header>
  <div class="cadbar">
    <button class="btn pri sm" id="bOpen">${T('Otwórz…')}</button>
    <button class="btn sm" id="bFit">${T('Dopasuj')}</button>
    <button class="btn sm" id="bAll">${T('Cały rysunek')}</button>
    <button class="btn sm" id="bMeas" aria-pressed="false">${T('Zmierz')}</button>
    <button class="btn sm" id="bBg">${T('Tło')}</button>
    <label class="chk"><input type="checkbox" id="cTxt"> ${T('Teksty')}</label>
    <button class="btn sm" id="bPng">${T('Zapisz PNG')}</button>
    <button class="btn sm" id="bSide" aria-label="${T('Warstwy')}">☰</button>
    <input type="file" id="fIn" multiple hidden accept=".dxf,.svg,.plt,.hpgl,.hgl,.gbr,.ger,.gtl,.gbl,.gts,.gbs,.gto,.gbo,.gtp,.gbp,.gko,.gm1,.gml,.drl,.xln,.exc,.art,.pho,.cmp,.sol,.txt,.dwg">
  </div>
  <div id="err" class="bad" hidden></div>
  <div class="cadmain">
    <div class="stage" id="stage"><canvas id="cv" role="img" aria-label="${esc(NAME)}"></canvas>
      <div class="empty" id="empty">${T('Przeciągnij tu rysunki (DXF, Gerber, Excellon, HPGL, SVG) albo użyj przycisku.')}</div>
      <div class="hud" id="hud"></div></div>
    <aside class="side" id="side"><h2>${T('Warstwy')}</h2><div id="files"></div><div id="info" class="note"></div><div id="notes" class="note warnbox" hidden></div></aside>
  </div>
  <div class="foot">${T('Wszystko dzieje się lokalnie – nic nie jest wysyłane.')} <a href="https://jkusa87-art.github.io/" target="_blank" rel="noopener">${T('Program z rodziny Paker')}</a></div>`;
  $('#lang').onchange = (e) => { store.set('lang', e.target.value); location.reload(); };
  $('#cTxt').checked = prefs.text;

  let toastT = 0;
  function toast(m) { let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); } t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 3000); }
  const showErr = (list) => { const e = $('#err'); e.textContent = list.join('\n'); e.hidden = !list.length; };

  /* ====================== dokumenty ====================== */
  const docs = []; let uid = 1;
  const cv = $('#cv'), ctx = cv.getContext('2d'), stage = $('#stage');
  let W = 0, H = 0, dpr = 1;
  const view = { s: 1, ox: 0, oy: 0 };
  const fg = () => (prefs.light ? '#1b1f27' : '#e9edf3');
  const bg = () => (prefs.light ? '#ffffff' : '#12151c');

  function buildCache(l) {
    const groups = new Map();
    const g = (kind, color, w) => { const k = kind + '|' + (color || '') + '|' + (w || 0); let o = groups.get(k); if (!o) { o = { kind, color: color || null, w: w || 0, path: new Path2D() }; groups.set(k, o); } return o.path; };
    for (const o of l.polys) { const p = g('s', o.c || l.color, o.w), a = o.p; p.moveTo(a[0], a[1]); for (let i = 2; i < a.length; i += 2) p.lineTo(a[i], a[i + 1]); if (o.closed) p.closePath(); }
    for (const o of l.fills) { const p = g('f', o.c || l.color), a = o.p; p.moveTo(a[0], a[1]); for (let i = 2; i < a.length; i += 2) p.lineTo(a[i], a[i + 1]); p.closePath(); }
    for (const o of l.holes) if (o.r > 0) { const p = g('f', l.color); p.moveTo(o.x + o.r, o.y); p.arc(o.x, o.y, o.r, 0, Math.PI * 2); }
    l._cache = Array.from(groups.values());
  }
  function draw() {
    raf = 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = bg(); ctx.fillRect(0, 0, cv.width, cv.height);
    for (const d of docs) {
      if (d.doc.img) { if (d.img && d.imgOk && d.vis.get('SVG') !== false) { ctx.setTransform(view.s * dpr, 0, 0, -view.s * dpr, view.ox * dpr, view.oy * dpr); ctx.scale(1, -1); if (prefs.light === false) { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, d.doc.img.w, d.doc.img.h); } ctx.drawImage(d.img, 0, 0, d.doc.img.w, d.doc.img.h); } continue; }
      for (const l of d.doc.layers.values()) {
        if (d.vis.get(l.name) === false) continue;
        if (!l._cache) buildCache(l);
        ctx.setTransform(view.s * dpr, 0, 0, -view.s * dpr, view.ox * dpr, view.oy * dpr);
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        for (const gp of l._cache) {
          const col = gp.color || fg();
          if (gp.kind === 'f') { ctx.fillStyle = col; ctx.globalAlpha = d.doc.kind === 'gerber' ? 0.9 : 1; ctx.fill(gp.path); ctx.globalAlpha = 1; }
          else { ctx.strokeStyle = col; ctx.lineWidth = Math.max(gp.w, 1.1 / view.s); ctx.stroke(gp.path); }
        }
        ctx.fillStyle = l.color || fg();
        for (const o of l.holes) if (o.r * view.s < 1) ctx.fillRect(o.x - 0.6 / view.s, o.y - 0.6 / view.s, 1.2 / view.s, 1.2 / view.s);
        if (prefs.text && l.texts.length) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          for (const t of l.texts) {
            const px = t.h * view.s; if (px < 4 || px > 600) continue;
            const sx = t.x * view.s + view.ox, sy = -t.y * view.s + view.oy; if (sx < -200 || sy < -200 || sx > W + 200 || sy > H + 200) continue;
            ctx.save(); ctx.translate(sx, sy); ctx.rotate(-t.rot); ctx.font = px + 'px sans-serif'; ctx.fillStyle = t.c || l.color || fg(); ctx.fillText(t.s, 0, 0); ctx.restore();
          }
        }
      }
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (meas.a) {
      const a = toScreen(meas.a), b = meas.b ? toScreen(meas.b) : (meas.hover ? toScreen(meas.hover) : null);
      ctx.strokeStyle = '#ff9f1a'; ctx.fillStyle = '#ff9f1a'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(a[0], a[1], 4, 0, 7); ctx.fill();
      if (b) { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.beginPath(); ctx.arc(b[0], b[1], 4, 0, 7); ctx.fill(); }
    }
  }
  let raf = 0; const redraw = () => { if (!raf) raf = requestAnimationFrame(draw); };
  const toScreen = (p) => [p[0] * view.s + view.ox, -p[1] * view.s + view.oy];
  const toWorld = (x, y) => [(x - view.ox) / view.s, -(y - view.oy) / view.s];

  function resize() {
    dpr = window.devicePixelRatio || 1; const r = stage.getBoundingClientRect(); W = Math.max(50, r.width); H = Math.max(50, r.height);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; redraw();
  }
  window.addEventListener('resize', resize);

  function bboxOf(full) {
    let b = null;
    for (const d of docs) { const x = full ? d.doc.bounds() : d.doc.fitBounds(); if (!x) continue; b = b ? { x0: Math.min(b.x0, x.x0), y0: Math.min(b.y0, x.y0), x1: Math.max(b.x1, x.x1), y1: Math.max(b.y1, x.y1) } : x; }
    return b;
  }
  function fit(full) {
    const b = bboxOf(full); if (!b) { view.s = 1; view.ox = W / 2; view.oy = H / 2; redraw(); return; }
    const w = Math.max(b.x1 - b.x0, 1e-9), h = Math.max(b.y1 - b.y0, 1e-9), pad = 24;
    view.s = Math.min((W - pad * 2) / w, (H - pad * 2) / h); if (!isFinite(view.s) || view.s <= 0) view.s = 1;
    view.ox = (W - w * view.s) / 2 - b.x0 * view.s; view.oy = (H + h * view.s) / 2 + b.y0 * view.s; redraw();
  }
  function zoomAt(px, py, f) {
    const w = toWorld(px, py); view.s = Math.min(Math.max(view.s * f, 1e-6), 1e9);
    view.ox = px - w[0] * view.s; view.oy = py + w[1] * view.s; redraw();
  }

  /* ====================== wczytywanie ====================== */
  const errMsg = (e, name) => {
    if (e && e.code === 'dwg') return name + ': ' + T('Plik DWG ({v}) nie jest jeszcze obsługiwany – zapisz go w AutoCADzie lub innym programie jako DXF.', { v: e.version || '?' });
    if (e && e.code === 'dxfbin') return name + ': ' + T('Binarny DXF nie jest obsługiwany – zapisz jako DXF tekstowy (ASCII).');
    if (e && e.code === 'unknown') return name + ': ' + T('Nieznany format pliku.');
    if (e && e.message === 'badsvg') return name + ': ' + T('To nie jest prawidłowy plik SVG.');
    return name + ': ' + T('Nie udało się odczytać pliku');
  };
  async function addFiles(files) {
    const errs = []; let n = 0;
    for (const f of files) {
      if (f.size > MAX_FILE) { errs.push(f.name + ': ' + T('Plik jest za duży (limit {s}).', { s: '150 MB' })); continue; }
      try {
        const bytes = new Uint8Array(await f.arrayBuffer()); await new Promise((r) => setTimeout(r, 0));
        const doc = C.parse(f.name, bytes), d = { id: uid++, doc, vis: new Map(), img: null, imgOk: false };
        if (doc.img) { d.img = new Image(); d.url = URL.createObjectURL(new Blob([doc.img.text], { type: 'image/svg+xml' })); d.img.onload = () => { d.imgOk = true; redraw(); }; d.img.onerror = () => { errs.push(f.name + ': ' + T('To nie jest prawidłowy plik SVG.')); showErr(errs); }; d.img.src = d.url; }
        docs.push(d); n++;
      } catch (e) { errs.push(errMsg(e, f.name)); }
    }
    showErr(errs); renderSide(); if (n) { fit(false); toast(T('Dodano: {n}', { n })); }
    updateEmpty();
  }
  function removeDoc(id) { const i = docs.findIndex((d) => d.id === id); if (i < 0) return; if (docs[i].url) URL.revokeObjectURL(docs[i].url); docs.splice(i, 1); renderSide(); updateEmpty(); redraw(); }
  const updateEmpty = () => { $('#empty').hidden = docs.length > 0; };

  function renderSide() {
    const host = $('#files'); host.innerHTML = '';
    for (const d of docs) {
      const box = document.createElement('div'); box.className = 'fgrp';
      const cnt = d.doc.counts();
      box.innerHTML = `<div class="fh"><b title="${esc(d.doc.name)}">${esc(d.doc.name)}</b><button class="btn sm" data-rm="${d.id}" aria-label="${T('Usuń')}">✕</button></div>`;
      for (const l of d.doc.layers.values()) {
        const n = l.polys.length + l.fills.length + l.texts.length + l.holes.length;
        const row = document.createElement('label'); row.className = 'lyr';
        const sw = l.color || (prefs.light ? '#1b1f27' : '#e9edf3');
        row.innerHTML = `<input type="checkbox" ${d.vis.get(l.name) === false ? '' : 'checked'}><i style="background:${esc(sw)}"></i><span>${esc(l.name)}</span><small>${n}</small>`;
        row.querySelector('input').onchange = (e) => { d.vis.set(l.name, e.target.checked); redraw(); };
        box.appendChild(row);
      }
      box.title = [d.doc.kind, cnt.polys + '/' + cnt.fills + '/' + cnt.holes].join(' ');
      host.appendChild(box);
    }
    host.onclick = (e) => { const b = e.target.closest('[data-rm]'); if (b) removeDoc(+b.dataset.rm); };
    const b = bboxOf(true), u = docs.map((d) => d.doc.units).find(Boolean) || '';
    const parts = [];
    if (b) parts.push(T('Rozmiar: {w} × {h}', { w: C.fmtLen(b.x1 - b.x0, u), h: C.fmtLen(b.y1 - b.y0, u) }));
    if (u) parts.push(T('Jednostki: {u}', { u }));
    $('#info').textContent = parts.join(' · ');
    const notes = []; for (const d of docs) for (const n of d.doc.notes) if (NOTES[n] && notes.indexOf(n) < 0) notes.push(n);
    $('#notes').hidden = !notes.length; $('#notes').innerHTML = notes.map((n) => esc(T(NOTES[n]))).join('<br>');
  }

  /* ====================== pomiar ====================== */
  const meas = { on: false, a: null, b: null, hover: null };
  function snap(sx, sy) {
    let best = null, bd = 12 * 12;
    const w = toWorld(sx, sy);
    for (const d of docs) for (const l of d.doc.layers.values()) {
      if (d.vis.get(l.name) === false) continue;
      for (const o of l.polys) { const p = o.p; for (let i = 0; i < p.length; i += 2) { const q = toScreen([p[i], p[i + 1]]), dd = (q[0] - sx) * (q[0] - sx) + (q[1] - sy) * (q[1] - sy); if (dd < bd) { bd = dd; best = [p[i], p[i + 1]]; } } }
      for (const o of l.holes) { const q = toScreen([o.x, o.y]), dd = (q[0] - sx) * (q[0] - sx) + (q[1] - sy) * (q[1] - sy); if (dd < bd) { bd = dd; best = [o.x, o.y]; } }
    }
    return best || w;
  }
  function measText() {
    if (!meas.a) return T('Kliknij pierwszy punkt');
    if (!meas.b) return T('Kliknij drugi punkt');
    const u = docs.map((d) => d.doc.units).find(Boolean) || '', dx = meas.b[0] - meas.a[0], dy = meas.b[1] - meas.a[1];
    return T('Odległość {d} (dx {dx}, dy {dy}), kąt {a}°', { d: C.fmtLen(Math.hypot(dx, dy), u), dx: C.fmtLen(dx, ''), dy: C.fmtLen(dy, ''), a: (Math.atan2(dy, dx) * 180 / Math.PI).toFixed(2) });
  }
  function setMeas(on) { meas.on = on; meas.a = meas.b = meas.hover = null; $('#bMeas').setAttribute('aria-pressed', on); $('#bMeas').classList.toggle('pri', on); stage.style.cursor = on ? 'crosshair' : 'grab'; $('#hud').textContent = on ? measText() : ''; redraw(); }
  $('#bMeas').onclick = () => setMeas(!meas.on);

  /* ====================== interakcja ====================== */
  const pts = new Map(); let drag = null, pinch = 0;
  const rel = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); const p = rel(e); pts.set(e.pointerId, p); drag = { x: p[0], y: p[1], moved: false, ox: view.ox, oy: view.oy }; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  cv.addEventListener('pointermove', (e) => {
    const p = rel(e); if (pts.has(e.pointerId)) pts.set(e.pointerId, p);
    const w = toWorld(p[0], p[1]); const u = docs.map((d) => d.doc.units).find(Boolean) || '';
    if (!meas.on || !meas.a || meas.b) $('#hud').textContent = meas.on ? measText() : 'X ' + C.fmtLen(w[0], '') + '  Y ' + C.fmtLen(w[1], u);
    if (meas.on && meas.a && !meas.b) { meas.hover = snap(p[0], p[1]); const dx = meas.hover[0] - meas.a[0], dy = meas.hover[1] - meas.a[1]; $('#hud').textContent = T('Odległość {d} (dx {dx}, dy {dy}), kąt {a}°', { d: C.fmtLen(Math.hypot(dx, dy), u), dx: C.fmtLen(dx, ''), dy: C.fmtLen(dy, ''), a: (Math.atan2(dy, dx) * 180 / Math.PI).toFixed(2) }); redraw(); }
    if (!drag || !pts.has(e.pointerId)) return;
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch > 0) zoomAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, d / pinch); pinch = d; drag.moved = true; return; }
    if (Math.abs(p[0] - drag.x) + Math.abs(p[1] - drag.y) > 3) drag.moved = true;
    if (drag.moved) { view.ox = drag.ox + p[0] - drag.x; view.oy = drag.oy + p[1] - drag.y; redraw(); }
  });
  const up = (e) => {
    const p = rel(e), was = drag; pts.delete(e.pointerId); if (pts.size < 2) pinch = 0;
    if (pts.size === 0) drag = null;
    if (was && !was.moved && meas.on && e.type === 'pointerup') { const q = snap(p[0], p[1]); if (!meas.a || meas.b) { meas.a = q; meas.b = null; meas.hover = null; } else meas.b = q; $('#hud').textContent = measText(); redraw(); }
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); const p = rel(e); zoomAt(p[0], p[1], Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0015))); }, { passive: false });
  cv.addEventListener('dblclick', () => fit(false));
  window.addEventListener('keydown', (e) => { if (/INPUT|SELECT|TEXTAREA/.test((e.target || {}).tagName || '')) return; if (e.key === 'f' || e.key === 'F') fit(false); else if (e.key === 'm' || e.key === 'M') setMeas(!meas.on); else if (e.key === 'Escape') setMeas(false); });

  $('#bFit').onclick = () => fit(false); $('#bAll').onclick = () => fit(true);
  $('#bBg').onclick = () => { prefs.light = !prefs.light; store.set('prefs', prefs); renderSide(); redraw(); };
  $('#cTxt').onchange = (e) => { prefs.text = e.target.checked; store.set('prefs', prefs); redraw(); };
  $('#bSide').onclick = () => $('#side').classList.toggle('open');
  $('#bOpen').onclick = () => $('#fIn').click();
  $('#fIn').onchange = (e) => { const fs = [...e.target.files]; e.target.value = ''; addFiles(fs); };
  window.addEventListener('dragover', (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); stage.classList.add('over'); } });
  window.addEventListener('dragleave', () => stage.classList.remove('over'));
  window.addEventListener('drop', (e) => { stage.classList.remove('over'); if (e.dataTransfer && e.dataTransfer.files.length) { e.preventDefault(); addFiles([...e.dataTransfer.files]); } });

  /* ====================== PNG ====================== */
  $('#bPng').onclick = () => {
    if (!docs.length) return;
    draw();
    cv.toBlob(async (blob) => {
      if (!blob) return; const name = (docs[0].doc.name.replace(/\.[^.]+$/, '') || 'rysunek') + '.png';
      try {
        const buf = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000)); const b64 = btoa(s);
        if (desktop) { await window.paker.saveAs(name, b64); }
        else if (android) { if (window.PakerAndroid.saveFile(b64, name, 'image/png')) toast(T('Zapisano')); }
        else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
      } catch (e) { toast(T('Nie udało się zapisać pliku')); }
    }, 'image/png');
  };

  window.pakerPause = () => {};
  setMeas(false); new ResizeObserver(resize).observe(stage); resize(); fit(false); updateEmpty();
})();
