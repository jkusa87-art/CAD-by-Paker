const assert = require('assert');
const C = require('../shared/core.js');
const I = require('../shared/i18n.js');
const enc = (s) => new TextEncoder().encode(s);
const near = (a, b, e) => assert.ok(Math.abs(a - b) <= (e || 1e-6), a + ' != ' + b);
const dx = (pairs) => pairs.map(([c, v]) => c + '\n' + v).join('\n') + '\n';

(async () => {
  /* ---- DXF ---- */
  const dxf = dx([[0, 'SECTION'], [2, 'HEADER'], [9, '$INSUNITS'], [70, 4], [0, 'ENDSEC'],
    [0, 'SECTION'], [2, 'TABLES'], [0, 'TABLE'], [2, 'LAYER'], [0, 'LAYER'], [2, 'Ściany'], [70, 0], [62, 1], [0, 'LAYER'], [2, 'Ukryta'], [70, 1], [62, 3], [0, 'ENDTAB'], [0, 'ENDSEC'],
    [0, 'SECTION'], [2, 'BLOCKS'], [0, 'BLOCK'], [2, 'KWADRAT'], [10, 0], [20, 0], [0, 'LINE'], [8, '0'], [10, 0], [20, 0], [11, 10], [21, 0], [0, 'LINE'], [8, '0'], [10, 10], [20, 0], [11, 10], [21, 10], [0, 'ENDBLK'], [0, 'ENDSEC'],
    [0, 'SECTION'], [2, 'ENTITIES'],
    [0, 'LINE'], [8, 'Ściany'], [10, 0], [20, 0], [11, 100], [21, 0],
    [0, 'CIRCLE'], [8, 'Ściany'], [10, 50], [20, 50], [40, 10],
    [0, 'ARC'], [8, 'Ściany'], [10, 0], [20, 0], [40, 5], [50, 0], [51, 90],
    [0, 'LWPOLYLINE'], [8, 'Ściany'], [70, 1], [90, 3], [10, 0], [20, 0], [10, 20], [20, 0], [42, 1], [10, 20], [20, 20],
    [0, 'LINE'], [8, 'Ukryta'], [10, 0], [20, 0], [11, 5000], [21, 5000],
    [0, 'INSERT'], [8, 'Ściany'], [2, 'KWADRAT'], [10, 200], [20, 100], [41, 2], [42, 2], [50, 90],
    [0, 'TEXT'], [8, 'Ściany'], [10, 1], [20, 2], [40, 3], [1, 'Pokój %%c10'],
    [0, 'MTEXT'], [8, 'Ściany'], [10, 4], [20, 5], [40, 2], [1, '{\\fArial;Linia1}\\Plinia2'],
    [0, 'POLYLINE'], [8, 'Ściany'], [70, 0], [0, 'VERTEX'], [10, 0], [20, 0], [0, 'VERTEX'], [10, 7], [20, 7], [0, 'SEQEND'],
    [0, 'ENDSEC'], [0, 'EOF']]);
  const d = C.parse('plan.dxf', enc(dxf));
  assert.strictEqual(d.kind, 'dxf'); assert.strictEqual(d.units, 'mm');
  assert.ok(d.layers.has('Ściany')); assert.ok(!d.layers.has('Ukryta'), 'warstwa wyłączona flagą jest pomijana');
  const sc = d.layers.get('Ściany');
  assert.strictEqual(sc.color, '#ff0000');
  assert.ok(sc.polys.length >= 6, 'poly count ' + sc.polys.length);
  assert.deepStrictEqual(sc.polys[0].p, [0, 0, 100, 0]);
  const circ = sc.polys[1]; assert.ok(circ.closed && circ.p.length >= 80); for (let i = 0; i < circ.p.length; i += 2) near(Math.hypot(circ.p[i] - 50, circ.p[i + 1] - 50), 10, 1e-9);
  const arc = sc.polys[2]; near(arc.p[0], 5); near(arc.p[1], 0); near(arc.p[arc.p.length - 2], 0, 1e-9); near(arc.p[arc.p.length - 1], 5, 1e-9);
  /* LWPOLYLINE z wybrzuszeniem 1 = półokrąg: punkty leżą na okręgu o środku (20,10) r=10 */
  const lw = sc.polys[3]; assert.ok(lw.p.length > 10);
  assert.ok(lw.p.some((v, i) => i % 2 === 0 && v > 25), 'łuk wystaje w prawo');
  /* INSERT: skala 2, obrót 90°, wstawienie (200,100): punkt (10,0) bloku → (200,120) */
  const ins = sc.polys.filter((p) => p.p.length === 4).slice(1);
  const flat = ins.map((p) => p.p.map((v) => Math.round(v * 1000) / 1000).join(','));
  assert.ok(flat.includes('200,100,200,120'), flat.join('|')); assert.ok(flat.includes('200,120,180,120'), flat.join('|'));
  assert.strictEqual(sc.texts.length, 2); assert.strictEqual(sc.texts[0].s, 'Pokój Ø10'); assert.strictEqual(sc.texts[1].s, 'Linia1 linia2');
  const fb = d.fitBounds(); assert.ok(fb && fb.x1 < 1000, 'fit ignoruje wyłączone');
  /* odstający punkt: dużo drobnych linii + jedna ekstremalnie daleko */
  { const rows = [[0, 'SECTION'], [2, 'ENTITIES']]; for (let i = 0; i < 300; i++) rows.push([0, 'LINE'], [8, 'A'], [10, i], [20, i % 10], [11, i + 1], [21, (i + 1) % 10]); rows.push([0, 'LINE'], [8, 'A'], [10, 0], [20, 0], [11, 1e7], [21, 1e7], [0, 'ENDSEC']);
    const dd = C.parse('x.dxf', enc(dx(rows))); const full = dd.bounds(), fit = dd.fitBounds(); assert.ok(full.x1 > 1e6); assert.ok(fit.x1 < 1000, 'fit ' + fit.x1); }
  /* niepoprawne dane nie przewracają parsera */
  assert.doesNotThrow(() => C.parse('b.dxf', enc('0\nSECTION\n2\nENTITIES\n0\nLINE\n10\nabc\n0\nCIRCLE\n40\n\n0\nENDSEC\n')));
  assert.doesNotThrow(() => C.parse('c.dxf', enc('0\nSECTION\n2\nENTITIES\n0\nINSERT\n2\nNIE_MA\n0\nENDSEC\n')));
  /* rekurencyjny blok nie zapętla się */
  { const r = dx([[0, 'SECTION'], [2, 'BLOCKS'], [0, 'BLOCK'], [2, 'A'], [0, 'INSERT'], [2, 'A'], [0, 'LINE'], [10, 0], [20, 0], [11, 1], [21, 1], [0, 'ENDBLK'], [0, 'ENDSEC'], [0, 'SECTION'], [2, 'ENTITIES'], [0, 'INSERT'], [2, 'A'], [0, 'ENDSEC']]);
    const t0 = Date.now(); const dd = C.parse('r.dxf', enc(r)); assert.ok(Date.now() - t0 < 3000); assert.ok(dd.notes.includes('deep')); }

  /* ---- kolory i formaty ---- */
  assert.strictEqual(C.aciColor(1), '#ff0000'); assert.strictEqual(C.aciColor(7), null); assert.strictEqual(C.aciColor(256), null); assert.ok(/^#[0-9a-f]{6}$/.test(C.aciColor(30))); assert.ok(/^#[0-9a-f]{6}$/.test(C.aciColor(254)));
  assert.strictEqual(C.fmtLen(12.34567, 'mm'), '12.346 mm'); assert.strictEqual(C.fmtLen(1234.5, 'mm'), '1234.5 mm');

  /* ---- Gerber ---- */
  const gbr = [
    '%FSLAX24Y24*%', '%MOMM*%', '%ADD10C,0.5*%', '%ADD11R,2X1*%', '%ADD12O,3X1*%', '%ADD13P,2X6*%',
    '%AMRR*21,1,$1,$2*,0,0,0*%', '%ADD14RR,4X2*%',
    'G01*', 'D10*', 'X0Y0D02*', 'X100000Y0D01*', 'X100000Y100000D01*',
    'D11*', 'X200000Y50000D03*', 'D12*', 'X300000Y50000D03*', 'D13*', 'X400000Y50000D03*', 'D14*', 'X500000Y50000D03*',
    'D10*', 'G75*', 'G03*', 'X0Y100000I0J50000D02*', 'X0Y200000I0J50000D01*',
    'G36*', 'X600000Y0D02*', 'G01*', 'X700000Y0D01*', 'X700000Y100000D01*', 'X600000Y100000D01*', 'X600000Y0D01*', 'G37*', 'M02*'].join('\n');
  const g = C.parse('board.gtl', enc(gbr)); assert.strictEqual(g.kind, 'gerber'); assert.strictEqual(g.units, 'mm');
  const gl = g.layers.get('Gerber');
  /* ścieżka: (0,0)->(10,0)->(10,10) jako jedna linia grubości 0.5 */
  assert.deepStrictEqual(gl.polys[0].p, [0, 0, 10, 0, 10, 10]); assert.strictEqual(gl.polys[0].w, 0.5);
  /* flasze: prostokąt, owal, wielokąt, makro roundrect → 4 wypełnienia + region */
  assert.ok(gl.fills.length >= 5, 'fills ' + gl.fills.length);
  const rect = gl.fills[0].p; near(Math.max(...rect.filter((v, i) => i % 2 === 0)) - Math.min(...rect.filter((v, i) => i % 2 === 0)), 2); near(Math.max(...rect.filter((v, i) => i % 2 === 1)) - Math.min(...rect.filter((v, i) => i % 2 === 1)), 1);
  const mac = gl.fills[3].p; near(Math.max(...mac.filter((v, i) => i % 2 === 0)) - Math.min(...mac.filter((v, i) => i % 2 === 0)), 4); near(Math.max(...mac.filter((v, i) => i % 2 === 1)) - Math.min(...mac.filter((v, i) => i % 2 === 1)), 2);
  /* łuk G03 od (0,10) do (0,20) ze środkiem (0,15): wszystkie punkty w odległości 5 */
  const arcp = gl.polys.find((p) => p.p.length > 6 && p.p[1] === 10); assert.ok(arcp); for (let i = 0; i < arcp.p.length; i += 2) near(Math.hypot(arcp.p[i] - 0, arcp.p[i + 1] - 15), 5, 1e-6);
  assert.ok(arcp.p.some((v, i) => i % 2 === 0 && v > 4), 'łuk G03 (przeciwnie do zegara) wybrzusza się w prawo');
  const reg = gl.fills[gl.fills.length - 1].p; assert.strictEqual(reg.length, 10); near(reg[0], 60);
  const gb = g.bounds(); assert.ok(gb.x1 >= 70 && gb.y1 > 20);
  /* cale i pomijanie zer końcowych */
  { const gi = C.parse('x.gbr', enc('%FSTAX25Y25*%\n%MOIN*%\n%ADD10C,0.01*%\nD10*\nX1Y1D02*\nX2Y1D01*\nM02*')); const p = gi.layers.get('Gerber').polys[0]; near(p.p[0], 10 * 25.4); near(p.p[2], 20 * 25.4); near(p.w, 0.254); }
  /* polaryzacja clear jest pomijana i zgłaszana */
  { const gc = C.parse('x.gbr', enc('%FSLAX24Y24*%\n%MOMM*%\n%ADD10C,1*%\nD10*\n%LPC*%\nX0Y0D03*\nM02*')); assert.ok(gc.notes.includes('clear')); assert.strictEqual(gc.layers.get('Gerber').fills.length, 0); }

  /* ---- Excellon ---- */
  const exl = ['M48', 'METRIC,TZ', 'T01C0.800', 'T02C1.000', '%', 'T01', 'X10.0Y20.0', 'X30.5Y20.0', 'T02', 'X5.0Y5.0', 'X50.0Y5.0G85X60.0Y5.0', 'M30'].join('\n');
  const e = C.parse('drill.drl', enc(exl)); assert.strictEqual(e.kind, 'excellon');
  const eh = e.layers.get('Otwory').holes; assert.strictEqual(eh.length, 3); near(eh[0].x, 10); near(eh[0].r, 0.4); near(eh[2].r, 0.5);
  assert.strictEqual(e.layers.get('Otwory').polys.length, 1); near(e.layers.get('Otwory').polys[0].w, 1);
  { const e2 = C.parse('d.txt', enc(['M48', 'INCH,LZ', 'T1C0.020', '%', 'T1', 'X010000Y020000', 'M30'].join('\n'))); assert.strictEqual(e2.kind, 'excellon'); near(e2.layers.get('Otwory').holes[0].x, 1.0 * 25.4, 1e-6); near(e2.layers.get('Otwory').holes[0].y, 2.0 * 25.4, 1e-6); }
  { const e3 = C.parse('d.drl', enc(['M48', 'METRIC', 'T1C0.5', '%', 'T1', 'X012500Y005000', 'M30'].join('\n'))); near(e3.layers.get('Otwory').holes[0].x, 12.5); }

  /* ---- HPGL ---- */
  const h = C.parse('rys.plt', enc('IN;SP1;PU0,0;PD400,0,400,400;PU800,0;PR0,40;SP2;PA;PU1000,1000;CI200;PA0,0;')); assert.strictEqual(h.kind, 'hpgl');
  const hl = h.layers.get('Pióro 1'); assert.deepStrictEqual(hl.polys[0].p, [0, 0, 10, 0, 10, 10]);
  const hc = h.layers.get('Pióro 2'); assert.ok(hc.polys[0].closed); near(hc.polys[0].p[0], 30, 1e-6);
  { const ha = C.parse('a.hpgl', enc('IN;SP1;PU1000,0;PD;PU0,0;PA0,0;PD;PA100,0,100,100;')); assert.ok(ha.layers.get('Pióro 1').polys.length >= 1); }

  /* ---- SVG, DWG, nieznane ---- */
  const sv = C.parse('a.svg', enc('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><rect width="10" height="10"/></svg>')); assert.strictEqual(sv.kind, 'svg'); assert.deepStrictEqual(sv.bounds(), { x0: 0, y0: -100, x1: 200, y1: 0 });
  assert.deepStrictEqual(C.svgSize('<svg width="10mm" height="5mm">'), { w: 10 * 3.7795, h: 5 * 3.7795 });
  assert.ok(C.parse('s.svg', enc('<svg onload="x()"><script>1</script></svg>')).notes.includes('script'));
  assert.throws(() => C.parse('s.svg', enc('<html>')), /./);
  { const dw = new Uint8Array(100); dw.set(enc('AC1032')); let err; try { C.parse('x.dwg', dw); } catch (x) { err = x; } assert.strictEqual(err.code, 'dwg'); assert.strictEqual(err.version, '2018'); }
  { let err; try { C.parse('x.xyz', enc('zzz')); } catch (x) { err = x; } assert.strictEqual(err.code, 'unknown'); }
  { let err; try { C.parse('x.dxf', enc('AutoCAD Binary DXF\r\n\x1a\x00')); } catch (x) { err = x; } assert.strictEqual(err.code, 'dxfbin'); }
  assert.strictEqual(C.sniff('a.bin', enc('0\nSECTION\n2\nHEADER')), 'dxf'); assert.strictEqual(C.sniff('a.bin', enc('G04 x*\n%FSLAX26Y26*%')), 'gerber'); assert.strictEqual(C.sniff('a.txt', enc('M48\nMETRIC')), 'excellon');
  /* kodowanie: DXF w Windows-1250 */
  { const bytes = Uint8Array.from([...enc('0\nSECTION\n2\nHEADER\n9\n$DWGCODEPAGE\n3\nANSI_1250\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n0\nTEXT\n8\n0\n10\n0\n20\n0\n40\n1\n1\n'), 0xb3, 0xf3, 0x64, 0xbf, ...enc('\n0\nENDSEC\n')]); const t = C.parse('p.dxf', bytes).layers.get('0').texts[0].s; assert.strictEqual(t, 'łódź'.replace('ź', 'ż')); }
  /* wydajność: 200 tys. linii DXF */
  { const rows = ['0\nSECTION\n2\nENTITIES']; for (let i = 0; i < 200000; i++) rows.push('0\nLINE\n8\nL\n10\n' + i + '\n20\n0\n11\n' + (i + 1) + '\n21\n5'); rows.push('0\nENDSEC'); const t0 = Date.now(); const dd = C.parse('big.dxf', enc(rows.join('\n'))); assert.strictEqual(dd.layers.get('L').polys.length, 200000); assert.ok(Date.now() - t0 < 8000, 'wolno: ' + (Date.now() - t0)); }
  /* tłumaczenia */
  for (const lang of Object.keys(I.NAMES)) { const T = I.translator(lang); for (const k of ['Warstwy', 'Zmierz']) assert.ok(T(k), lang + k); }
  console.log('OK');
})().catch((e) => { console.error(e); process.exit(1); });

// Paker Design System: bound installer motion to one cycle and honor Windows preferences.
{
  const installer = require('node:fs').readFileSync(require('node:path').join(__dirname, '../desktop/installer/cad.nsi'), 'utf8');
  assert.match(installer, /SystemParametersInfoW\(i 0x1042/);
  assert.match(installer, /\$\{If\} \$1 != 0\s+\$\{AndIf\} \$0 != 0\s+\$\{NSD_CreateTimer\} WelcomeAnimTick 200/);
  assert.match(installer, /\$\{If\} \$AnimIdx >= 6\s+\$\{NSD_KillTimer\} WelcomeAnimTick/);
  assert.match(installer, /Function WelcomeAnimLeave\s+\$\{NSD_KillTimer\} WelcomeAnimTick/);
}
