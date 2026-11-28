/* =========================================================
   A small isometric drafting kit.
   Prisms (extruded polygons) → visible faces → SVG paths,
   painted far to near, so every model is a clean
   hidden-line drawing that can be traced stroke by stroke.
   ========================================================= */

const C30 = Math.cos(Math.PI / 6);
export const proj = ([x, y, z]) => [(x - y) * C30, (x + y) * .5 - z];

const area = poly => { let a = 0; poly.forEach(([x1, y1], i) => { const [x2, y2] = poly[(i + 1) % poly.length]; a += x1 * y2 - x2 * y1; }); return a / 2; };

export function prism(poly, z0, h, cls = '', opt = {}) {
  if (area(poly) < 0) poly = poly.slice().reverse();
  const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  return { kind: 'prism', poly, z0, h, cls, smooth: !!opt.smooth, key: opt.key ?? cx + cy + z0, lines: opt.lines || [] };
}
export const box = (x, y, z, w, d, h, cls, opt) => prism([[x, y], [x + w, y], [x + w, y + d], [x, y + d]], z, h, cls, opt);
export const cyl = (cx, cy, r, z, h, cls, opt = {}) => prism(
  Array.from({ length: opt.n || 28 }, (_, i) => { const t = i / (opt.n || 28) * Math.PI * 2; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; }),
  z, h, cls, { ...opt, smooth: true, key: opt.key ?? cx + cy + z });
export const line = (pts, cls = 'ln') => ({ kind: 'line', pts, cls });
/* the front half of a ring on a cylinder: coin edges, joints */
export const arc = (cx, cy, r, z, cls = 'ln') => line(Array.from({ length: 19 }, (_, i) => { const t = (-45 + i * 10) * Math.PI / 180; return [cx + r * Math.cos(t), cy + r * Math.sin(t), z]; }), cls);

