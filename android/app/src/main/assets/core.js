/* CAD by Paker — rdzeń: odczyt DXF, Gerber (RS-274X), Excellon, HPGL i SVG do prostego modelu 2D */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PakerCad = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const MAX_PTS = 6000000, MAX_TEXTS = 30000, TAU = Math.PI * 2;
  const DWG = { AC1009: 'R12', AC1012: 'R13', AC1014: 'R14', AC1015: '2000', AC1018: '2004', AC1021: '2007', AC1024: '2010', AC1027: '2013', AC1032: '2018' };

  /* ---------- dokument ---------- */
  function Doc(name, kind) { this.name = name; this.kind = kind; this.layers = new Map(); this.units = ''; this.notes = []; this.npts = 0; this.img = null; }
  Doc.prototype.layer = function (n, color) {
    let l = this.layers.get(n);
    if (!l) { l = { name: n, color: color || null, polys: [], fills: [], texts: [], holes: [] }; this.layers.set(n, l); }
    return l;
  };
  Doc.prototype.note = function (c) { if (this.notes.indexOf(c) < 0) this.notes.push(c); };
  Doc.prototype.room = function (n) { this.npts += n; if (this.npts > MAX_PTS) { this.note('truncated'); return false; } return true; };
  Doc.prototype.poly = function (ln, pts, closed, w, c) { if (pts.length >= 4 && this.room(pts.length / 2)) this.layer(ln).polys.push({ p: pts, closed: !!closed, w: w || 0, c: c || null }); };
  Doc.prototype.fill = function (ln, pts, c) { if (pts.length >= 6 && this.room(pts.length / 2)) this.layer(ln).fills.push({ p: pts, c: c || null }); };
  Doc.prototype.text = function (ln, x, y, h, rot, s, c) { const l = this.layer(ln); if (l.texts.length < MAX_TEXTS && s) l.texts.push({ x, y, h: h || 1, rot: rot || 0, s: String(s).slice(0, 500), c: c || null }); };
  Doc.prototype.hole = function (ln, x, y, r) { if (this.room(1)) this.layer(ln).holes.push({ x, y, r }); };
  Doc.prototype.bounds = function () {
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    const add = (x, y) => { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; };
    if (this.img) return { x0: 0, y0: -this.img.h, x1: this.img.w, y1: 0 };
    for (const l of this.layers.values()) {
      for (const o of l.polys) { const p = o.p, h = o.w / 2; for (let i = 0; i < p.length; i += 2) { add(p[i] - h, p[i + 1] - h); add(p[i] + h, p[i + 1] + h); } }
      for (const o of l.fills) for (let i = 0; i < o.p.length; i += 2) add(o.p[i], o.p[i + 1]);
      for (const o of l.holes) { add(o.x - o.r, o.y - o.r); add(o.x + o.r, o.y + o.r); }
      for (const o of l.texts) add(o.x, o.y);
    }
    return a === Infinity ? null : { x0: a, y0: b, x1: c, y1: d };
  };
  /* „rozsądne” granice: pomija pojedyncze punkty bardzo daleko od reszty (częste w DXF) */
  Doc.prototype.fitBounds = function () {
    const full = this.bounds(); if (!full || this.img) return full;
    const xs = [], ys = []; let n = 0;
    for (const l of this.layers.values()) for (const o of l.polys) { const p = o.p; const st = Math.max(2, 2 * Math.ceil(p.length / 2 / 400)); for (let i = 0; i < p.length; i += st) { xs.push(p[i]); ys.push(p[i + 1]); if (++n > 200000) break; } }
    for (const l of this.layers.values()) { for (const o of l.fills) { xs.push(o.p[0]); ys.push(o.p[1]); } for (const o of l.holes) { xs.push(o.x); ys.push(o.y); } }
    if (xs.length < 20) return full;
    xs.sort((a, b) => a - b); ys.sort((a, b) => a - b);
    const q = (arr, f) => arr[Math.min(arr.length - 1, Math.max(0, Math.floor(f * (arr.length - 1))))];
    const r = { x0: q(xs, 0.005), x1: q(xs, 0.995), y0: q(ys, 0.005), y1: q(ys, 0.995) };
    const sw = full.x1 - full.x0, sh = full.y1 - full.y0, rw = r.x1 - r.x0, rh = r.y1 - r.y0;
    if ((sw > rw * 20 && rw > 0) || (sh > rh * 20 && rh > 0)) { const mx = rw * 0.05, my = rh * 0.05; return { x0: r.x0 - mx, x1: r.x1 + mx, y0: r.y0 - my, y1: r.y1 + my }; }
    return full;
  };
  Doc.prototype.counts = function () { let p = 0, f = 0, t = 0, h = 0; for (const l of this.layers.values()) { p += l.polys.length; f += l.fills.length; t += l.texts.length; h += l.holes.length; } return { polys: p, fills: f, texts: t, holes: h }; };

  /* ---------- geometria ---------- */
  function arcPts(cx, cy, r, a0, a1, out) {
    const sw = a1 - a0, n = Math.max(2, Math.ceil(Math.abs(sw) / (Math.PI / 36)));
    for (let i = 0; i <= n; i++) { const a = a0 + sw * i / n; out.push(cx + r * Math.cos(a), cy + r * Math.sin(a)); }
  }
  function circlePts(cx, cy, r, n) { const o = []; n = n || 40; for (let i = 0; i < n; i++) { const a = TAU * i / n; o.push(cx + r * Math.cos(a), cy + r * Math.sin(a)); } return o; }
  /* odcinek (x0,y0)-(x1,y1) z wybrzuszeniem b → punkty łuku (bez punktu początkowego) */
  function bulgeSeg(x0, y0, x1, y1, b, out) {
    if (!b || !isFinite(b)) { out.push(x1, y1); return; }
    const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy); if (d === 0) return;
    const th = 4 * Math.atan(b), r = d / (2 * Math.sin(th / 2)), mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const h = r * Math.cos(th / 2), cx = mx - dy / d * h, cy = my + dx / d * h;
    const a0 = Math.atan2(y0 - cy, x0 - cx), n = Math.max(2, Math.ceil(Math.abs(th) / (Math.PI / 36)));
    for (let i = 1; i <= n; i++) { const a = a0 + th * i / n; out.push(cx + Math.abs(r) * Math.cos(a), cy + Math.abs(r) * Math.sin(a)); }
    out[out.length - 2] = x1; out[out.length - 1] = y1;
  }

  /* ---------- kolory ACI ---------- */
  const ACI = { 1: '#ff0000', 2: '#ffff00', 3: '#00ff00', 4: '#00ffff', 5: '#3d5cff', 6: '#ff00ff', 8: '#808080', 9: '#c0c0c0' };
  function hsv(h, s, v) { const f = (n) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; const x = (n) => ('0' + Math.round(f(n) * 255).toString(16)).slice(-2); return '#' + x(5) + x(3) + x(1); }
  function aciColor(n) {
    n = Math.abs(n | 0);
    if (n === 7 || n === 0 || n === 256 || n > 255) return null;       /* kolor „pierwszoplanowy” */
    if (ACI[n]) return ACI[n];
    if (n >= 250) return hsv(0, 0, (n - 250) * 0.1 + 0.2);
    if (n >= 10) { const i = n - 10, k = i % 10, hue = Math.floor(i / 10) * 15; return hsv(hue, [1, 0.5, 1, 0.5, 1, 0.5, 1, 0.5, 1, 0.5][k], [1, 1, 0.65, 0.65, 0.5, 0.5, 0.3, 0.3, 0.15, 0.15][k]); }
    return null;
  }

  /* ---------- tekst z bajtów ---------- */
  function decode(bytes, hint) {
    const head = new TextDecoder('latin1').decode(bytes.subarray(0, Math.min(bytes.length, 20000)));
    if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) bytes = bytes.subarray(3);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch (e) { /* nie UTF-8 */ }
    const m = /\$DWGCODEPAGE\s+3\s+ANSI_(\d{3,4})/i.exec(head);
    const cp = m ? 'windows-' + m[1] : (hint || 'windows-1250');
    try { return new TextDecoder(cp).decode(bytes); } catch (e) { return new TextDecoder('latin1').decode(bytes); }
  }

  /* ---------- DXF ---------- */
  const UNITS = { 1: 'in', 2: 'ft', 4: 'mm', 5: 'cm', 6: 'm' };
  function dxfPairs(text) {
    const lines = text.split(/\r\n|\n|\r/), out = [];
    for (let i = 0; i + 1 < lines.length; i += 2) { const c = parseInt(lines[i], 10); if (!isFinite(c)) continue; out.push([c, lines[i + 1]]); }
    return out;
  }
  function cleanMtext(s) {
    return String(s).replace(/\\P/gi, ' ').replace(/\\[A-Za-z][^;]*;/g, '').replace(/[{}]/g, '').replace(/\\([\\{}])/g, '$1').replace(/%%[cC]/g, 'Ø').replace(/%%[dD]/g, '°').replace(/%%[pP]/g, '±').trim();
  }
  function parseDXF(text, name) {
    const doc = new Doc(name, 'dxf'), P = dxfPairs(text);
    const layerCol = new Map(), blocks = new Map(), ents = [];
    let i = 0;
    const next = () => P[i++];
    while (i < P.length) {
      const [c, v] = next(); if (c !== 0 || v !== 'SECTION') continue;
      const sec = P[i] && P[i][0] === 2 ? P[i++][1] : '';
      if (sec === 'HEADER') {
        while (i < P.length && !(P[i][0] === 0 && P[i][1] === 'ENDSEC')) { if (P[i][0] === 9 && P[i][1] === '$INSUNITS' && P[i + 1]) { const u = UNITS[parseInt(P[i + 1][1], 10)]; if (u) doc.units = u; } i++; }
      } else if (sec === 'TABLES') {
        while (i < P.length && !(P[i][0] === 0 && P[i][1] === 'ENDSEC')) {
          if (P[i][0] === 0 && P[i][1] === 'LAYER') { i++; let n = '', col = 7, fl = 0; while (i < P.length && P[i][0] !== 0) { if (P[i][0] === 2) n = P[i][1]; else if (P[i][0] === 62) col = parseInt(P[i][1], 10); else if (P[i][0] === 70) fl = parseInt(P[i][1], 10) | 0; i++; } layerCol.set(n, { col, off: col < 0 || (fl & 1) === 1 }); } else i++;
        }
      } else if (sec === 'BLOCKS' || sec === 'ENTITIES') {
        let cur = null;
        while (i < P.length && !(P[i][0] === 0 && P[i][1] === 'ENDSEC')) {
          const [code, val] = P[i];
          if (code === 0 && val === 'BLOCK' && sec === 'BLOCKS') {
            i++; cur = { name: '', bx: 0, by: 0, ents: [] };
            while (i < P.length && P[i][0] !== 0) { if (P[i][0] === 2 && !cur.name) cur.name = P[i][1]; else if (P[i][0] === 10) cur.bx = +P[i][1]; else if (P[i][0] === 20) cur.by = +P[i][1]; i++; }
          } else if (code === 0 && val === 'ENDBLK') { if (cur) blocks.set(cur.name, cur); cur = null; i++; }
          else if (code === 0) {
            const e = { t: val, g: [] }; i++;
            while (i < P.length && P[i][0] !== 0) { e.g.push(P[i]); i++; }
            (cur ? cur.ents : ents).push(e);
          } else i++;
        }
      }
    }
    const tmp = { vs: 0 };
    /* spłaszcza POLYLINE + VERTEX + SEQEND do jednego elementu */
    const merge = (list) => {
      const out = [];
      for (let k = 0; k < list.length; k++) {
        const e = list[k];
        if (e.t === 'POLYLINE') { e.verts = []; while (k + 1 < list.length && list[k + 1].t !== 'SEQEND') { k++; if (list[k].t === 'VERTEX') e.verts.push(list[k]); } if (list[k + 1] && list[k + 1].t === 'SEQEND') k++; out.push(e); }
        else if (e.t !== 'VERTEX' && e.t !== 'SEQEND') out.push(e);
      }
      return out;
    };
    const get = (e, code, d) => { for (const g of e.g) if (g[0] === code) return g[1]; return d; };
    const num = (e, code, d) => { const v = get(e, code, null); const n = v === null ? NaN : parseFloat(v); return isFinite(n) ? n : d; };
    const all = (e, code) => e.g.filter((g) => g[0] === code).map((g) => parseFloat(g[1]));
    function layerInfo(n) { const l = layerCol.get(n); return l || { col: 7, off: false }; }
    function draw(e, M, ctx, depth) {
      /* M = [a,b,c,d,tx,ty]: x' = a*x + c*y + tx ; y' = b*x + d*y + ty */
      const T = (x, y) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]];
      const sc = Math.sqrt(Math.abs(M[0] * M[3] - M[1] * M[2])) || 1, rot = Math.atan2(M[1], M[0]);
      let ln = get(e, 8, '0'); if (ln === '0' && ctx.layer) ln = ctx.layer;
      const li = layerInfo(ln); if (li.off) return;
      const ec = parseInt(get(e, 62, '256'), 10);
      let color = null; if (ec === 0) color = ctx.color; else if (ec === 256 || isNaN(ec)) color = aciColor(li.col); else color = aciColor(ec);
      if (ec === 256 && ctx.color && ln === ctx.layer && get(e, 8, '0') === '0') color = ctx.color || color;
      doc.layer(ln, aciColor(li.col));
      const push = (pts, closed) => { const o = []; for (let k = 0; k < pts.length; k += 2) { const q = T(pts[k], pts[k + 1]); o.push(q[0], q[1]); } doc.poly(ln, o, closed, 0, color); };
      switch (e.t) {
        case 'LINE': push([num(e, 10, 0), num(e, 20, 0), num(e, 11, 0), num(e, 21, 0)], false); break;
        case 'CIRCLE': push(circlePts(num(e, 10, 0), num(e, 20, 0), num(e, 40, 0)), true); break;
        case 'ARC': { let a0 = num(e, 50, 0) * Math.PI / 180, a1 = num(e, 51, 0) * Math.PI / 180; while (a1 <= a0) a1 += TAU; const o = []; arcPts(num(e, 10, 0), num(e, 20, 0), num(e, 40, 0), a0, a1, o); push(o, false); break; }
        case 'ELLIPSE': {
          const cx = num(e, 10, 0), cy = num(e, 20, 0), mx = num(e, 11, 1), my = num(e, 21, 0), ra = num(e, 40, 1);
          let a0 = num(e, 41, 0), a1 = num(e, 42, TAU); while (a1 <= a0) a1 += TAU;
          const o = [], n = Math.max(12, Math.ceil((a1 - a0) / (Math.PI / 36)));
          for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; o.push(cx + mx * Math.cos(a) - my * ra * Math.sin(a), cy + my * Math.cos(a) + mx * ra * Math.sin(a)); }
          push(o, Math.abs(a1 - a0 - TAU) < 1e-6); break;
        }
        case 'LWPOLYLINE': {
          const xs = all(e, 10), ys = all(e, 20); const bs = []; let vi = -1;
          for (const g of e.g) { if (g[0] === 10) { vi++; bs[vi] = 0; } else if (g[0] === 42 && vi >= 0) bs[vi] = parseFloat(g[1]); }
          const closed = (parseInt(get(e, 70, '0'), 10) & 1) === 1, n = Math.min(xs.length, ys.length), o = [];
          if (n) o.push(xs[0], ys[0]);
          for (let k = 0; k < n - 1; k++) bulgeSeg(xs[k], ys[k], xs[k + 1], ys[k + 1], bs[k], o);
          if (closed && n > 1) bulgeSeg(xs[n - 1], ys[n - 1], xs[0], ys[0], bs[n - 1], o);
          push(o, closed && !bs.some((b) => b)); break;
        }
        case 'POLYLINE': {
          const vs = (e.verts || []).filter((v) => (parseInt(get(v, 70, '0'), 10) & 16) === 0 && (parseInt(get(v, 70, '0'), 10) & 128) === 0 || get(v, 10, null) !== null);
          const flag = parseInt(get(e, 70, '0'), 10) | 0, o = [];
          if (flag & 64) { /* siatka 3D / polyface – pokaż krawędzie jako punkty */ break; }
          const xs = vs.map((v) => num(v, 10, 0)), ys = vs.map((v) => num(v, 20, 0)), bs = vs.map((v) => num(v, 42, 0));
          if (xs.length) o.push(xs[0], ys[0]);
          for (let k = 0; k < xs.length - 1; k++) bulgeSeg(xs[k], ys[k], xs[k + 1], ys[k + 1], bs[k], o);
          if ((flag & 1) && xs.length > 1) bulgeSeg(xs[xs.length - 1], ys[xs.length - 1], xs[0], ys[0], bs[xs.length - 1], o);
          push(o, (flag & 1) && !bs.some((b) => b)); break;
        }
        case 'SPLINE': {
          const fx = all(e, 11), fy = all(e, 21), cx = all(e, 10), cy = all(e, 20), o = [];
          const X = fx.length >= 2 ? fx : cx, Y = fx.length >= 2 ? fy : cy;
          for (let k = 0; k < Math.min(X.length, Y.length); k++) o.push(X[k], Y[k]);
          push(o, false); break;
        }
        case 'SOLID': case 'TRACE': { const p = [0, 1, 2, 3].map((k) => [num(e, 10 + k, 0), num(e, 20 + k, 0)]); const q = [p[0], p[1], p[3], p[2]]; const o = []; for (const [x, y] of q) { const t = T(x, y); o.push(t[0], t[1]); } doc.fill(ln, o, color); break; }
        case '3DFACE': { const o = []; for (let k = 0; k < 4; k++) { const t = T(num(e, 10 + k, 0), num(e, 20 + k, 0)); o.push(t[0], t[1]); } doc.poly(ln, o, true, 0, color); break; }
        case 'POINT': { const t = T(num(e, 10, 0), num(e, 20, 0)); doc.hole(ln, t[0], t[1], 0); break; }
        case 'TEXT': case 'ATTRIB': case 'ATTDEF': { const s = get(e, 1, ''); if (s) { const t = T(num(e, 10, 0), num(e, 20, 0)); doc.text(ln, t[0], t[1], num(e, 40, 1) * sc, num(e, 50, 0) * Math.PI / 180 + rot, s.replace(/%%[cC]/g, 'Ø').replace(/%%[dD]/g, '°').replace(/%%[pP]/g, '±'), color); } break; }
        case 'MTEXT': { const s = cleanMtext(e.g.filter((g) => g[0] === 3).map((g) => g[1]).join('') + get(e, 1, '')); if (s) { const t = T(num(e, 10, 0), num(e, 20, 0)); doc.text(ln, t[0], t[1], num(e, 40, 1) * sc, rot + (get(e, 50, null) !== null ? num(e, 50, 0) * Math.PI / 180 : Math.atan2(num(e, 22, 0), num(e, 21, 1))), s, color); } break; }
        case 'INSERT': case 'DIMENSION': {
          if (depth > 8) { doc.note('deep'); break; }
          const bn = get(e, 2, ''), b = blocks.get(bn); if (!b) break;
          const ix = e.t === 'DIMENSION' ? 0 : num(e, 10, 0), iy = e.t === 'DIMENSION' ? 0 : num(e, 20, 0);
          const sx = e.t === 'DIMENSION' ? 1 : num(e, 41, 1), sy = e.t === 'DIMENSION' ? 1 : num(e, 42, sx), r = e.t === 'DIMENSION' ? 0 : num(e, 50, 0) * Math.PI / 180;
          const cols = Math.max(1, Math.min(num(e, 70, 1) | 0, 200)), rows = Math.max(1, Math.min(num(e, 71, 1) | 0, 200)), dc = num(e, 44, 0), dr = num(e, 45, 0);
          const cr = Math.cos(r), sr = Math.sin(r);
          for (let rw = 0; rw < rows; rw++) for (let cl = 0; cl < cols; cl++) {
            const ox = cl * dc, oy = rw * dr;
            /* lokalnie: p' = R*S*(p - base) + ins + R*(ox,oy) */
            const L = [sx * cr, sx * sr, -sy * sr, sy * cr, ix + cr * ox - sr * oy, iy + sr * ox + cr * oy];
            const tb = [L[0], L[1], L[2], L[3], L[4] - (L[0] * b.bx + L[2] * b.by), L[5] - (L[1] * b.bx + L[3] * b.by)];
            const MM = [M[0] * tb[0] + M[2] * tb[1], M[1] * tb[0] + M[3] * tb[1], M[0] * tb[2] + M[2] * tb[3], M[1] * tb[2] + M[3] * tb[3], M[0] * tb[4] + M[2] * tb[5] + M[4], M[1] * tb[4] + M[3] * tb[5] + M[5]];
            const nctx = { layer: ln === '0' ? ctx.layer : ln, color: color };
            for (const be of merge(b.ents)) draw(be, MM, nctx, depth + 1);
          }
          break;
        }
        case 'HATCH': doc.note('hatch'); break;
        case 'IMAGE': case 'OLE2FRAME': case 'ACAD_PROXY_ENTITY': case 'LEADER': case 'MLEADER': case 'REGION': case '3DSOLID': case 'BODY': case 'SURFACE': doc.note('other'); break;
        default: break;
      }
    }
    for (const e of merge(ents)) { try { draw(e, [1, 0, 0, 1, 0, 0], { layer: '', color: null }, 0); } catch (err) { doc.note('bad'); } }
    for (const [n, l] of layerCol) if (!l.off) doc.layer(n, aciColor(l.col));
    void tmp;
    return doc;
  }

  /* ---------- Gerber (RS-274X) ---------- */
  function evalExpr(s, vars) {
    s = String(s).replace(/\$(\d+)/g, (m, n) => '(' + (vars[+n] !== undefined ? vars[+n] : 0) + ')').replace(/x/gi, '*').replace(/\s+/g, '');
    if (!/^[0-9.+\-*/()eE]*$/.test(s) || s.length > 200) return 0;
    let p = 0;
    const pe = () => { let v = pt(); while (s[p] === '+' || s[p] === '-') { const o = s[p++]; const r = pt(); v = o === '+' ? v + r : v - r; } return v; };
    const pt = () => { let v = pf(); while (s[p] === '*' || s[p] === '/') { const o = s[p++]; const r = pf(); v = o === '*' ? v * r : v / r; } return v; };
    const pf = () => { if (s[p] === '-') { p++; return -pf(); } if (s[p] === '+') { p++; return pf(); } if (s[p] === '(') { p++; const v = pe(); if (s[p] === ')') p++; return v; } const m = /^[0-9.]+(?:[eE][+-]?\d+)?/.exec(s.slice(p)); if (!m) { p = s.length; return 0; } p += m[0].length; return parseFloat(m[0]); };
    const v = pe(); return isFinite(v) ? v : 0;
  }
  const rotPts = (pts, a) => { if (!a) return pts; const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180), o = []; for (let i = 0; i < pts.length; i += 2) o.push(pts[i] * c - pts[i + 1] * s, pts[i] * s + pts[i + 1] * c); return o; };
  const rectPts = (cx, cy, w, h) => [cx - w / 2, cy - h / 2, cx + w / 2, cy - h / 2, cx + w / 2, cy + h / 2, cx - w / 2, cy + h / 2];
  function obroundPts(w, h) {
    const o = [], r = Math.min(w, h) / 2, n = 12;
    if (w >= h) { const d = w / 2 - r; for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + Math.PI * i / n; o.push(d + r * Math.cos(a), r * Math.sin(a)); } for (let i = 0; i <= n; i++) { const a = Math.PI / 2 + Math.PI * i / n; o.push(-d + r * Math.cos(a), r * Math.sin(a)); } }
    else { const d = h / 2 - r; for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; o.push(r * Math.cos(a), d + r * Math.sin(a)); } for (let i = 0; i <= n; i++) { const a = Math.PI + Math.PI * i / n; o.push(r * Math.cos(a), -d + r * Math.sin(a)); } }
    return o;
  }
  function macroShapes(mac, params, doc) {
    const out = [];
    for (const prim of mac) {
      const parts = prim.split(',').map((x) => x.trim()); const code = parseInt(parts[0], 10);
      if (parts[0].charAt(0) === '0' && !/^\d+$/.test(parts[0]) || code === 0) continue;
      const vars = params.slice(); const ev = (k) => evalExpr(parts[k] === undefined ? '0' : parts[k], vars);
      if (/^\$\d+=/.test(parts[0])) { const m = /^\$(\d+)=(.*)$/.exec(prim); if (m) vars[+m[1]] = evalExpr(m[2], params); /* przypisanie zmiennej */ for (let k = 0; k < vars.length; k++) params[k] = vars[k]; continue; }
      const expo = ev(1);
      let pts = null;
      if (code === 1) { pts = circlePts(ev(3), ev(4), ev(2) / 2, 24); }
      else if (code === 20) { const w = ev(2), x0 = ev(3), y0 = ev(4), x1 = ev(5), y1 = ev(6), a = ev(7), dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy) || 1, nx = -dy / d * w / 2, ny = dx / d * w / 2; pts = rotPts([x0 + nx, y0 + ny, x1 + nx, y1 + ny, x1 - nx, y1 - ny, x0 - nx, y0 - ny], a); }
      else if (code === 21) { pts = rotPts(rectPts(ev(4), ev(5), ev(2), ev(3)), ev(6)); }
      else if (code === 22) { const w = ev(2), h = ev(3); pts = rotPts(rectPts(ev(4) + w / 2, ev(5) + h / 2, w, h), ev(6)); }
      else if (code === 4) { const n = Math.floor(ev(2)); pts = []; for (let k = 0; k <= n; k++) pts.push(ev(3 + 2 * k), ev(4 + 2 * k)); pts = rotPts(pts, ev(3 + 2 * (n + 1))); }
      else if (code === 5) { const n = Math.max(3, Math.floor(ev(2))), cx = ev(3), cy = ev(4), r = ev(5) / 2, a = ev(6); pts = []; for (let k = 0; k < n; k++) { const t = TAU * k / n; pts.push(cx + r * Math.cos(t), cy + r * Math.sin(t)); } pts = rotPts(pts, a); }
      else { doc.note('macro'); continue; }
      if (expo === 0) { doc.note('clear'); continue; }
      if (pts && pts.length >= 6) out.push(pts);
    }
    return out;
  }
  function parseGerber(text, name) {
    const doc = new Doc(name, 'gerber'); const LN = 'Gerber';
    doc.units = 'mm';
    let xi = 2, xd = 4, yi = 2, yd = 4, trail = false, scale = 1, inch = false;
    const ap = new Map(), macros = new Map();
    let curAp = null, x = 0, y = 0, interp = 1, quad = 75, region = false, regionPts = null, clear = false, op = 2;
    let cur = null;
    const stroke = () => { if (cur && cur.p.length >= 4) doc.poly(LN, cur.p, false, cur.w, null); cur = null; };
    const conv = (s, ip, dp) => { if (s === undefined) return undefined; const neg = s[0] === '-'; let d = s.replace(/^[+-]/, ''); if (trail) d = (d + '0'.repeat(ip + dp)).slice(0, ip + dp); const v = parseInt(d, 10) / Math.pow(10, dp); return (neg ? -v : v) * scale; };
    const flashShape = (a, px, py) => {
      if (!a) return;
      let pts;
      if (a.t === 'C') pts = circlePts(0, 0, a.d / 2, 24);
      else if (a.t === 'R') pts = rectPts(0, 0, a.w, a.h);
      else if (a.t === 'O') pts = obroundPts(a.w, a.h);
      else if (a.t === 'P') { pts = []; for (let k = 0; k < a.n; k++) { const t = TAU * k / a.n + (a.rot || 0) * Math.PI / 180; pts.push(a.d / 2 * Math.cos(t), a.d / 2 * Math.sin(t)); } }
      else if (a.t === 'M') { for (const sh of macroShapes(macros.get(a.m) || [], a.params.slice(), doc)) { const o = []; for (let k = 0; k < sh.length; k += 2) o.push(sh[k] * scale + px, sh[k + 1] * scale + py); if (!clear) doc.fill(LN, o); } return; }
      if (!pts) return;
      if (clear) { doc.note('clear'); return; }
      const o = []; for (let k = 0; k < pts.length; k += 2) o.push(pts[k] + px, pts[k + 1] + py); doc.fill(LN, o);
    };
    const toX = (s) => (s === undefined ? x : conv(s, xi, xd)), toY = (s) => (s === undefined ? y : conv(s, yi, yd));
    function handle(blk) {
      const g = {}; const re = /([GDXYIJM])([+-]?\d+)/g; let m; const codes = [];
      while ((m = re.exec(blk))) { if (m[1] === 'G' || m[1] === 'D' || m[1] === 'M') codes.push([m[1], parseInt(m[2], 10)]); else g[m[1]] = m[2]; }
      let dcode = null;
      for (const [k, v] of codes) {
        if (k === 'G') { if (v === 1 || v === 2 || v === 3) interp = v; else if (v === 36) { stroke(); region = true; regionPts = []; } else if (v === 37) { if (regionPts) { for (const c of regionPts) if (c.length >= 6) { if (clear) doc.note('clear'); else doc.fill(LN, c); } } region = false; regionPts = null; } else if (v === 74 || v === 75) quad = v; else if (v === 70) { inch = true; scale = 25.4; } else if (v === 71) { inch = false; scale = 1; } else if (v === 4) return; }
        else if (k === 'D') { if (v >= 10) curAp = ap.get(v) || null, stroke(); else dcode = v; }
        else if (k === 'M' && v === 2) return 'end';
      }
      const hasXY = g.X !== undefined || g.Y !== undefined || g.I !== undefined || g.J !== undefined;
      if (dcode === null && !hasXY) return;
      if (dcode === null) dcode = op;
      op = dcode;
      const nx = toX(g.X), ny = toY(g.Y);
      if (dcode === 3) { stroke(); flashShape(curAp, nx, ny); }
      else if (dcode === 2) { stroke(); if (region) { regionPts.push([nx, ny]); } }
      else if (dcode === 1) {
        const w = curAp && (curAp.t === 'C' ? curAp.d : curAp.t === 'R' || curAp.t === 'O' ? Math.min(curAp.w, curAp.h) : 0) || 0;
        let pts = [x, y];
        if (interp === 1) pts.push(nx, ny);
        else {
          let i = (g.I === undefined ? 0 : conv(g.I, xi, xd)), j = (g.J === undefined ? 0 : conv(g.J, yi, yd));
          const cw = interp === 2; let cx, cy;
          if (quad === 75) { cx = x + i; cy = y + j; }
          else { let best = null; for (const si of [1, -1]) for (const sj of [1, -1]) { const ccx = x + Math.abs(i) * si, ccy = y + Math.abs(j) * sj, e = Math.abs(Math.hypot(x - ccx, y - ccy) - Math.hypot(nx - ccx, ny - ccy)); if (!best || e < best.e) best = { e, cx: ccx, cy: ccy }; } cx = best.cx; cy = best.cy; }
          const r = Math.hypot(x - cx, y - cy); let a0 = Math.atan2(y - cy, x - cx), a1 = Math.atan2(ny - cy, nx - cx);
          if (cw) { while (a1 >= a0 - 1e-12) a1 -= TAU; } else { while (a1 <= a0 + 1e-12) a1 += TAU; }
          if (quad === 74 && Math.abs(a1 - a0) > Math.PI * 1.5 && Math.hypot(nx - x, ny - y) > 1e-9) a1 += cw ? TAU : -TAU;
          pts = []; arcPts(cx, cy, r, a0, a1, pts);
          if (pts.length >= 4) { pts[0] = x; pts[1] = y; pts[pts.length - 2] = nx; pts[pts.length - 1] = ny; }
        }
        if (region) {
          let c = regionPts[regionPts.length - 1];
          if (!c) { c = [x, y]; regionPts.push(c); }
          for (let k = 2; k < pts.length; k++) c.push(pts[k]);
        } else if (clear) { doc.note('clear'); }
        else {
          if (cur && cur.w === w && Math.abs(cur.p[cur.p.length - 2] - x) < 1e-9 && Math.abs(cur.p[cur.p.length - 1] - y) < 1e-9) { for (let k = 2; k < pts.length; k++) cur.p.push(pts[k]); }
          else { stroke(); cur = { w, p: pts }; }
        }
      }
      x = nx; y = ny;
    }
    /* podział na polecenia */
    let k = 0; const s = text;
    const ex = [];
    while (k < s.length) {
      const c = s[k];
      if (c === '%') { const e = s.indexOf('%', k + 1); const body = s.slice(k + 1, e < 0 ? s.length : e); ex.push({ ext: true, body }); k = e < 0 ? s.length : e + 1; }
      else if (/\s/.test(c)) k++;
      else { const e = s.indexOf('*', k); const body = s.slice(k, e < 0 ? s.length : e); ex.push({ ext: false, body }); k = e < 0 ? s.length : e + 1; }
    }
    let ended = false;
    for (const st of ex) {
      if (ended) break;
      if (st.ext) {
        const stmts = st.body.split('*').map((q) => q.trim()).filter(Boolean);
        for (let q = 0; q < stmts.length; q++) {
          const t = stmts[q]; let m;
          if ((m = /^FS([LT])?([AI])?X(\d)(\d)Y(\d)(\d)/.exec(t))) { trail = m[1] === 'T'; xi = +m[3]; xd = +m[4]; yi = +m[5]; yd = +m[6]; }
          else if ((m = /^MO(MM|IN)/.exec(t))) { inch = m[1] === 'IN'; scale = inch ? 25.4 : 1; }
          else if ((m = /^AD[DR]?D(\d+)([A-Za-z_.$][\w.$-]*),?(.*)$/.exec(t))) {
            const id = +m[1], nm = m[2], pr = m[3] ? m[3].split('X').map(parseFloat) : [];
            if (nm === 'C') ap.set(id, { t: 'C', d: (pr[0] || 0) * scale });
            else if (nm === 'R') ap.set(id, { t: 'R', w: (pr[0] || 0) * scale, h: (pr[1] || pr[0] || 0) * scale });
            else if (nm === 'O') ap.set(id, { t: 'O', w: (pr[0] || 0) * scale, h: (pr[1] || pr[0] || 0) * scale });
            else if (nm === 'P') ap.set(id, { t: 'P', d: (pr[0] || 0) * scale, n: Math.max(3, pr[1] | 0), rot: pr[2] || 0 });
            else if (macros.has(nm)) ap.set(id, { t: 'M', m: nm, params: [0].concat(pr.map((v) => v)) });
            else doc.note('macro');
          }
          else if ((m = /^AM(.+)$/.exec(t))) { const list = []; for (let z = q + 1; z < stmts.length; z++) list.push(stmts[z]); macros.set(m[1], list); q = stmts.length; }
          else if (t === 'LPC') { stroke(); clear = true; }
          else if (t === 'LPD') { stroke(); clear = false; }
          else if (/^(SR|AB)/.test(t) && t.length > 2) { doc.note('repeat'); }
        }
      } else {
        if (/^G0?4\b/.test(st.body)) continue;
        if (handle(st.body) === 'end') ended = true;
      }
    }
    stroke();
    /* kontury regionów zamykamy */
    doc.units = 'mm';
    if (!doc.layers.size) doc.layer(LN);
    return doc;
  }

  /* ---------- Excellon ---------- */
  function parseExcellon(text, name) {
    const doc = new Doc(name, 'excellon'); const LN = 'Otwory'; doc.units = 'mm';
    let inch = false, lz = false, inHdr = false, hdrSeen = false, ip = 2, dp = 4, haveFmt = false;
    const tools = new Map(); let tool = null, x = 0, y = 0, scale = 1;
    const val = (s, d) => { if (s === undefined) return d; if (s.indexOf('.') >= 0) return parseFloat(s) * scale; const neg = s[0] === '-'; let q = s.replace(/^[+-]/, ''); const tot = ip + dp; if (lz) q = (q + '0'.repeat(tot)).slice(0, tot); const v = parseInt(q, 10) / Math.pow(10, dp); return (neg ? -v : v) * scale; };
    const lines = text.split(/\r\n|\n|\r/);
    for (let raw of lines) {
      let ln = raw.replace(/;.*$/, '').trim(); if (!ln) continue;
      if (ln === 'M48') { inHdr = true; hdrSeen = true; continue; }
      if (inHdr && (ln === '%' || ln === 'M95')) { inHdr = false; continue; }
      let m;
      if ((m = /^(METRIC|INCH)(?:,(LZ|TZ))?(?:,([0-9.]+))?/i.exec(ln))) { inch = /INCH/i.test(m[1]); scale = inch ? 25.4 : 1; if (m[2]) lz = /LZ/i.test(m[2]); if (!haveFmt) { if (inch) { ip = 2; dp = 4; } else { ip = 3; dp = 3; } } if (m[3]) { const f = m[3].split('.'); if (f.length === 2) { ip = f[0].length; dp = f[1].length; haveFmt = true; } } continue; }
      if (/^M71/.test(ln)) { inch = false; scale = 1; if (!haveFmt) { ip = 3; dp = 3; } continue; } if (/^M72/.test(ln)) { inch = true; scale = 25.4; if (!haveFmt) { ip = 2; dp = 4; } continue; }
      if ((m = /^FMAT,?(\d)/i.exec(ln))) continue;
      if ((m = /^T(\d+)(?:.*?C([0-9.]+))?/.exec(ln)) && !/[XY]/.test(ln.replace(/^T\d+.*?C[0-9.]+/, ''))) {
        const id = +m[1];
        if (m[2] !== undefined && (inHdr || !tools.has(id))) tools.set(id, { d: parseFloat(m[2]) * scale });
        if (!inHdr || /^T\d+$/.test(ln)) tool = tools.get(id) || null;
        continue;
      }
      if (inHdr) continue;
      if (/^M30|^M00/.test(ln)) break;
      if (/^G0[0-9]|^G90|^G91|^%|^M/.test(ln) && !/[XY]/.test(ln)) continue;
      const mm = /^(?:G0[0-9])?X([+-]?[\d.]+)?(?:Y([+-]?[\d.]+))?(?:G85X([+-]?[\d.]+)(?:Y([+-]?[\d.]+))?)?/.exec(ln) || /^Y([+-]?[\d.]+)/.exec(ln);
      if (!mm) continue;
      if (/^Y/.test(ln)) { y = val(mm[1], y); if (tool) doc.hole(LN, x, y, tool.d / 2); continue; }
      const nx = val(mm[1], x), ny = val(mm[2], y);
      if (mm[3] !== undefined) { const ex = val(mm[3], nx), ey = val(mm[4], ny); doc.poly(LN, [nx, ny, ex, ey], false, tool ? tool.d : 0, null); x = ex; y = ey; }
      else { x = nx; y = ny; if (tool) doc.hole(LN, x, y, tool.d / 2); else doc.hole(LN, x, y, 0.2); }
    }
    void hdrSeen; if (!doc.layers.size) doc.layer(LN);
    return doc;
  }

  /* ---------- HPGL ---------- */
  function parseHPGL(text, name) {
    const doc = new Doc(name, 'hpgl'); doc.units = 'mm';
    const U = 0.025; let pen = 1, down = false, rel = false, x = 0, y = 0, cur = null;
    const flush = () => { if (cur && cur.p.length >= 4) doc.poly('Pióro ' + cur.pen, cur.p, false, 0, null); cur = null; };
    const L = () => 'Pióro ' + pen;
    const cmds = text.replace(/\r|\n/g, ';').split(';');
    for (let c of cmds) {
      c = c.trim(); if (c.length < 2) continue;
      const op = c.slice(0, 2).toUpperCase(), args = c.slice(2).split(/[,\s]+/).filter(Boolean).map(parseFloat);
      if (op === 'SP') { flush(); pen = Math.max(0, args[0] | 0) || 1; doc.layer(L(), aciColor(pen)); continue; }
      if (op === 'PU') { down = false; flush(); if (args.length >= 2) { for (let i = 0; i + 1 < args.length; i += 2) { x = rel ? x + args[i] : args[i]; y = rel ? y + args[i + 1] : args[i + 1]; } } continue; }
      if (op === 'PD') {
        down = true;
        if (!cur) cur = { pen, p: [x * U, y * U] };
        for (let i = 0; i + 1 < args.length; i += 2) { x = rel ? x + args[i] : args[i]; y = rel ? y + args[i + 1] : args[i + 1]; cur.p.push(x * U, y * U); }
        continue;
      }
      if (op === 'PA') { rel = false; if (args.length >= 2) { for (let i = 0; i + 1 < args.length; i += 2) { x = args[i]; y = args[i + 1]; if (down) { if (!cur) cur = { pen, p: [x * U, y * U] }; else cur.p.push(x * U, y * U); } } } continue; }
      if (op === 'PR') { rel = true; if (args.length >= 2) { for (let i = 0; i + 1 < args.length; i += 2) { x += args[i]; y += args[i + 1]; if (down) { if (!cur) cur = { pen, p: [(x - args[i]) * U, (y - args[i + 1]) * U, x * U, y * U] }; else cur.p.push(x * U, y * U); } } } continue; }
      if (op === 'CI') { flush(); doc.poly(L(), circlePts(x * U, y * U, (args[0] || 0) * U, 48), true, 0, null); continue; }
      if (op === 'AA' || op === 'AR') {
        flush(); let cx = args[0], cy = args[1]; if (op === 'AR') { cx += x; cy += y; }
        const sw = (args[2] || 0) * Math.PI / 180, r = Math.hypot(x - cx, y - cy), a0 = Math.atan2(y - cy, x - cx), o = [];
        arcPts(cx * U, cy * U, r * U, a0, a0 + sw, o); doc.poly(L(), o, false, 0, null); x = cx + r * Math.cos(a0 + sw); y = cy + r * Math.sin(a0 + sw); continue;
      }
      if (op === 'PE') doc.note('pe');
    }
    flush(); if (!doc.layers.size) doc.layer(L());
    return doc;
  }

  /* ---------- SVG (rysowany jako obraz – bez uruchamiania skryptów) ---------- */
  function svgSize(text) {
    const tag = /<svg\b[^>]*>/i.exec(text); if (!tag) return null;
    const t = tag[0], num = (a) => { const m = new RegExp('\\b' + a + '\\s*=\\s*"([^"]*)"', 'i').exec(t); return m ? m[1] : null; };
    const vb = num('viewBox'); let w = 0, h = 0;
    if (vb) { const p = vb.trim().split(/[\s,]+/).map(parseFloat); if (p.length === 4 && p[2] > 0 && p[3] > 0) { w = p[2]; h = p[3]; } }
    const px = (s) => { if (!s) return 0; const m = /^([\d.]+)\s*(px|mm|cm|in|pt|pc)?$/i.exec(s.trim()); if (!m) return 0; const v = parseFloat(m[1]); const u = (m[2] || 'px').toLowerCase(); return v * ({ px: 1, mm: 3.7795, cm: 37.795, in: 96, pt: 1.3333, pc: 16 }[u]); };
    if (!w) { w = px(num('width')); h = px(num('height')); }
    if (!w || !h) { w = 300; h = 150; }
    return { w, h };
  }
  function parseSVG(text, name) {
    if (!/<svg\b/i.test(text)) throw new Error('badsvg');
    const doc = new Doc(name, 'svg'), s = svgSize(text); doc.img = { w: s.w, h: s.h, text };
    doc.layer('SVG'); if (/<script\b|\son[a-z]+\s*=/i.test(text)) doc.note('script');
    return doc;
  }

  /* ---------- rozpoznawanie formatu ---------- */
  const EXT = {
    dxf: 'dxf', svg: 'svg', plt: 'hpgl', hpgl: 'hpgl', hgl: 'hpgl', hp: 'hpgl', drl: 'excellon', xln: 'excellon', exc: 'excellon', ncd: 'excellon', dwg: 'dwg',
    gbr: 'gerber', ger: 'gerber', gtl: 'gerber', gbl: 'gerber', gts: 'gerber', gbs: 'gerber', gto: 'gerber', gbo: 'gerber', gtp: 'gerber', gbp: 'gerber', gko: 'gerber', gm1: 'gerber', gml: 'gerber', art: 'gerber', pho: 'gerber', cmp: 'gerber', sol: 'gerber', stc: 'gerber', sts: 'gerber', plc: 'gerber', pls: 'gerber', gg1: 'gerber', gd1: 'gerber',
  };
  function dwgVersion(bytes) {
    if (bytes.length < 6) return null;
    const s = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3], bytes[4], bytes[5]);
    return /^AC10\d\d$/.test(s) || /^AC1\d{3}$/.test(s) ? { code: s, name: DWG[s] || s } : null;
  }
  function sniff(name, bytes) {
    const ext = (/\.([^.]+)$/.exec(String(name).toLowerCase()) || [])[1] || '';
    if (dwgVersion(bytes)) return 'dwg';
    const head = new TextDecoder('latin1').decode(bytes.subarray(0, Math.min(bytes.length, 4000)));
    if (/^AutoCAD Binary DXF/.test(head)) return 'dxfbin';
    if (/<svg\b/i.test(head) || /^\s*<\?xml/.test(head) && /<svg/i.test(head)) return 'svg';
    if (/^\s*0\s*\r?\n\s*SECTION/.test(head)) return 'dxf';
    if (/%FS[LT]?[AI]?X\d\dY\d\d/.test(head) || /%MO(MM|IN)/.test(head)) return 'gerber';
    if (/^\s*M48\b/m.test(head)) return 'excellon';
    if (/^\s*(IN|PU|PD|SP)\b.*;/m.test(head) && ext !== 'txt') return 'hpgl';
    return EXT[ext] || (ext === 'txt' && /^\s*(METRIC|INCH)/m.test(head) ? 'excellon' : null);
  }
  const ROLE = { gtl: '#e0443e', cmp: '#e0443e', gbl: '#3b82f6', sol: '#3b82f6', gts: '#8e44ad', gbs: '#8e44ad', gto: '#f1f1f1', gbo: '#d4d4d4', gko: '#f5c542', gm1: '#f5c542', gml: '#f5c542', gtp: '#aaaaaa', gbp: '#aaaaaa' };
  function roleColor(name) { const e = (/\.([^.]+)$/.exec(String(name).toLowerCase()) || [])[1]; return ROLE[e] || null; }

  /* główne wejście: bajty → dokument */
  function parse(name, bytes) {
    const kind = sniff(name, bytes);
    if (kind === 'dwg') { const v = dwgVersion(bytes); const e = new Error('dwg'); e.code = 'dwg'; e.version = v ? v.name : ''; throw e; }
    if (kind === 'dxfbin') { const e = new Error('dxfbin'); e.code = 'dxfbin'; throw e; }
    if (!kind) { const e = new Error('unknown'); e.code = 'unknown'; throw e; }
    if (kind === 'svg') return parseSVG(decode(bytes, 'utf-8'), name);
    const text = decode(bytes);
    let d;
    if (kind === 'dxf') d = parseDXF(text, name);
    else if (kind === 'gerber') d = parseGerber(text, name);
    else if (kind === 'excellon') d = parseExcellon(text, name);
    else d = parseHPGL(text, name);
    const rc = roleColor(name); if (rc) for (const l of d.layers.values()) l.color = rc;
    if (kind === 'excellon') for (const l of d.layers.values()) l.color = '#33c27f';
    return d;
  }

  function fmtLen(v, u) {
    if (!isFinite(v)) return '–';
    const a = Math.abs(v), d = a >= 1000 ? 1 : a >= 100 ? 2 : a >= 1 ? 3 : 4;
    return (+v.toFixed(d)) + (u ? ' ' + u : '');
  }

  return { Doc, parse, parseDXF, parseGerber, parseExcellon, parseHPGL, parseSVG, sniff, dwgVersion, aciColor, decode, evalExpr, fmtLen, svgSize, roleColor, bulgeSeg, circlePts };
});
