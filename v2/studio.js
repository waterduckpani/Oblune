import * as snd from './sound.js';
/* =========================================================
   THE STUDIO: Section A–A.
   A cut through a four-storey building, one floor per era:
   age thirteen at the bottom, AI experience design on top.
   Grid first, then ground, then each floor (walls, slab,
   the things on it), then the roof and its crescent
   skylight, then the services: AI threaded down through
   every floor that was already there.
   ========================================================= */

const NS = 'http://www.w3.org/2000/svg';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const range = (p, a, b) => clamp((p - a) / (b - a));
const easeIO = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = t => 1 - Math.pow(1 - t, 3);

const VW = 1240, VH = 900;
const GY = 720;                         // ground
const FY = [720, 570, 420, 270];        // finished floor levels
const RY = 120;                         // roof
const XL = 160, XR = 1040;              // inside faces of the walls
const WT = 22, SL = 16;                 // wall and slab thickness
const VOID = [566, 642];                // the light-well
const COLS = [452, 752];
const RISER = 702;
const STAIR = [812, 1000];

const pts = a => a.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');
const rect = (x, y, w, h) => `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
const circ = (cx, cy, r) => `M${cx + r} ${cy}A${r} ${r} 0 1 1 ${cx - r} ${cy}A${r} ${r} 0 1 1 ${cx + r} ${cy}`;

/* people, at 1 : 50 (a storey is 150 units, so a person is ~85) */
function standing(x, fy, s = 1, flip = 1) {
  const h = v => fy - v * s, w = v => x + v * s * flip;
  return [circ(x, h(79), 7 * s),
    pts([[w(-9), h(68)], [w(9), h(68)], [w(11), h(36)], [w(6), h(36)], [w(5.5), fy], [w(1), fy], [w(0), h(34)], [w(-1), fy], [w(-5.5), fy], [w(-6), h(36)], [w(-11), h(36)]]) + 'Z'];
}
function seated(x, fy, s = 1, flip = 1, seatH = 44) {
  const w = v => x + v * s * flip;
  const hip = fy - seatH * s;
  return [circ(w(2), hip - 52 * s, 7 * s),
    pts([[w(-6), hip - 42 * s], [w(9), hip - 42 * s], [w(10), hip - 2 * s], [w(24), hip - 2 * s], [w(26), fy], [w(21), fy], [w(19), hip + 5 * s], [w(-6), hip + 5 * s]]) + 'Z'];
}
const chair = (x, fy, flip = 1, sh = 44) => pts([[x - 10 * flip, fy], [x - 10 * flip, fy - sh], [x + 14 * flip, fy - sh], [x + 14 * flip, fy]]) + pts([[x - 12 * flip, fy - sh], [x - 14 * flip, fy - sh - 40]]);
const table = (x0, x1, fy, h = 74) => pts([[x0, fy - h], [x1, fy - h]]) + pts([[x0 + 6, fy - h], [x0 + 6, fy]]) + pts([[x1 - 6, fy - h], [x1 - 6, fy]]);
const lines = (x, y, ws, gap = 6) => ws.map((w, i) => pts([[x, y + i * gap], [x + w, y + i * gap]])).join('');

export function buildStudio({ ScrollTrigger, reduced, small }) {
  const host = document.querySelector('.sx-draw');
  if (!host) return;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
  svg.setAttribute('class', 'sx-svg');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Section A–A through the studio: four floors, from first interfaces at age thirteen at the bottom to AI experience design at the top, joined by one stair and lit by a crescent skylight');
  host.append(svg);
  const mk = (tag, attrs = {}, parent = svg) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent.append(e); return e; };
  const P = (d, cls, parent) => mk('path', { d, class: cls, pathLength: 1 }, parent);
  const T = (s, x, y, cls, parent, anchor, rot) => { const t = mk('text', { x, y, class: cls, ...(anchor ? { 'text-anchor': anchor } : {}), ...(rot ? { transform: `rotate(${rot} ${x} ${y})` } : {}) }, parent); t.textContent = s; return t; };

  const defs = mk('defs');
  defs.innerHTML = `
    <pattern id="sxEarth" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M-2 16L16 -2M-9 9L9 -9M5 23L23 5" class="pt"/></pattern>
    <pattern id="sxConc" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="4" cy="6" r="1.1" class="pf"/><circle cx="15" cy="3" r=".8" class="pf"/><circle cx="11" cy="15" r="1.3" class="pf"/><path d="M18 17l2 2M3 18l2-1" class="pt"/></pattern>
    <linearGradient id="sxLight" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="lt0"/><stop offset="1" class="lt1"/></linearGradient>`;

  const G = {};
  ['grid', 'ground', 'light', 'l0', 'l1', 'l2', 'l3', 'roof', 'svc', 'ann'].forEach(k => { G[k] = mk('g', { class: `sx-${k}` }); });

  /* ---------- grid: bubbles and dash-dot lines ---------- */
  const grid = [];
  [[XL - WT / 2, 'A'], [COLS[0], 'B'], [COLS[1], 'C'], [XR + WT / 2, 'D']].forEach(([x, l]) => {
    grid.push(P(pts([[x, 58], [x, 812]]), 'g-ln', G.grid));
    grid.push(P(circ(x, 40, 15), 'g-bub', G.grid));
    grid.push(T(l, x, 45, 'g-t', G.grid, 'middle'));
  });

  /* ---------- ground: earth, footings, the ground line ---------- */
  const ground = [];
  ground.push(mk('rect', { x: 40, y: GY + SL, width: VW - 160, height: 70, fill: 'url(#sxEarth)', class: 'earth' }, G.ground));
  ground.push(P(pts([[40, GY + SL], [VW - 120, GY + SL]]), 'gl', G.ground));
  [[XL - WT / 2, 70], [COLS[0], 44], [COLS[1], 44], [XR + WT / 2, 70]].forEach(([x, w]) => ground.push(P(rect(x - w / 2, GY + SL, w, 44), 'hid', G.ground)));
  ground.push(T('▽ Ground', 52, GY + SL - 8, 'lb', G.ground));

  /* ---------- floors ---------- */
  const levels = [0, 1, 2, 3].map(i => {
    const g = G[`l${i}`], fy = FY[i], top = i < 3 ? FY[i + 1] + SL : RY + SL;
    const cut = [], line = [], acc = [];
    // walls, cut: solid with a window opening and glazing
    const winT = fy - 112, winB = fy - 38;
    [[XL - WT, 'l'], [XR, 'r']].forEach(([x]) => {
      cut.push(P(rect(x, top, WT, fy - top), 'cut', g));
      const win = mk('rect', { x: x - .5, y: winT, width: WT + 1, height: winB - winT, class: 'win' }, g); line.push(win);
      line.push(P(pts([[x + 7, winT], [x + 7, winB]]) + pts([[x + 15, winT], [x + 15, winB]]) + pts([[x, winT], [x + WT, winT]]) + pts([[x, winB], [x + WT, winB]]), 'thin', g));
    });
    // slab (the floor), cut, with the light-well left open above the ground floor
    if (i === 0) cut.push(P(rect(XL - WT, fy, XR - XL + 2 * WT, SL), 'cut', g));
    else {
      cut.push(P(rect(XL - WT, fy, VOID[0] - XL + WT, SL), 'cut', g));
      cut.push(P(rect(VOID[1], fy, STAIR[0] - VOID[1], SL), 'cut', g));   // open over the flight below
      cut.push(P(rect(STAIR[1], fy, XR + WT - STAIR[1], SL), 'cut', g));
      line.push(P(pts([[VOID[0], fy + SL], [VOID[0], top]]) + pts([[VOID[1], fy + SL], [VOID[1], top]]), 'void', g));
    }
    // columns beyond the cut, seen in elevation
    COLS.forEach(x => line.push(P(rect(x - 6, top, 12, fy - top), 'el', g)));
    // the stair: one flight per storey, alternating
    if (i < 3) {
      const n = 10, x0 = i % 2 ? STAIR[1] : STAIR[0], x1 = i % 2 ? STAIR[0] : STAIR[1], rise = (fy - (top - SL)) / n, run = (x1 - x0) / n;
      const st = [[x0, fy]];
      for (let k = 0; k < n; k++) { st.push([x0 + run * k, fy - rise * (k + 1)]); st.push([x0 + run * (k + 1), fy - rise * (k + 1)]); }
      line.push(P(pts(st), 'stair', g));
      line.push(P(pts([[x0, fy - 34], [x1, fy - (fy - (top - SL)) - 34]]), 'thin', g));
      line.push(P(pts([[x0 + run * 1.5, fy - rise * 1.5], [x1 - run * .5, fy - (fy - (top - SL)) + rise * .5]]), 'thin', g));
    }
    return { g, fy, top, cut, line, acc, things: [] };
  });

  /* what each floor holds */
  const add = (i, d, cls = 'th') => levels[i].things.push(P(d, cls, levels[i].g));
  // L00, age thirteen: a small desk, a deep old monitor, a first sketch pinned up
  { const f = FY[0];
    add(0, table(214, 360, f, 66));
    add(0, rect(238, f - 66 - 54, 68, 52) + rect(246, f - 66 - 48, 52, 38) + pts([[262, f - 66 - 2], [282, f - 66 - 2]]) + rect(306, f - 66 - 44, 26, 40));
    add(0, lines(252, f - 108, [30, 20, 26], 7), 'th-acc');
    add(0, chair(392, f, -1));
    seated(392, f, .82, -1).forEach(d => add(0, d, 'fig'));
    add(0, rect(178, f - 128, 30, 40) + lines(183, f - 120, [18, 12, 16], 8));
    add(0, pts([[480, f], [480, f - 40]]) + rect(470, f - 52, 20, 12));   // a lamp
  }
  // L01, UI/UX: a pin-up wall of wireframes, a drafting board, a pendant light
  { const f = FY[1];
    add(1, rect(184, f - 126, 232, 64));
    [0, 1, 2, 3, 4, 5].forEach(k => add(1, rect(194 + k * 37, f - 118, 30, 22) + lines(198 + k * 37, f - 109, [18, 12], 6) + (k % 2 ? '' : rect(194 + k * 37, f - 90, 30, 18))));
    add(1, pts([[260, f - 128], [310, f - 128], [350, f - 72]]), 'th-acc');
    add(1, pts([[460, f - 78], [548, f - 104]]) + pts([[470, f], [530, f - 82]]) + pts([[530, f], [470, f - 82]]));
    standing(478, f, 1, -1).forEach(d => add(1, d, 'fig'));
    add(1, pts([[300, FY[2] + SL], [300, FY[2] + SL + 34]]) + pts([[288, FY[2] + SL + 46], [312, FY[2] + SL + 46], [306, FY[2] + SL + 34], [294, FY[2] + SL + 34]]) + 'Z');
    standing(682, f, .95).forEach(d => add(1, d, 'fig'));
  }
  // L02, built: a bench with two screens of code, a rack, a box being shipped
  { const f = FY[2];
    add(2, table(190, 420, f, 74));
    [[214, 'a'], [300, 'b']].forEach(([x]) => add(2, rect(x, f - 74 - 62, 76, 48) + pts([[x + 38, f - 74 - 14], [x + 38, f - 74]]) + pts([[x + 26, f - 74], [x + 50, f - 74]])));
    add(2, lines(222, f - 128, [40, 28, 52, 20, 34], 7) + lines(308, f - 128, [24, 50, 36, 44, 18], 7));
    add(2, pts([[224, f - 114], [254, f - 114]]) + pts([[316, f - 100], [350, f - 100]]), 'th-acc');
    add(2, chair(250, f));
    seated(250, f, 1).forEach(d => add(2, d, 'fig'));
    add(2, rect(478, f - 124, 54, 124) + Array.from({ length: 9 }, (_, k) => pts([[484, f - 112 + k * 12], [526, f - 112 + k * 12]])).join(''));
    add(2, Array.from({ length: 9 }, (_, k) => circ(518, f - 106 + k * 12, 1.6)).join(''), 'th-acc');
    add(2, rect(648, f - 34, 40, 34) + pts([[648, f - 22], [688, f - 22]]));
  }
  // L03, now: a wall screen where people meet the AI, a table, a plant
  { const f = FY[3];
    add(3, rect(184, f - 130, 186, 92));
    add(3, rect(196, f - 120, 96, 18) + rect(262, f - 96, 96, 18) + rect(196, f - 72, 70, 18));
    add(3, lines(204, f - 112, [60], 0) + lines(204, f - 64, [44], 0), 'th');
    add(3, lines(270, f - 88, [70], 0), 'th-acc');
    add(3, table(400, 540, f, 72));
    add(3, rect(428, f - 72 - 6, 56, 6) + pts([[440, f - 78], [430, f - 108], [478, f - 108], [484, f - 78]]));
    add(3, chair(512, f, -1));
    seated(512, f, 1, -1).forEach(d => add(3, d, 'fig'));
    standing(336, f, .95).forEach(d => add(3, d, 'fig'));
    add(3, rect(777, f - 30, 26, 30) + circ(790, f - 52, 20) + pts([[790, f - 30], [790, f - 46]]));
  }

  /* ---------- roof: slab, parapets and the crescent skylight ---------- */
  const roofCut = [], roofLine = [];
  roofCut.push(P(rect(XL - WT, RY, VOID[0] - XL + WT, SL), 'cut', G.roof));
  roofCut.push(P(rect(VOID[1], RY, XR + WT - VOID[1], SL), 'cut', G.roof));
  roofCut.push(P(rect(XL - WT, RY - 26, WT, 26), 'cut', G.roof));
  roofCut.push(P(rect(XR, RY - 26, WT, 26), 'cut', G.roof));
  // the skylight in section: two arcs, a lens of glass over the void (the crescent, cut across)
  roofLine.push(P(`M${VOID[0] - 6} ${RY}Q${(VOID[0] + VOID[1]) / 2} ${RY - 66} ${VOID[1] + 6} ${RY}`, 'sky', G.roof));
  roofLine.push(P(`M${VOID[0] + 8} ${RY}Q${(VOID[0] + VOID[1]) / 2 - 12} ${RY - 40} ${VOID[1] - 2} ${RY - 14}`, 'sky-i', G.roof));
  roofLine.push(P(pts([[VOID[0], RY + SL], [VOID[0], FY[3] + SL]]) + pts([[VOID[1], RY + SL], [VOID[1], FY[3] + SL]]), 'void', G.roof));

  /* ---------- light through the well ---------- */
  const sun = (VOID[0] + VOID[1]) / 2;
  const cone = mk('path', { d: `M${VOID[0] + 4} ${RY + 4}L${VOID[1] - 4} ${RY + 4}L${VOID[1] + 26} ${GY}L${VOID[0] - 26} ${GY}Z`, class: 'cone' }, G.light);
  const rays = [-24, -10, 4, 18, 30].map((dx, k) => P(pts([[sun + dx * .4, RY - 8], [sun + dx * 1.1, GY - 4]]), 'ray', G.light));
  void rays;

  /* ---------- services: AI, threaded down through what was already there ---------- */
  const svc = [], outlets = [];
  svc.push(P(pts([[RISER, RY + SL], [RISER, GY]]), 'svc svc-r', G.svc));
  FY.forEach((f, i) => {
    const y = (i < 3 ? FY[i + 1] : RY) + SL + 12;
    svc.push(P(pts([[RISER, y], [210, y]]), `svc ${i < 3 ? 'svc-old' : ''}`, G.svc));
    svc.push(P(rect(RISER - 8, (i < 3 ? FY[i + 1] : RY) - 2, 16, SL + 4), 'sleeve', G.svc));
    [250, 360, 470].forEach(x => {
      svc.push(P(pts([[x, y], [x, y + 12]]), 'svc', G.svc));
      outlets.push(mk('circle', { cx: x, cy: y + 16, r: 4, class: 'outlet' }, G.svc));
    });
  });

  /* ---------- annotation: datums, dimensions, notes, title ---------- */
  const ann = [];
  const LV = [['Ground', '±0.000', ''], ['Floor 1', '+3.000', ''], ['Floor 2', '+6.000', ''], ['Floor 3', '+9.000', '']];
  const datum = [...FY, RY].map((f, i) => {
    const g = mk('g', { class: 'dt' }, G.ann);
    P(pts([[XR + WT + 8, f], [XR + WT + 64, f]]), 'dm', g);
    P(`M${XR + WT + 40} ${f}l-6 -9h12z`, 'dt-tri', g);
    const lv = LV[i] || ['Roof', '', ''];
    T(lv[1] ? `${lv[0]}  ${lv[1]}` : lv[0], XR + WT + 70, f + 4, 'lb lb-ink', g);
    if (lv[2]) T(lv[2], XR + WT + 70, f + 20, i === 3 ? 'lb lb-acc' : 'lb lb-ch', g);
    return g;
  });
  // the storey heights, chained on the left
  const dim = mk('g', { class: 'dm-g' }, G.ann);
  P(pts([[96, GY], [96, RY]]), 'dm', dim);
  [...FY, RY].forEach(f => { P(pts([[88, f], [XL - WT - 6, f]]), 'dm dm-ext', dim); P(pts([[90, f + 6], [102, f - 6]]), 'dm', dim); });
  FY.forEach((f, i) => T('3 000', 86, (f + (i < 3 ? FY[i + 1] : RY)) / 2, 'lb', dim, 'middle', -90));
  // numbered notes on the drawing
  const NOTE = [
    [222, FY[0] - 120, 'The first desk'], [196, FY[1] - 40, 'Pin-up wall'], [548, FY[1] - 122, 'Drafting board'],
    [200, FY[2] - 90, 'Bench: design + code'], [548, FY[2] - 110, 'The back end'], [384, FY[3] - 118, 'Where people meet the AI'],
    [RISER + 18, FY[2] - 70, 'AI, threaded through'], [930, FY[1] - 36, 'One stair, every floor'], [sun + 52, RY - 34, 'Crescent skylight'],
  ];
  // keynotes: a number on the drawing, the words in a key underneath
  const notes = NOTE.map(([x, y, s], k) => {
    const g = mk('g', { class: 'nt' }, G.ann);
    mk('circle', { cx: x, cy: y, r: 11, class: 'nt-c' }, g);
    T(String(k + 1), x, y + 5, 'nt-n', g, 'middle');
    T(s, x + 18, y + 5, 'nt-l', g);
    return g;
  });
  const title = mk('g', { class: 'sx-title' }, G.ann);
  P(circ(64, 838, 20) + pts([[44, 838], [84, 838]]), 'dm', title);
  T('A', 64, 832, 'nt-n', title, 'middle'); T('09', 64, 853, 'lb', title, 'middle');
  T('Section A–A · Through the studio', 96, 834, 'lb lb-ink', title);
  T('Scale 1 : 50 · Built from the ground up', 96, 851, 'lb', title);
  void ann;

  /* ---------- the side panel ---------- */
  // the panel: what I offer, revealed as the drawing goes up (no floor-by-floor mapping)
  const offer = [...document.querySelectorAll('.sx-offer li')];
  const tools = [...document.querySelectorAll('.sx-tools li')];
  const head = [...document.querySelectorAll('.sx-h, .sx-lead, .sx-tk')];

  /* ---------- paint, from scroll progress ---------- */
  const draw = (el, t) => { el.style.strokeDasharray = '1 1'; el.style.strokeDashoffset = (1 - easeIO(clamp(t))).toFixed(4); };
  const op = (el, t) => { el.style.opacity = clamp(t).toFixed(3); };
  function paint(u) {
    grid.forEach((e, j) => (e.tagName === 'text' ? op(e, range(u, .03 + j * .004, .07 + j * .004)) : draw(e, range(u, j * .006, .06 + j * .006))));
    const gu = range(u, .05, .13);
    ground.forEach((e, j) => (e.tagName === 'rect' || e.tagName === 'text' ? op(e, range(gu, .3, 1)) : draw(e, range(gu, j * .1, .5 + j * .1))));
    levels.forEach((L, i) => {
      const a = .12 + i * .115, lu = range(u, a, a + .15);
      L.cut.forEach(e => { draw(e, range(lu, 0, .45)); e.style.fillOpacity = range(lu, .3, .6).toFixed(3); });
      L.line.forEach((e, j) => (e.tagName === 'rect' ? op(e, range(lu, .3, .5)) : draw(e, range(lu, .2 + j * .03, .6 + j * .03))));
      const n = L.things.length;
      L.things.forEach((e, j) => { const b = .45 + j / n * .35; draw(e, range(lu, b, b + .25)); if (e.classList.contains('fig')) e.style.fillOpacity = range(lu, b + .15, b + .3).toFixed(3); });
      op(datum[i], range(lu, .2, .5));
    });
    const ru = range(u, .58, .68);
    roofCut.forEach(e => { draw(e, range(ru, 0, .5)); e.style.fillOpacity = range(ru, .3, .7).toFixed(3); });
    roofLine.forEach((e, j) => draw(e, range(ru, .3 + j * .12, .8 + j * .1)));
    roofLine[0].style.fillOpacity = range(ru, .7, 1).toFixed(3);
    op(datum[4], range(ru, .4, .8));
    const lu = range(u, .64, .76);
    cone.style.opacity = (.9 * easeIO(lu)).toFixed(3);
    G.light.querySelectorAll('.ray').forEach((e, j) => draw(e, range(lu, j * .08, .6 + j * .08)));
    const su = range(u, .68, .84);
    svc.forEach((e, j) => draw(e, range(su, j / svc.length * .6, j / svc.length * .6 + .4)));
    outlets.forEach((e, j) => { const k = range(su, .4 + j / outlets.length * .5, .5 + j / outlets.length * .5); e.style.transform = `scale(${easeOut(k).toFixed(3)})`; });
    svg.classList.toggle('is-live', su >= 1);
    dim.style.opacity = range(u, .78, .84).toFixed(3);
    notes.forEach((g, j) => { const k = range(u, .8 + j * .012, .84 + j * .012); g.style.opacity = k.toFixed(3); g.style.transform = `translateY(${((1 - easeOut(k)) * 6).toFixed(2)}px)`; });
    title.style.opacity = range(u, .9, .97).toFixed(3);
    head.forEach((e, j) => { e.style.opacity = range(u, j < 2 ? .0 + j * .03 : .62, j < 2 ? .06 + j * .03 : .7).toFixed(3); });
    offer.forEach((e, j) => { const k = range(u, .08 + j * .08, .16 + j * .08); e.style.opacity = k.toFixed(3); e.style.setProperty('--k', easeOut(k).toFixed(4)); });
    tools.forEach((e, j) => { e.style.opacity = range(u, .64 + j * .015, .7 + j * .015).toFixed(3); });
  }

  if (reduced) { paint(1); return; }
  paint(0);
  const sec = document.querySelector('.sx');
  if (!small) ScrollTrigger.create({ trigger: sec, start: 'top top', end: 'bottom bottom', onUpdate: s => { paint(s.progress); if (s.progress < 1) snd.follow(paint, 'pencil', s.progress, { gain: .3, ref: .35 }); }, onRefresh: s => paint(s.progress) });
  else ScrollTrigger.create({ trigger: host, start: 'top 90%', end: 'bottom 40%', onUpdate: s => { paint(s.progress); if (s.progress < 1) snd.follow(paint, 'pencil', s.progress, { gain: .3, ref: .35 }); }, onRefresh: s => paint(s.progress) });
}