const path = pts => pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(3)} ${p[1].toFixed(3)}`).join('') ;

/* → [{ d, cls, closed }] in paint order, plus bounds */
export function draw(items) {
  const out = [];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const grow = ([x, y]) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
  const P = p => { const q = proj(p); grow(q); return q; };
  const emitLine = l => out.push({ d: path(l.pts.map(P)), cls: l.cls, open: true });

  items.filter(i => i.kind === 'prism').sort((a, b) => a.key - b.key).forEach(pr => {
    const { poly, z0, h } = pr, z1 = z0 + h, n = poly.length;
    const vis = poly.map((a, i) => { const b = poly[(i + 1) % n]; const nx = b[1] - a[1], ny = -(b[0] - a[0]); return { a, b, nx, ny, on: nx + ny > 1e-9 }; });
    if (pr.smooth) {
      // one silhouette for a curved side
      const start = vis.findIndex((v, i) => v.on && !vis[(i - 1 + n) % n].on);
      if (start >= 0) {
        const run = [];
        for (let k = 0; k < n; k++) { const v = vis[(start + k) % n]; if (!v.on) break; run.push(v); }
        const bottom = [run[0].a, ...run.map(v => v.b)];
        const pts = [...bottom.map(([x, y]) => [x, y, z0]), ...bottom.slice().reverse().map(([x, y]) => [x, y, z1])];
        out.push({ d: path(pts.map(P)) + 'Z', cls: `f fs ${pr.cls}` });
      }
    } else {
      vis.forEach(v => {
        if (!v.on) return;
        const side = Math.abs(v.nx) >= Math.abs(v.ny) ? 'fx' : 'fy';
        out.push({ d: path([[...v.a, z0], [...v.b, z0], [...v.b, z1], [...v.a, z1]].map(P)) + 'Z', cls: `f ${side} ${pr.cls}` });
      });
    }
    out.push({ d: path(poly.map(([x, y]) => P([x, y, z1]))) + 'Z', cls: `f ft ${pr.cls}` });
    pr.lines.forEach(emitLine);
  });
  items.filter(i => i.kind === 'line').forEach(emitLine);
  return { els: out, box: [x0, y0, x1 - x0, y1 - y0] };
}

/* =========================================================
   Drawing helpers: lines laid on a plane of a model
   z-plane = a top surface (phone screens, paper),
   y-plane = a face turned to the viewer (monitors, boards)
   ========================================================= */
const Z = .75;
const E = .012;   // lift a drawing off its surface so it reads on top
export const zr = (x0, y0, x1, y1, z, cls = 'ln') => line([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [x0, y0, z]], cls);
export const zs = (x0, x1, y, z, cls = 'ln ln-f') => line([[x0, y, z], [x1, y, z]], cls);
export const yr = (x0, z0, x1, z1, y, cls = 'ln') => line([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [x0, y, z0]], cls);
export const ys = (x0, x1, z, y, cls = 'ln ln-f') => line([[x0, y, z], [x1, y, z]], cls);
export const xr = (y0, z0, y1, z1, x, cls = 'ln') => line([[x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1], [x, y0, z0]], cls);
export const zc = (cx, cy, r, z, cls = 'ln', n = 22) => line(Array.from({ length: n + 1 }, (_, i) => { const t = i / n * Math.PI * 2; return [cx + r * Math.cos(t), cy + r * Math.sin(t), z]; }), cls);
export const yc = (cx, cz, r, y, cls = 'ln', n = 22) => line(Array.from({ length: n + 1 }, (_, i) => { const t = i / n * Math.PI * 2; return [cx + r * Math.cos(t), y, cz + r * Math.sin(t)]; }), cls);
/* a rounded rectangle footprint (phones, cards) */
export const rr = (x0, y0, x1, y1, r, n = 3) => {
  const c = [[x1 - r, y0 + r, -90], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180]], out = [];
  c.forEach(([cx, cy, a0]) => { for (let k = 0; k <= n; k++) { const t = (a0 + 90 * k / n) * Math.PI / 180; out.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); } });
  return out;
};
const rot = (pts, cx, cy, a) => pts.map(([x, y]) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)]);
const rotL = (pts, cx, cy, a, z, cls) => line(rot(pts, cx, cy, a).map(([x, y]) => [x, y, z]), cls);
const check = (x, y, z, s = .22, cls = 'ln acc-ln ln-b') => line([[x - s, y, z], [x - s * .2, y + s * .7, z], [x + s * 1.1, y - s * .9, z]], cls);
const checkY = (x, z, y, s = .22, cls = 'ln acc-ln ln-b') => line([[x - s, y, z], [x - s * .2, y, z - s * .7], [x + s * 1.1, y, z + s * .9]], cls);
const coins = (cx, cy, r, z, n) => Array.from({ length: n - 1 }, (_, k) => arc(cx, cy, r, z + (k + 1) * .3));
const plinth = () => [box(-5, -5, 0, 10, 10, .45, 'pl', { key: -99 }), box(-4.7, -4.7, .45, 9.4, 9.4, .3, 'pl', { key: -98 })];
/* a flat phone: body, then the glass edge; returns [items, top z] */
const phone = (x0, y0, x1, y1, key = -10) => {
  const zt = Z + .36;
  return [[prism(rr(x0, y0, x1, y1, .55), Z, .36, 'dev', { key, lines: [line([...rr(x0 + .18, y0 + .18, x1 - .18, y1 - .18, .42), rr(x0 + .18, y0 + .18, x1 - .18, y1 - .18, .42)[0]].map(([x, y]) => [x, y, zt + E]))] })], zt + E];
};

/* screen drawings belong to the phone: paint them with it, not over whatever stands in front */
const stick = (items, ph, z) => {
  const host = ph[0];
  return items.filter(it => {
    if (it.kind === 'line' && it.pts.every(p => Math.abs(p[2] - z) < 1e-6)) { host.lines.push(it); return false; }
    return true;
  });
};

/* =========================================================
   The eight projects, each drawn as what it is
   ========================================================= */
export const MODELS = {
  // a phone with the split on screen, and the money it moves
  mull: () => {
    const [ph, z] = phone(-4.2, -4.2, .1, 3.9);
    const rows = [-1.15, -.2, .75];
    return stick([
      ...plinth(), ...ph,
      line([[-2.4, -3.75, z], [-1.6, -3.75, z]], 'ln ln-b'),
      zs(-3.6, -3.25, -3.15, z, 'ln'), line([[-3.45, -3.32, z], [-3.6, -3.15, z], [-3.45, -2.98, z]], 'ln'),
      zs(-3.0, -1.4, -3.15, z, 'ln ln-b'),
      zs(-3.6, -2.6, -2.6, z), zs(-3.6, -1.3, -2.2, z, 'ln acc-ln ln-x'),
      zs(-3.6, -.3, -1.7, z, 'ln'),
      ...rows.flatMap((y, i) => [zc(-3.2, y, .3, z, i === 0 ? 'ln ln-a' : 'ln'), zs(-2.7, -1.6, y - .12, z, 'ln'), zs(-2.7, -2.1, y + .2, z), zs(-1.1, -.45, y - .05, z, i === 0 ? 'ln acc-ln ln-b' : 'ln ln-b')]),
      box(-3.6, 1.7, z, 3.3, .85, .1, 'acc', { key: 2, lines: [zs(-2.6, -1.3, 2.12, z + .1 + E, 'ln ln-b')] }),
      zs(-2.4, -1.6, 3.35, z, 'ln ln-b'),
      cyl(2.6, -2.1, 1.15, Z, 2.1, '', { lines: coins(2.6, -2.1, 1.15, Z, 7), key: 1 }),
      cyl(2.7, 1.8, 1.15, Z, .9, '', { lines: coins(2.7, 1.8, 1.15, Z, 3), key: 4 }),
      cyl(2.7, 1.8, 1.15, Z + .9, .3, 'acc', { key: 4.1 }),
      line([[2.1, -1.4, Z + 2.6], [3.1, -.2, Z + 3.3], [3.1, 1.3, Z + 1.7]], 'ln acc-ln ln-dash'),
      line([[2.8, 1, Z + 2.05], [3.1, 1.3, Z + 1.7], [3.35, .92, Z + 2.05]], 'ln acc-ln'),
    ], ph, z);
  },
  // a terminal where the agent works, the gate it stops at, the machine it lives on
  alfard: () => {
    const T = Z + 4.6, y = -3.2 + E;
    const tw = (z, x1, cls) => ys(-3.5, x1, z, y, cls);
    return [
      ...plinth(),
      box(-4.4, -3.6, Z, 5.4, .4, 4.6, 'dev', { key: -8, lines: [
        ys(-4.4, 1, T - .55, y, 'ln'),
        ...[-4.05, -3.75, -3.45].map(x => yc(x, T - .28, .11, y, 'ln ln-a', 10)),
        ys(-3.9, -3.65, T - 1.05, y, 'ln acc-ln ln-b'), tw(T - 1.05, -1.2, 'ln ln-b'),
        tw(T - 1.45, -.4), tw(T - 1.8, -1.6), tw(T - 2.15, -.9),
        yr(-3.95, T - 3.25, .6, T - 2.6, y, 'ln acc-ln'),
        ys(-3.7, -1.5, T - 2.93, y, 'ln acc-ln ln-b'), ys(-1.2, -.6, T - 2.93, y, 'ln acc-ln'),
        yr(-.3, T - 3.15, -.05, T - 2.7, y, 'ln ln-a'),
        tw(T - 3.7, -2.2), tw(T - 4.05, -1.4),
      ] }),
      box(2, -3.9, Z, 2, 3, 3.4, 'dev', { key: -7, lines: [
        ...[0, 1, 2, 3, 4, 5].map(k => line([[4 + E, -3.5, Z + 2.6 - k * .22], [4 + E, -1.3, Z + 2.6 - k * .22]], 'ln ln-f')),
        zc(3.5, -1.3, .14, Z + 3.4 + E, 'ln ln-a', 10),
        line([[4 + E, -3.6, Z + 3.0], [4 + E, -3.25, Z + 3.0]], 'ln acc-ln ln-b'),
      ] }),
      box(-4, 1.2, Z, 1.5, 1.5, 1.5, '', { key: 1, lines: [line([[-3.6, 2.7 + E, Z + .5], [-3.25, 2.7 + E, Z + 1.0], [-2.9, 2.7 + E, Z + .5]], 'ln')] }),
      box(-1.2, 1.1, Z, .6, .9, 2.3, '', { key: 1.5 }),
      box(-.6, 1.4, Z + 1.75, 4.6, .3, .3, 'acc', { key: 2.2, lines: [0, 1, 2, 3].map(k => line([[.1 + k * 1.1, 1.7 + E, Z + 1.75], [.6 + k * 1.1, 1.7 + E, Z + 2.05]], 'ln')) }),
      box(3.6, 1.2, Z, .4, .7, 1.6, '', { key: 4 }),
      line([[-4.2, 3.4, Z + E], [4.2, 3.4, Z + E]], 'ln ln-dash'),
    ];
  },
  // the morning edition, laid out
  article: () => {
    const z = Z + .54 + E, x0 = -2.8;
    const col = (xa, xb, ya, n) => Array.from({ length: n }, (_, k) => zs(xa, k === n - 1 ? (xa + xb) / 2 : xb, ya + k * .28, z));
    return [
      ...plinth(),
      box(-3.9, -2.9, Z, 7.4, 5.6, .18, '', { key: -4 }),
      box(-3.6, -2.7, Z + .18, 7.4, 5.6, .18, '', { key: -3 }),
      box(-3.2, -2.5, Z + .36, 7.4, 5.8, .18, '', { key: -2, lines: [
        zs(x0, 3.8, -1.25, z, 'ln'), zs(x0, 3.8, -1.18, z, 'ln'),
        zs(x0, -1.9, -1.95, z), zs(2.8, 3.8, -1.95, z),
        line([[-.9, -2.1, z], [2.1, -2.1, z]], 'ln acc-ln ln-x'),
        zs(x0, 3.4, -.8, z, 'ln ln-b'), zs(x0, 1.2, -.45, z, 'ln ln-b'),
        zr(.9, -.1, 3.8, 1.75, z, 'ln'),
        line([[.9, 1.45, z], [1.8, .6, z], [2.4, 1.1, z], [3, .3, z], [3.8, 1.2, z]], 'ln acc-ln'),
        zc(3.2, .25, .2, z, 'ln acc-ln', 12),
        zs(.9, 2.6, 2.0, z),
        ...col(x0, -1.15, -.05, 11), ...col(-.95, .65, -.05, 11), ...col(.9, 3.8, 2.35, 3),
        line([[-1.05, -.05, z], [-1.05, 2.85, z]], 'ln ln-f'),
      ] }),
      box(-4.4, 3.4, Z, 1.1, 1.1, .5, '', { key: 5, lines: [zc(-3.85, 3.95, .32, Z + .5 + E, 'ln', 14)] }),
    ];
  },
  // the hospital, the QR sign at the door, the queue and the screen it watches
  forbaxy: () => {
    const T = Z + 4.4;
    const winY = [1.1, 2.2, 3.3].flatMap(z => [-3.8, -2.85, -1.9, -.95].filter((x, i) => !(z === 1.1 && (i === 1 || i === 2))).map(x => yr(x, Z + z, x + .55, Z + z + .62, .6 + E, 'ln')));
    const winX = [1.1, 2.2, 3.3].flatMap(z => [-3.8, -2.75, -1.7, -.65].map(y => xr(y, Z + z, y + .55, Z + z + .62, .4 + E, 'ln')));
    const qr = [];
    const Q = [[1,1,1,0,1],[1,0,1,1,0],[1,1,1,0,1],[0,1,0,1,1],[1,0,1,1,1]];
    Q.forEach((row, r) => row.forEach((v, c) => { if (v) qr.push(yr(-3.85 + c * .26, Z + 1.95 - r * .26, -3.65 + c * .26, Z + 2.15 - r * .26, 2.9 + E, 'ln ln-d')); }));
    return [
      ...plinth(),
      box(-4.3, -4.3, Z, 4.7, 4.9, 4.4, '', { key: -6, lines: [...winY, ...winX,
        yr(-2.75, Z, -1.85, Z + .95, .6 + E, 'ln acc-ln'), line([[-2.3, .6 + E, Z], [-2.3, .6 + E, Z + .95]], 'ln acc-ln')] }),
      box(-3.1, .6, Z + 1.0, 1.6, .7, .12, '', { key: 1 }),
      box(-2.6, -2.2, T, 1.6, .5, .3, 'acc', { key: 2 }), box(-2.05, -2.75, T, .5, 1.6, .3, 'acc', { key: 2.1 }),
      box(-4.1, 2.7, Z, 1.65, .2, 2.5, '', { key: 3, lines: [...qr, yr(-3.95, Z + .35, -2.6, Z + .62, 2.9 + E, 'ln acc-ln')] }),
      box(2.45, -3.6, Z, .3, .2, 1.5, '', { key: -1 }),
      box(.9, -3.8, Z + 1.5, 3.4, .25, 2.2, 'dev', { key: -.5, lines: [
        ys(1.2, 2.4, Z + 3.35, -3.55 + E), ys(1.2, 2.6, Z + 2.75, -3.55 + E, 'ln acc-ln ln-x'), ys(3.0, 4.0, Z + 2.75, -3.55 + E, 'ln ln-b'),
        ys(1.2, 4.0, Z + 2.35, -3.55 + E, 'ln'), ys(1.2, 2.0, Z + 2.0, -3.55 + E), ys(3.2, 4.0, Z + 2.0, -3.55 + E), ys(1.2, 2.0, Z + 1.75, -3.55 + E), ys(3.2, 4.0, Z + 1.75, -3.55 + E),
      ] }),
      ...[[1.8, -1.6, 'acc'], [2.3, -.2, ''], [2.8, 1.2, ''], [3.3, 2.6, '']].flatMap(([x, y, c], i) => [cyl(x, y, .32, Z, 1.15, c, { n: 12, key: 3 + i }), cyl(x, y, .22, Z + 1.3, .38, c, { n: 12, key: 3.1 + i })]),
    ];
  },
  // a voice note goes in on the phone; the schemes come out as papers
  haqdar: () => {
    const [ph, z] = phone(-4.3, -4.3, -.4, 3.9);
    const wave = Array.from({ length: 13 }, (_, k) => { const h = [.1, .22, .34, .18, .3, .4, .26, .14, .32, .2, .12, .24, .1][k]; return line([[-3.05 + k * .14, -2.2 - h, z], [-3.05 + k * .14, -2.2 + h, z]], 'ln acc-ln'); });
    const docs = [0, 1, 2].map(i => {
      const x = .6 + i * .35, y = -3.4 + i * 1.75, h = 3.4 - i * .35, fy = y + .14 + E;
      return box(x, y, Z, 3, .14, h, i === 2 ? '' : '', { key: i - 1, lines: [
        ys(x + .35, x + 2.1, Z + h - .45, fy, 'ln ln-b'), ys(x + .35, x + 2.6, Z + h - .85, fy), ys(x + .35, x + 2.4, Z + h - 1.1, fy), ys(x + .35, x + 1.6, Z + h - 1.35, fy),
        yc(x + 2.25, Z + .75, .38, fy, 'ln acc-ln'), checkY(x + 2.22, Z + .75, fy, .17),
      ] });
    });
    return stick([
      ...plinth(), ...ph,
      zc(-3.65, -3.45, .22, z, 'ln ln-a', 12), zs(-3.25, -2.1, -3.5, z, 'ln ln-b'), zs(-3.25, -2.6, -3.25, z), zs(-4, -.7, -2.95, z, 'ln'),
      zr(-3.9, -2.6, -1.1, -1.8, z, 'ln'),
      line([[-3.65, -2.42, z], [-3.65, -1.98, z], [-3.3, -2.2, z], [-3.65, -2.42, z]], 'ln ln-d'),
      ...wave,
      zr(-3.2, -1.45, -.75, -.35, z, 'ln'), zs(-3, -1, -1.15, z), zs(-3, -1.5, -.85, z), zs(-3, -1.9, -.55, z),
      zr(-3.9, 0, -.75, 2.55, z, 'ln'), zs(-3.7, -1.9, .35, z, 'ln ln-b'),
      ...[.95, 1.5, 2.05].flatMap(y => [check(-3.5, y, z, .16), zs(-3.1, -1.0, y, z, 'ln')]),
      zr(-3.9, 2.95, -.75, 3.5, z, 'ln'), zc(-1.05, 3.22, .17, z, 'ln ln-a', 12),
      ...docs,
      line([[-.3, -1.9, Z + 1.6], [.55, -2.6, Z + 1.6]], 'ln acc-ln ln-dash'),
    ], ph, z);
  },
  // the plan on the big screen, kept current by the AI on the laptop
  rimila: () => {
    const T = Z + 5.2, B = Z + 1.5, y = -3.25 + E;
    const cols = [[-3.4, -1.7], [-1.5, .2], [.4, 2.1]];
    const card = (c, k, cls = 'ln') => yr(cols[c][0], T - 1.35 - k * .7, cols[c][1], T - .8 - k * .7, y, cls);
    return [
      ...plinth(),
      box(-2.2, -4.4, Z, 2.4, 1.3, .12, '', { key: -12 }),
      box(-1.3, -3.85, Z + .12, .6, .4, 1.4, '', { key: -11 }),
      box(-4.3, -3.55, B, 6.8, .3, T - B, 'dev', { key: -10, lines: [
        ys(-4.3, 2.5, T - .4, y, 'ln'), ...[-4.0, -3.75].map(x => yc(x, T - .2, .08, y, 'ln ln-a', 8)),
        ...cols.map(([a]) => ys(a, a + .7, T - .62, y, 'ln ln-b')),
        card(0, 0), card(0, 1), card(0, 2), ...[0, 1, 2].map(k => checkY(-3.15, T - 1.07 - k * .7, y, .12)),
        ...[0, 1, 2].map(k => ys(-2.85, -1.95, T - 1.07 - k * .7, y)),
        card(1, 0, 'ln acc-ln'), ys(-1.3, -.2, T - 1.07, y, 'ln acc-ln ln-b'), card(1, 1), ys(-1.3, -.4, T - 1.77, y),
        card(2, 0), ys(.6, 1.6, T - 1.07, y),
        yr(.2, T - 2.75, 1.9, T - 2.2, y, 'ln acc-ln ln-dash'),
      ] }),
      box(-3.9, -1.5, Z, 4.4, 1.5, .16, '', { key: -2, lines: [
        ...[0, 1, 2, 3].map(r => zs(-3.7, .3, -1.3 + r * .33, Z + .16 + E, 'ln ln-f')),
        ...Array.from({ length: 12 }, (_, c) => line([[-3.7 + c * .36, -1.3, Z + .16 + E], [-3.7 + c * .36, -.3, Z + .16 + E]], 'ln ln-f')),
        zs(-2.6, -.6, -.15, Z + .16 + E, 'ln'),
      ] }),
      box(1.3, .5, Z, 3, 2.3, .14, '', { key: 1 }),
      box(1.3, .3, Z + .14, 3, .2, 2, 'dev', { key: .9, lines: [
        ys(1.6, 2.4, Z + 1.75, .5 + E, 'ln acc-ln ln-b'), ys(1.6, 3.6, Z + 1.45, .5 + E), ys(1.9, 3.3, Z + 1.2, .5 + E), ys(1.9, 3.8, Z + .95, .5 + E, 'ln acc-ln'), ys(1.6, 2.8, Z + .7, .5 + E),
      ] }),
      line([[2.2, .3, Z + 2.4], [1.8, -1.4, Z + 3.6], [1.05, -3.25, T - 2.48]], 'ln acc-ln ln-dash'),
    ];
  },
  // the feed on the phone, and the story you just swiped away
  bite: () => {
    const [ph, z] = phone(-4.3, -4.3, -.5, 3.9);
    const fz = Z + 1.5;
    const card = [[.6, -2.6], [3.7, -2.6], [3.7, 1.9], [.6, 1.9]];
    const R = (pts, cls) => rotL(pts, 2.15, -.35, .36, fz + .1 + E, cls);
    return stick([
      ...plinth(), ...ph,
      zs(-3.3, -1.5, -3.6, z, 'ln ln-b'), zc(-.95, -3.6, .16, z, 'ln ln-a', 10),
      zr(-3.65, -3.05, -1.3, 1.85, z, 'ln ln-f'), zr(-3.8, -3.15, -1.15, 1.75, z, 'ln ln-f'),
      zr(-3.95, -3.25, -1.0, 1.65, z, 'ln'),
      zr(-3.75, -3.05, -1.2, -1.2, z, 'ln'), line([[-3.75, -1.5, z], [-2.9, -2.3, z], [-2.3, -1.8, z], [-1.7, -2.6, z], [-1.2, -2.0, z]], 'ln'), zc(-1.75, -2.6, .17, z, 'ln', 10),
      zs(-3.75, -1.3, -.8, z, 'ln ln-b'), zs(-3.75, -2.0, -.45, z, 'ln ln-b'),
      zs(-3.75, -1.2, -.05, z), zs(-3.75, -1.6, .25, z), zs(-3.75, -2.4, .55, z),
      zr(-3.75, 1.0, -2.95, 1.35, z, 'ln acc-ln'),
      zc(-3.15, 2.75, .42, z, 'ln'), line([[-3.3, 2.6, z], [-3.0, 2.9, z]], 'ln'), line([[-3.0, 2.6, z], [-3.3, 2.9, z]], 'ln'),
      zc(-1.75, 2.75, .42, z, 'ln ln-a'),
      prism(rot(card, 2.15, -.35, .36), fz, .1, 'acc', { key: 6, lines: [
        R([[.85, -2.35], [3.45, -2.35], [3.45, -.6], [.85, -.6], [.85, -2.35]], 'ln'),
        R([[.85, -.9], [1.7, -1.6], [2.3, -1.1], [3.0, -1.9], [3.45, -1.4]], 'ln'),
        R([[.85, -.2], [3.2, -.2]], 'ln ln-b'), R([[.85, .15], [2.5, .15]], 'ln ln-b'),
        R([[.85, .55], [3.3, .55]], 'ln'), R([[.85, .85], [2.8, .85]], 'ln'),
      ] }),
      line([[-.6, -1.8, z + .2], [.2, -1.7, fz - .3], [.8, -1.2, fz]], 'ln acc-ln ln-dash'),
    ], ph, z);
  },
  // a real chart up on the board; a lesson and a quiz on the table
  stocky: () => {
    const T = Z + 4.2, B = Z + .2, y = -3.3 + E;
    const C = [[1.2, 1.8, 1.0, 2.0], [1.8, 1.5, 1.3, 2.2], [1.5, 2.3, 1.3, 2.6], [2.3, 2.1, 1.9, 2.6], [2.1, 2.9, 1.9, 3.2], [2.9, 2.6, 2.4, 3.1], [2.6, 3.4, 2.4, 3.7]];
    const candles = C.flatMap(([o, c, lo, hi], i) => {
      const x = -3.6 + i * .68, up = c > o;
      return [line([[x + .17, y, Z + lo], [x + .17, y, Z + hi]], up ? 'ln acc-ln' : 'ln'), yr(x, Z + Math.min(o, c), x + .34, Z + Math.max(o, c), y, up ? 'ln ln-a' : 'ln ln-d')];
    });
    return [
      ...plinth(),
      box(-4.3, -3.6, B, 6.6, .3, T - B, 'dev', { key: -6, lines: [
        ys(-4.3, 2.3, T - .45, y, 'ln'), ys(-4.0, -2.6, T - .22, y, 'ln ln-b'), ys(1.0, 1.9, T - .22, y, 'ln acc-ln ln-b'),
        ...[1, 2, 3].map(k => ys(-3.9, .9, Z + k * .95, y, 'ln ln-f')),
        line([[-3.9, y, Z + .55], [.9, y, Z + .55]], 'ln'),
        ...candles,
        line(C.map(([o, c], i) => [-3.43 + i * .68, y, Z + (o + c) / 2 + .05]), 'ln acc-ln'),
        yr(1.0, Z + 3.35, 2.1, Z + 3.75, y, 'ln acc-ln'), ys(1.2, 1.9, Z + 3.55, y, 'ln acc-ln ln-b'),
        yc(.95, Z + 3.55, .09, y, 'ln ln-a', 8),
      ] }),
      box(-4.2, -2.6, Z, .3, .2, .2, '', { key: -5 }),
      box(-4.2, -.8, Z, 3.6, 4.7, .12, '', { key: 1, lines: [
        zs(-3.85, -1.6, -.4, Z + .12 + E, 'ln ln-b'), zs(-3.85, -2.4, -.05, Z + .12 + E, 'ln'),
        ...[.4, .7, 1.0, 1.3].map(yy => zs(-3.85, -1.0, yy, Z + .12 + E)),
        zr(-3.85, 1.7, -1.0, 3.3, Z + .12 + E, 'ln'), line([[-3.85, 3.0, Z + .12 + E], [-3.0, 2.3, Z + .12 + E], [-2.2, 2.7, Z + .12 + E], [-1.0, 1.9, Z + .12 + E]], 'ln acc-ln'),
      ] }),
      box(.1, -.8, Z, 3.9, 4.7, .12, '', { key: 2, lines: [
        zs(.5, 3.0, -.35, Z + .12 + E, 'ln ln-b'), zs(.5, 2.2, 0, Z + .12 + E, 'ln ln-b'),
        ...[.8, 1.6, 2.4, 3.2].flatMap((yy, i) => [zr(.45, yy - .3, 3.65, yy + .3, Z + .12 + E, i === 1 ? 'ln acc-ln' : 'ln ln-f'), zc(.8, yy, .14, Z + .12 + E, i === 1 ? 'ln ln-a' : 'ln', 10), zs(1.15, 2.6 - i * .2, yy, Z + .12 + E, i === 1 ? 'ln acc-ln' : 'ln')]),
        check(3.2, 1.6, Z + .12 + E, .17),
      ] }),
    ];
  },
  // men's skincare for Indian cities: the storefront, the range, the AQI and water ticker
  osse: () => {
    const T = Z + 4.4, y = -3.6 + E;
    const prod = x => [yr(x, Z + .55, x + 1.35, Z + 1.95, y, 'ln'), yr(x + .5, Z + .8, x + .85, Z + 1.5, y, 'ln ln-d'), ys(x + .2, x + 1.0, Z + .4, y)];
    return [
      ...plinth(),
      box(-4.4, -3.9, Z, 5.8, .3, 4.4, 'dev', { key: -8, lines: [
        ys(-4.4, 1.4, T - .45, y, 'ln'), ...[-4.1, -3.85, -3.6].map(x => yc(x, T - .22, .08, y, 'ln ln-a', 8)),
        ys(-1.9, -.7, T - .8, y, 'ln ln-b'),
        ys(-4.0, -.4, T - 1.3, y, 'ln ln-x'), ys(-4.0, -1.6, T - 1.75, y, 'ln ln-x'), ys(-4.0, -1.0, T - 2.15, y),
        ...prod(-4.0), ...prod(-2.4), ...prod(-.8),
      ] }),
      cyl(-3.0, .4, .55, Z, 2.5, '', { key: 1, lines: [arc(-3.0, .4, .55, Z + 1.9)] }), cyl(-3.0, .4, .32, Z + 2.5, .45, 'acc', { key: 1.1 }),
      cyl(-1.4, 1.3, .5, Z, 2.0, '', { key: 1.5 }), cyl(-1.4, 1.3, .14, Z + 2.0, .4, '', { key: 1.6 }), box(-1.45, 1.05, Z + 2.4, .35, .6, .2, 'acc', { key: 1.7 }),
      box(.0, -.4, Z, 1.6, .75, .5, '', { key: 1.2, lines: [line([[.0, .35 + E, Z + .25], [1.6, .35 + E, Z + .25]], 'ln ln-f')] }),
      cyl(.9, 1.9, .8, Z, .8, '', { key: 3 }), cyl(.9, 1.9, .82, Z + .8, .28, 'acc', { key: 3.1 }),
      box(2.0, -3.6, Z, .25, 1.6, 4.0, '', { key: -6 }),
      box(-4.3, 3.5, Z, 8.6, .7, .22, 'acc', { key: 6, lines: [
        zs(-4.0, -2.8, 3.85, Z + .22 + E, 'ln ln-b'), zc(-2.4, 3.85, .12, Z + .22 + E, 'ln ln-d', 8), zs(-2.1, -.6, 3.85, Z + .22 + E, 'ln ln-b'), zc(-.2, 3.85, .12, Z + .22 + E, 'ln ln-d', 8), zs(.1, 2.4, 3.85, Z + .22 + E, 'ln ln-b'),
      ] }),
    ];
  },
  // a homestay in Srinagar: the house, the booking on the phone, the camera it all started with
  mahatta: () => {
    const [ph, z] = phone(.9, -.7, 4.2, 4.3, 2);
    const fy = -.4 + E, fx = .4 + E;
    return stick([
      ...plinth(),
      box(-4.3, -4.0, Z, 4.7, 3.6, 2.6, '', { key: -6, lines: [
        ...[-3.9, -2.9, -1.0].map(x => yr(x, Z + 1.0, x + .6, Z + 1.9, fy, 'ln')), yr(-2.1, Z, -1.4, Z + 1.5, fy, 'ln acc-ln'),
        ...[-3.5, -2.3, -1.1].map(yy => xr(yy, Z + 1.0, yy + .6, Z + 1.9, fx, 'ln')),
        ys(-4.3, .4, Z + 2.25, fy, 'ln ln-f'),
      ] }),
      box(-4.7, -4.4, Z + 2.6, 5.5, 4.4, .3, '', { key: -5 }),
      box(-4.1, -3.8, Z + 2.9, 4.3, 3.2, .3, '', { key: -4.9 }),
      box(-3.5, -3.2, Z + 3.2, 3.1, 2.0, .3, 'acc', { key: -4.8 }),
      box(-2.9, -2.6, Z + 3.5, 1.9, .8, .3, '', { key: -4.7 }),
      cyl(2.9, -3.2, .18, Z, 2.0, '', { key: -2, n: 10 }), cyl(2.9, -3.2, 1.3, Z + 2.0, .7, '', { key: -1.9 }), cyl(2.9, -3.2, .9, Z + 2.7, .6, '', { key: -1.8 }),
      box(-3.9, 1.4, Z, 1.7, 1.3, 1.2, '', { key: 1, lines: [yc(-3.05, Z + .6, .42, 2.7 + E, 'ln'), yc(-3.05, Z + .6, .22, 2.7 + E, 'ln ln-a', 14), zr(-3.6, 1.6, -3.2, 1.9, Z + 1.2 + E, 'ln')] }),
      ...ph,
      zr(1.3, -.3, 3.8, 1.3, z, 'ln'), line([[1.3, 1.0, z], [2.0, .3, z], [2.6, .8, z], [3.2, 0, z], [3.8, .6, z]], 'ln acc-ln'),
      zs(1.3, 3.0, 1.7, z, 'ln ln-b'), zs(1.3, 2.4, 2.05, z),
      zr(1.3, 2.4, 2.45, 2.95, z, 'ln'), zr(2.65, 2.4, 3.8, 2.95, z, 'ln'),
      box(1.3, 3.25, z, 2.5, .55, .1, 'acc', { key: 3 }),
    ], ph, z);
  },
  // luxury menswear: the storefront, the rail, the bag
  viraj: () => {
    const T = Z + 4.6, y = -3.7 + E;
    const jacket = (x, c) => box(x, -2.95, Z + 1.0, .85, .22, 2.2, c, { key: -3 + x * .01, lines: [line([[x + .1, -2.73 + E, Z + 3.2], [x + .425, -2.73 + E, Z + 2.3], [x + .75, -2.73 + E, Z + 3.2]], 'ln'), line([[x + .425, -2.73 + E, Z + 2.3], [x + .425, -2.73 + E, Z + 1.0]], 'ln ln-f')] });
    return [
      ...plinth(),
      box(-4.4, -4.0, Z, 4.8, .3, 4.6, 'dev', { key: -8, lines: [
        ys(-4.4, .4, T - .45, y, 'ln'), ys(-2.6, -1.4, T - .25, y, 'ln ln-b'),
        yr(-4.0, T - 2.6, 0, T - .75, y, 'ln'),
        line([[-2.4, y, T - .95], [-2.75, y, T - 1.4], [-2.6, y, T - 2.6]], 'ln acc-ln'), line([[-1.6, y, T - .95], [-1.25, y, T - 1.4], [-1.4, y, T - 2.6]], 'ln acc-ln'), line([[-2.4, y, T - .95], [-2.0, y, T - 1.6], [-1.6, y, T - .95]], 'ln acc-ln'),
        ys(-4.0, -1.2, T - 2.95, y, 'ln ln-b'),
        ...[-4.0, -2.65, -1.3].map(x => yr(x, Z + .35, x + 1.15, Z + 1.35, y, 'ln')),
      ] }),
      box(1.4, -3.1, Z, .2, .2, 3.6, '', { key: -4 }), box(4.3, -3.1, Z, .2, .2, 3.6, '', { key: -3.9 }), box(1.4, -3.1, Z + 3.4, 3.1, .2, .2, '', { key: -2 }),
      jacket(1.8, ''), jacket(2.75, 'acc'), jacket(3.7, ''),
      ...[0, 1, 2].map(k => box(-3.8, 1.0, Z + k * .32, 2.3, 1.7, .32, k === 1 ? 'acc' : '', { key: 1 + k * .1, lines: k === 2 ? [line([[-3.1, 1.0, Z + .96 + E], [-2.65, 1.5, Z + .96 + E], [-2.2, 1.0, Z + .96 + E]], 'ln')] : [] })),
      box(1.4, 1.6, Z, 1.8, .9, 1.7, 'acc', { key: 4, lines: [line([[1.85, 2.5 + E, Z + 1.7], [1.95, 2.5 + E, Z + 2.2], [2.65, 2.5 + E, Z + 2.2], [2.75, 2.5 + E, Z + 1.7]], 'ln'), ys(1.75, 2.85, Z + .9, 2.5 + E, 'ln ln-b')] }),
    ];
  },
  // the morning briefing on the world economy, a globe, a cup of coffee
  powerpolicy: () => {
    const z = Z + .16 + E;
    const story = (yy, k) => [zc(-3.6, yy, .25, z, k === 0 ? 'ln ln-a' : 'ln', 12), zs(-3.15, -.2, yy - .12, z, 'ln ln-b'), zs(-3.15, -1.0, yy + .2, z), zs(-1.0, -.4, yy + .2, z, 'ln acc-ln ln-b')];
    const gx = 2.6, gy = -2.2, gz = Z + 2.7, R = 1.35, N = 26;
    const ringPts = f => Array.from({ length: N + 1 }, (_, i) => f(i / N * Math.PI * 2));
    return [
      ...plinth(),
      box(-4.3, -4.2, Z, 4.6, 7.8, .16, '', { key: -4, lines: [
        zs(-4.0, -1.6, -3.7, z, 'ln ln-x'), zs(-4.0, -2.6, -3.25, z), zs(-1.2, .0, -3.25, z),
        zs(-4.0, .0, -2.9, z, 'ln'),
        ...story(-2.2, 0), ...story(-.9, 1), ...story(.4, 2), ...story(1.7, 3),
        zr(-4.0, 2.6, .0, 3.3, z, 'ln acc-ln'), zs(-3.7, -1.5, 2.95, z, 'ln acc-ln ln-b'),
      ] }),
      cyl(gx, gy, .85, Z, .22, '', { key: -3 }), cyl(gx, gy, .1, Z + .22, 1.15, '', { key: -2.9, n: 8 }),
      line(ringPts(t => [gx + R * Math.cos(t), gy, gz + R * Math.sin(t)]), 'ln'),
      line(ringPts(t => [gx, gy + R * Math.cos(t), gz + R * Math.sin(t)]), 'ln'),
      line(ringPts(t => [gx + R * Math.cos(t), gy + R * Math.sin(t), gz]), 'ln acc-ln'),
      line(ringPts(t => [gx + R * .7 * Math.cos(t), gy + R * .7 * Math.sin(t), gz + R * .7]), 'ln ln-f'),
      line(ringPts(t => [gx + R * .7 * Math.cos(t), gy + R * .7 * Math.sin(t), gz - R * .7]), 'ln ln-f'),
      cyl(2.8, 2.2, 1.0, Z, .1, '', { key: 5 }),
      cyl(2.8, 2.2, .6, Z + .1, .95, 'acc', { key: 5.1 }),
      line([[3.3, 2.65, Z + .9], [3.75, 3.05, Z + .75], [3.75, 3.05, Z + .35], [3.3, 2.65, Z + .25]], 'ln ln-b'),
      ...[0, 1].map(k => line(Array.from({ length: 7 }, (_, i) => [2.6 + k * .4 + .16 * Math.sin(i * 1.3 + k), 2.2, Z + 1.3 + i * .26]), 'ln acc-ln')),
      box(1.0, .2, Z, 1.8, 1.2, .08, '', { key: 2, lines: [line([[1.0, .2, Z + .08 + E], [1.9, .85, Z + .08 + E], [2.8, .2, Z + .08 + E]], 'ln')] }),
    ];
  },
  // a GTA V roleplay server: the game on screen, the cars in town, the box it runs on
  vortex: () => {
    const T = Z + 5.0, B = Z + 1.5, y = -3.5 + E;
    return [
      ...plinth(),
      box(-2.2, -4.3, Z, 2.4, 1.3, .12, '', { key: -12 }),
      box(-1.3, -3.85, Z + .12, .6, .4, 1.4, '', { key: -11 }),
      box(-4.4, -3.8, B, 6.2, .3, T - B, 'dev', { key: -10, lines: [
        ys(-4.1, -2.6, T - .35, y, 'ln acc-ln ln-x'), ys(-4.1, -3.0, T - .6, y, 'ln ln-x'),
        ys(-.6, 1.5, T - .4, y, 'ln ln-b'), ys(-.2, 1.5, T - .7, y),
        yr(-4.1, B + .25, -2.1, B + 1.9, y, 'ln'),
        ...[0, 1, 2].map(k => line([[-4.1 + (k + 1) * .5, y, B + .25], [-4.1 + (k + 1) * .5, y, B + 1.9]], 'ln ln-f')),
        ...[0, 1].map(k => ys(-4.1, -2.1, B + .8 + k * .55, y, 'ln ln-f')),
        line([[-3.6, y, B + .45], [-3.6, y, B + 1.35], [-2.6, y, B + 1.35], [-2.6, y, B + 1.7]], 'ln acc-ln ln-b'), yc(-2.6, B + 1.7, .1, y, 'ln ln-a', 8),
        ys(-1.6, .8, B + .55, y), ys(-1.6, .2, B + .3, y),
        yc(1.2, B + 1.2, .35, y, 'ln'), line([[1.2, y, B + 1.2], [1.42, y, B + 1.42]], 'ln acc-ln'),
      ] }),
      box(2.6, -3.9, Z, 1.6, 2.6, 3.4, 'dev', { key: -7, lines: [
        ...[0, 1, 2, 3, 4, 5].map(k => line([[4.2 + E, -3.5, Z + 2.6 - k * .22], [4.2 + E, -1.7, Z + 2.6 - k * .22]], 'ln ln-f')),
        line([[4.2 + E, -3.6, Z + 3.0], [4.2 + E, -3.2, Z + 3.0]], 'ln acc-ln ln-b'),
      ] }),
      line([[-4.6, 2.2, Z + E], [4.6, 2.2, Z + E]], 'ln ln-dash'),
      box(-4.0, .2, Z, 1.4, 1.2, 1.9, '', { key: 1, lines: [0, 1, 2].map(k => ys(-3.8, -2.8, Z + .5 + k * .5, 1.4 + E, 'ln ln-f')) }),
      box(-2.4, .5, Z, 1.2, 1.0, 1.2, '', { key: 1.2 }),
      box(.4, 1.6, Z, 2.4, 1.1, .5, '', { key: 3 }), box(.95, 1.65, Z + .5, 1.2, 1.0, .4, '', { key: 3.1 }),
      box(1.3, 1.95, Z + .9, .5, .4, .14, 'acc', { key: 3.2 }),
      box(1.6, 3.1, Z, 2.2, 1.0, .45, 'acc', { key: 4 }), box(2.1, 3.15, Z + .45, 1.1, .9, .35, 'acc', { key: 4.1 }),
    ];
  },
};

/* what each project is made of: the three notes, anchored to the part that shows it */
export const NOTES = {
  mull: [[-2.6, -.2, Z + .36], [-2.4, -2.2, Z + .36], [-1.9, 2.1, Z + .46]],
  alfard: [[-2.3, -3.2, Z + 3.55], [1.4, 1.55, Z + 2.05], [3, -2.4, Z + 3.4]],
  article: [[.6, -2.1, Z + .54], [.3, -.8, Z + .54], [-1.9, 1.4, Z + .54]],
  forbaxy: [[-3.2, 2.9, Z + 1.7], [2.0, -3.55, Z + 2.75], [-1.8, -1.9, Z + 4.4]],
  haqdar: [[-2.4, -2.2, Z + .36], [-2, -.9, Z + .36], [2.3, .1 + .14, Z + .75]],
  rimila: [[-2.6, -3.25, Z + 4.1], [-.65, -3.25, Z + 4.1], [2.6, .5, Z + 1.3]],
  bite: [[2.9, -.2, Z + 1.6], [-2.5, -.8, Z + .36], [-1.75, 2.75, Z + .36]],
  stocky: [[1.55, -3.3, Z + 3.55], [-2.4, .6, Z + .12], [2.0, 1.6, Z + .12]],
  osse: [[-3.0, .4, Z + 2.95], [-1.0, 3.85, Z + .22], [-1.4, -3.6, Z + 3.3]],
  mahatta: [[-1.8, -2.2, Z + 3.8], [2.55, 3.5, Z + .46], [-3.05, 2.7, Z + .6]],
  viraj: [[-2.0, -3.7, Z + 3.2], [3.15, -2.73, Z + 2.6], [2.3, 2.5, Z + .9]],
  powerpolicy: [[-1.8, -2.2, Z + .16], [2.6, -2.2, Z + 4.05], [2.8, 2.2, Z + 1.05]],
  vortex: [[-3.1, -3.5, Z + 2.5], [1.55, 2.15, Z + 1.04], [3.4, -2.6, Z + 3.4]],
};

/* =========================================================
   The drawing desk: where every project starts.
   A plan wall behind, two screens (design, then code), the
   sketchbook, the model, the tools, and the bin of drafts.
   ========================================================= */
const DZ = 6.6, T = DZ + .7;   // desk top, then its surface
const ring = (cx, cy, r, z, a0 = 0, a1 = Math.PI * 2, n = 36) => line(Array.from({ length: n + 1 }, (_, i) => { const t = a0 + (a1 - a0) * i / n; return [cx + r * Math.cos(t), cy + r * Math.sin(t), z]; }));
const yArc = (cx, cz, r, y, a0, a1, cls = 'ln', n = 18) => line(Array.from({ length: n + 1 }, (_, i) => { const t = a0 + (a1 - a0) * i / n; return [cx + r * Math.cos(t), y, cz + r * Math.sin(t)]; }), cls);
export const DESK = {
  floor: () => [],
  items: () => {
    const W = -7.3 + E;   // the wall's face
    const cards = [[-5.4, T + 5.5], [-3.2, T + 5.5], [-1.0, T + 5.5], [1.2, T + 5.5], [-4.3, T + 3.6], [-2.1, T + 3.6], [.1, T + 3.6]];
    const pins = cards.map(([x, z]) => [x + .9, z + 1.25]);
    const M = -6.1 + E;   // the monitor's glass
    const code = [[0, 2.2], [.3, 1.6], [.3, 2.4], [.6, 1.2], [.6, 1.9], [.3, .9], [0, 1.4], [0, 2.6], [.3, 1.8]];
    const L = 1.0 + E;    // the laptop's glass
    return [
      /* ---- the desk: legs, a drawer pedestal, the top ---- */
      ...[[-10.4, -6.4], [-10.4, 5.6]].map(([x, y]) => box(x, y, 0, .8, .8, DZ, '', { key: x + y - 60 })),
      box(5.2, -5.8, 0, 4.6, 11.2, DZ, '', { key: -50, lines: [
        ...[0, 1, 2].map(k => xr(-5.3, .5 + k * 2.05, 4.9, 2.25 + k * 2.05, 9.8 + E, 'ln')),
        ...[0, 1, 2].map(k => line([[9.8 + E, -1.2, 1.55 + k * 2.05], [9.8 + E, .8, 1.55 + k * 2.05]], 'ln ln-b')),
        ...[0, 1, 2].map(k => yr(5.6, .5 + k * 2.05, 9.4, 2.25 + k * 2.05, 5.4 + E, 'ln')),
      ] }),
      box(-11, -7, DZ, 21.4, 13.4, .7, 'pl', { key: -30 }),
      /* ---- the plan wall: the mark, seven products strung together, the calendar ---- */
      box(-11, -7.6, T, 21.4, .3, 7.6, 'pl', { key: -40, lines: [
        yr(-10.4, T + 3.0, -6.6, T + 6.9, W, 'ln'),
        yc(-8.5, T + 4.9, 1.4, W, 'ln'), yArc(-8.85, T + 4.9, .95, W, Math.PI * .45, Math.PI * 1.55, 'ln acc-ln'),
        line([[-10.1, W, T + 4.9], [-6.9, W, T + 4.9]], 'ln ln-f'), line([[-8.5, W, T + 3.3], [-8.5, W, T + 6.5]], 'ln ln-f'),
        yc(-8.5, T + 6.7, .14, W, 'ln ln-a', 8),
        ...cards.flatMap(([x, z], i) => [
          yr(x, z, x + 1.8, z + 1.3, W, i === 2 ? 'ln acc-ln' : 'ln'),
          ys(x + .2, x + 1.3, z + .85, W, 'ln ln-b'), ys(x + .2, x + 1.6, z + .5, W), ys(x + .2, x + 1.1, z + .28, W),
          yc(pins[i][0], pins[i][1], .12, W, 'ln ln-a', 8),
        ]),
        line([...pins.slice(0, 4), ...pins.slice(4).reverse()].map(([x, z]) => [x, W, z]), 'ln acc-ln'),
        yr(4.4, T + 3.2, 9.8, T + 6.9, W, 'ln'), ys(4.4, 9.8, T + 6.3, W, 'ln'),
        ys(4.7, 6.4, T + 6.6, W, 'ln ln-b'),
        ...[1, 2, 3, 4, 5, 6].map(k => line([[4.4 + k * .77, W, T + 3.2], [4.4 + k * .77, W, T + 6.3]], 'ln ln-f')),
        ...[1, 2, 3].map(k => ys(4.4, 9.8, T + 3.2 + k * .775, W, 'ln ln-f')),
        yr(5.2, T + 4.0, 5.95, T + 4.75, W, 'ln ln-a'), yr(7.5, T + 4.8, 8.25, T + 5.5, W, 'ln acc-ln'),
        line([[2.4, W, T + 6.2], [3.9, W, T + 6.2], [3.9, W, T + 4.9], [2.4, W, T + 4.9], [2.4, W, T + 6.2]], 'ln acc-ln'),
        ys(2.6, 3.6, T + 5.7, W, 'ln ln-b'), ys(2.6, 3.4, T + 5.35, W),
      ] }),
      /* ---- the monitor: the site, in code on the left and drawn on the right ---- */
      box(-8.4, -5.8, T, 2.6, 1.5, .12, '', { key: -14 }),
      box(-7.4, -6.2, T + .12, .6, .4, 1.6, '', { key: -14.5 }),
      box(-10.4, -6.4, T + 1.6, 6.8, .3, 3.9, 'dev', { key: -15, lines: [
        ys(-10.4, -3.6, T + 5.05, M, 'ln'), ...[-10.1, -9.85, -9.6].map(x => yc(x, T + 5.27, .08, M, 'ln ln-a', 8)),
        line([[-7.1, M, T + 1.6], [-7.1, M, T + 5.05]], 'ln'),
        ...code.map(([ind, w], k) => [ys(-10.2, -9.95, T + 4.7 - k * .33, M), ys(-9.75 + ind, -9.75 + ind + w, T + 4.7 - k * .33, M, k === 3 || k === 7 ? 'ln acc-ln' : 'ln')]).flat(),
        yc(-5.35, T + 3.3, 1.2, M, 'ln'), yArc(-5.65, T + 3.3, .8, M, Math.PI * .45, Math.PI * 1.55, 'ln acc-ln'),
        ys(-6.8, -3.9, T + 1.9, M, 'ln ln-b'),
      ] }),
      box(-10, -4.6, T, 4.8, 1.6, .18, '', { key: -9, lines: [
        ...[0, 1, 2, 3].map(r => zs(-9.8, -5.4, -4.4 + r * .4, T + .18 + E, 'ln ln-f')),
        ...Array.from({ length: 13 }, (_, c) => line([[-9.8 + c * .367, -4.4, T + .18 + E], [-9.8 + c * .367, -3.2, T + .18 + E]], 'ln ln-f')),
      ] }),
      prism(rr(-4.6, -4.4, -3.9, -3.3, .3), T, .25, '', { key: -7.6, smooth: true, lines: [zs(-4.25, -4.25, -4.4, T + .25 + E)] }),
      /* ---- the pencil cup, the lamp ---- */
      cyl(-1.9, -6.0, .55, T, 1.3, '', { key: -6.5, lines: [arc(-1.9, -6.0, .55, T + .9)] }),
      box(-2.15, -6.15, T + 1.3, .14, .14, 1.4, 'acc', { key: -6.3 }), box(-1.75, -6.05, T + 1.3, .14, .14, 1.0, '', { key: -6.2 }), box(-1.95, -5.8, T + 1.3, .14, .14, 1.7, '', { key: -6.1 }),
      cyl(6.4, -5.6, .85, T, .22, '', { key: -2.5 }),
      line([[6.4, -5.6, T + .22], [5.9, -5.1, T + 4.2], [3.9, -3.9, T + 4.9]], 'ln ln-b'),
      cyl(3.7, -3.7, .55, T + 4.1, .7, 'acc', { key: 8 }),
      line([[3.3, -3.3, T + 4.1], [.7, -1.2, T + .25]], 'ln acc-ln ln-dash'), line([[4.1, -3.4, T + 4.1], [3.0, -.4, T + .25]], 'ln acc-ln ln-dash'),
      /* ---- the sketchbook, open on the plan and the building ---- */
      box(-2.9, -3.6, T, 3.1, 4.4, .22, '', { key: -2, lines: [
        ring(-1.3, -1.6, 1.15, T + .22 + E), ring(-1.55, -1.6, .72, T + .22 + E, Math.PI * .55, Math.PI * 1.45, 14),
        line([[-2.7, -1.6, T + .22 + E], [.1, -1.6, T + .22 + E]], 'ln ln-f'), line([[-1.3, -3.1, T + .22 + E], [-1.3, -.1, T + .22 + E]], 'ln ln-f'),
        line([[-2.45, -3.3, T + .22 + E], [-.15, -3.3, T + .22 + E]], 'ln acc-ln'), zs(-2.6, -.4, .2, T + .22 + E), zs(-2.6, -1.2, .5, T + .22 + E),
      ] }),
      box(.25, -3.6, T, 3.1, 4.4, .22, '', { key: -1.9, lines: [
        ring(1.8, -2.4, .9, T + .22 + E, 0, Math.PI * 2, 24),
        ...[0, 1, 2, 3].map(k => zs(.9, 2.7, -1.7 + k * .35, T + .22 + E, 'ln')), line([[.9, -2.4, T + .22 + E], [.9, -.65, T + .22 + E]], 'ln'), line([[2.7, -2.4, T + .22 + E], [2.7, -.65, T + .22 + E]], 'ln'),
        ...[0, 1, 2].map(k => zs(.5, 3.0 - k * .5, -.1 + k * .3, T + .22 + E)),
      ] }),
      box(-2.4, 1.2, T, 5.2, .3, .3, 'acc', { key: 3 }),
      line([[2.8, 1.35, T + .15], [3.4, 1.35, T + .15]], 'ln ln-b'),
      /* ---- the set square, ruled at 30° ---- */
      prism([[.6, 2.1], [4.6, 2.1], [.6, 4.4]], T, .12, 'acc', { key: 4, lines: [line([[1.2, 2.5, T + .12 + E], [3.0, 2.5, T + .12 + E], [1.2, 3.55, T + .12 + E], [1.2, 2.5, T + .12 + E]], 'ln')] }),
      /* ---- the laptop: the same page, designed first ---- */
      box(-10, 1.0, T, 5.2, 3.6, .22, '', { key: 1, lines: [
        ...[0, 1, 2].map(r => zs(-9.7, -5.1, 1.5 + r * .4, T + .22 + E, 'ln ln-f')),
        zr(-8.2, 3.0, -6.6, 4.1, T + .22 + E, 'ln ln-f'),
      ] }),
      box(-10, .8, T + .22, 5.2, .2, 3.5, 'dev', { key: .6, lines: [
        ys(-10, -4.8, T + 3.35, L, 'ln'), line([[-9.4, L, T + .22], [-9.4, L, T + 3.35]], 'ln'), line([[-5.6, L, T + .22], [-5.6, L, T + 3.35]], 'ln'),
        ...[0, 1, 2, 3].map(k => yr(-9.85, T + 2.75 - k * .5, -9.55, T + 3.05 - k * .5, L, 'ln ln-f')),
        yr(-9.1, T + .6, -7.6, T + 3.0, L, 'ln'), ys(-8.9, -7.9, T + 2.7, L, 'ln ln-b'), yc(-8.35, T + 1.85, .45, L, 'ln'), ys(-8.9, -7.8, T + .9, L, 'ln acc-ln ln-b'),
        yr(-7.3, T + .6, -5.9, T + 3.0, L, 'ln acc-ln'), ys(-7.1, -6.2, T + 2.7, L, 'ln ln-b'), ys(-7.1, -6.4, T + 2.3, L), ys(-7.1, -6.0, T + 2.0, L), ys(-7.1, -6.5, T + 1.7, L),
        ...[[-7.3, T + .6], [-5.9, T + .6], [-7.3, T + 3.0], [-5.9, T + 3.0]].map(([x, z]) => yr(x - .08, z - .08, x + .08, z + .08, L, 'ln ln-a')),
        ...[0, 1, 2, 3, 4].map(k => ys(-5.4, -5.4 + [.6, .4, .55, .3, .5][k], T + 2.9 - k * .4, L, k === 2 ? 'ln acc-ln' : 'ln ln-f')),
      ] }),
      /* ---- the model of the building, 1 : 500 ---- */
      box(5.6, -1.9, T, 3.4, 3.4, .25, 'pl', { key: 5 }),
      cyl(7.3, -.2, 1.3, T + .25, 3.0, '', { key: 5.5, lines: [1, 2, 3, 4].map(k => arc(7.3, -.2, 1.3, T + .25 + k * .6)) }),
      cyl(7.3, -.2, 1.3, T + 3.25, .12, 'acc', { key: 5.6, lines: [ring(7.05, -.2, .8, T + 3.37 + E, Math.PI * .45, Math.PI * 1.55, 12)] }),
      /* ---- the phone, the mug, the books and the plant ---- */
      prism(rr(5.4, 2.6, 7.0, 5.6, .3), T, .2, 'dev', { key: 6, smooth: true, lines: [
        zs(5.75, 6.5, 3.0, T + .2 + E, 'ln ln-b'), ...[3.5, 3.95, 4.4].map(y => zs(5.75, 6.65, y, T + .2 + E)), zr(5.75, 4.8, 6.65, 5.2, T + .2 + E, 'ln acc-ln'),
      ] }),
      cyl(8.7, 4.3, .65, T, 1.15, '', { key: 9, lines: [arc(8.7, 4.3, .65, T + .95)] }),
      line([[9.25, 4.75, T + .95], [9.75, 5.2, T + .8], [9.75, 5.2, T + .35], [9.25, 4.75, T + .2]], 'ln ln-b'),
      ...[0, 1].map(k => line(Array.from({ length: 7 }, (_, i) => [8.5 + k * .4 + .18 * Math.sin(i * 1.3 + k), 4.3, T + 1.4 + i * .28]), 'ln acc-ln ln-f')),
      box(8.0, -6.6, T, 2.0, 2.6, .45, '', { key: -1.2 }), box(8.15, -6.5, T + .45, 1.8, 2.4, .4, 'acc', { key: -1.1 }), box(7.95, -6.55, T + .85, 1.9, 2.5, .38, '', { key: -1.0 }),
      cyl(9.0, -5.3, .5, T + 1.23, .75, '', { key: -.8 }),
      ...[[-.6, .5, 1.6], [.5, .2, 1.9], [.1, -.6, 1.5], [-.4, -.3, 2.1]].map(([dx, dy, h]) => line([[9.0, -5.3, T + 1.98], [9.0 + dx * .5, -5.3 + dy * .5, T + 1.98 + h * .6], [9.0 + dx, -5.3 + dy, T + 1.98 + h]], 'ln acc-ln')),
      /* ---- on the floor: the bin of drafts that didn't make it ---- */
      cyl(12.6, 2.2, 1.1, 0, 2.3, '', { key: 30, n: 20 }),
      ...[[12.3, 1.9], [12.9, 2.5], [12.7, 1.6]].map(([x, y], i) => cyl(x, y, .38, 2.3 - .1 * i, .4, i === 0 ? 'acc' : '', { key: 31 + i, n: 9 })),
      cyl(10.8, 4.4, .38, 0, .4, '', { key: 32, n: 9 }),
    ];
  },
  notes: [
    [[-3.3, -7.3, T + 6.2], 'The plan wall', 'Seven products, pinned up and strung together'],
    [[-8.4, -7.3, T + 4.9], 'The first sketch', 'The rotunda plan that became the Oblune mark'],
    [[6.9, -7.3, T + 5.2], 'The calendar', 'Launches, client deadlines, one day at a time'],
    [[-9.0, -6.1, T + 3.7], 'The monitor', 'This site in code: every line of it is mine'],
    [[-6.6, .8, T + 2.0], 'The laptop', 'The same page, designed first'],
    [[3.7, -3.7, T + 4.4], 'The lamp', 'Drawing first; the code waits until the lines are right'],
    [[1.6, -1.8, T + .22], 'The sketchbook', 'Page one of every project is a drawing'],
    [[7.3, -.2, T + 3.37], 'The model, 1 : 500', 'The crescent light-well twists 7° a floor'],
    [[2.2, 2.9, T + .12], 'The set square', 'Every drawing on this site is ruled at 30°'],
    [[6.2, 4.0, T + .2], 'The test phone', 'Mull, mid-split'],
    [[12.6, 2.2, 2.3], 'The bin', 'Drafts that didn’t make it. Most of them'],
  ],
};

/* street furniture for the site plan */
export const PROPS = {
  tree: (s = 1) => [cyl(0, 0, .14 * s, 0, 1.1 * s, '', { n: 8 }), cyl(0, 0, .75 * s, 1.1 * s, 1.5 * s, 'tr', { n: 10 }), cyl(0, 0, .45 * s, 2.6 * s, .5 * s, 'tr', { n: 10 })],
  car: (acc) => [box(-1.1, -.5, .12, 2.2, 1, .45, acc ? 'acc' : ''), box(-.55, -.45, .57, 1.1, .9, .38, acc ? 'acc' : '')],
  lamp: () => [box(-.06, -.06, 0, .12, .12, 2.6), box(-.06, -.06, 2.6, .7, .12, .1, 'acc')],
};
