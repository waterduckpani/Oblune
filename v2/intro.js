/* =========================================================
   INTRO: a drawn tablet. Its screen is the hero of this very
   page at a smaller scale: the pen sketches the wireframe
   (column grid, the page, header, headline, the mark, the
   work grid, dimensions), writes the headline and the copy,
   then the screen comes flat and grows until it IS the page.
   Nothing swaps: the last frame of the tablet is the first
   frame of the site.
   ========================================================= */

import * as snd from './sound.js';
const NS = 'http://www.w3.org/2000/svg';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const range = (p, a, b) => clamp((p - a) / (b - a));
const f2 = n => (+n).toFixed(2);
const easeIO = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const TOOLS = ['Line', 'Rectangle', 'Circle', 'Ink', 'Dimension', 'Type'];
const ICONS = [
  'M-6 5L6 -5',
  'M-6 -4.5H6V4.5H-6Z',
  'M6 0A6 6 0 1 1 -6 0A6 6 0 1 1 6 0',
  'M-5 6L-3 1L4 -6L6 -4L-1 3ZM-5 6L-1 3',
  'M-6 -4V4M6 -4V4M-6 0H6M-4 -2L-6 0L-4 2M4 -2L6 0L4 2',
  'M-5 -5H5M0 -5V6',
];

/* segments [x0,y0,x1,y1] → polylines, joined where one ends and the next begins */
function polys(segs) {
  const out = [];
  let cur = null;
  for (const [a, b, c, d] of segs) {
    if (cur && Math.hypot(cur.at(-1)[0] - a, cur.at(-1)[1] - b) < .05) cur.push([c, d]);
    else { cur = [[a, b], [c, d]]; out.push(cur); }
  }
  return out;
}
const dOf = pts => pts.map((p, i) => `${i ? 'L' : 'M'}${f2(p[0])} ${f2(p[1])}`).join('');

export function runIntro({ gsap, flat, onEnter }) {
  const el = document.querySelector('.intro');
  if (!el) return Promise.resolve();
  const root = document.documentElement;
  const VW = innerWidth, VH = innerHeight;     // the sheet is the viewport, at a smaller scale
  const F = flat();                             // the hero's wireframe, in viewport px
  const dpr = Math.min(devicePixelRatio || 1, 2);

  el.innerHTML = `
    <div class="in-grid" aria-hidden="true"></div>
    <div class="in-stage" aria-hidden="true">
      <div class="tab">
        <i class="tab-shadow"></i><i class="tab-side"></i><i class="tab-fill"></i>
        <div class="tab-screen">
          <div class="scr-vp"><svg class="tab-svg" viewBox="0 0 ${VW} ${VH}"></svg></div>
          <svg class="tab-ui"></svg>
          <i class="scr-off"></i>
        </div>
        <svg class="tab-line"><path class="tl-body" pathLength="1"/><path class="tl-scr" pathLength="1"/><path class="tl-cam" pathLength="1"/><path class="tl-btn" pathLength="1"/>
          <g class="tl-dims"><path class="tl-dim" pathLength="1"/><text class="tl-t tl-tw"></text><text class="tl-t tl-th"></text><text class="tl-t tl-fig">Fig. 00 · The tablet, where this page is drawn</text></g></svg>
      </div>
    </div>
    <i class="pen-shadow" aria-hidden="true"></i>
    <svg class="pen" viewBox="0 -9 360 18" aria-hidden="true">
      <path class="pen-tip" d="M0 0L20 -3.1L20 3.1Z"/>
      <path class="pen-collar" d="M20 -3.6L34 -5.6L34 5.6L20 3.6Z"/>
      <rect class="pen-grip" x="34" y="-6.6" width="92" height="13.2" rx="2.4"/>
      <path class="pen-ridge" d="${Array.from({ length: 13 }, (_, i) => `M${42 + i * 6} -6.2V6.2`).join('')}"/>
      <rect class="pen-body" x="124" y="-6" width="206" height="12" rx="1.2"/>
      <rect class="pen-band" x="300" y="-6" width="7" height="12"/>
      <path class="pen-cap" d="M330 -6H346A6 6 0 0 1 346 6H330Z"/>
      <rect class="pen-shine" x="126" y="-4.4" width="222" height="1.5" rx=".75"/>
      <rect class="pen-btn" x="150" y="-6.8" width="16" height="2" rx="1"/>
    </svg>
    <p class="in-cap" aria-hidden="true"><span class="in-cap-k">Oblune Studio</span><span class="in-step">Sheet 00 · The hero</span></p>
    <button class="in-sound" type="button" aria-pressed="false">Sound · off</button>
    <button class="in-skip" type="button">Skip intro</button>`;

  const stageEl = el.querySelector('.in-stage'), tab = el.querySelector('.tab'), screen = el.querySelector('.tab-screen');
  const vp = el.querySelector('.scr-vp'), svg = el.querySelector('.tab-svg'), ui = el.querySelector('.tab-ui'), off = el.querySelector('.scr-off');
  const tline = el.querySelector('.tab-line'), tlBody = tline.querySelector('.tl-body'), tlScr = tline.querySelector('.tl-scr'), tlCam = tline.querySelector('.tl-cam'), tlBtn = tline.querySelector('.tl-btn');
  const tlDim = tline.querySelector('.tl-dim'), tlTw = tline.querySelector('.tl-tw'), tlTh = tline.querySelector('.tl-th'), tlFig = tline.querySelector('.tl-fig'), tlDims = tline.querySelector('.tl-dims');
  const fills = [el.querySelector('.tab-fill'), el.querySelector('.tab-side'), el.querySelector('.tab-shadow')];
  const penEl = el.querySelector('.pen'), shEl = el.querySelector('.pen-shadow');
  const stepEl = el.querySelector('.in-step'), skipEl = el.querySelector('.in-skip'), capEl = el.querySelector('.in-cap');

  const mk = (tag, attrs = {}, parent = svg) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent.append(e); return e; };

  /* ---------- the screen's content: this page, cloned ---------- */
  // paper, grid and glow behind; the real hero copy, nav and datum rail in front, revealed as they are "written"
  const cloneOf = sel => {
    const src = document.querySelector(sel);
    if (!src) return null;
    const c = src.cloneNode(true);
    c.removeAttribute('data-intro'); c.querySelectorAll('[data-intro]').forEach(n => n.removeAttribute('data-intro'));
    c.removeAttribute('id'); c.setAttribute('aria-hidden', 'true'); c.setAttribute('inert', '');
    c.querySelectorAll('.sr').forEach(n => n.remove());   // the hidden heading text lives on the real page only
    // the copy is a picture of the page, not part of its outline: no second <h1> while the intro runs
    c.querySelectorAll('h1, h2, h3, h4').forEach(h => {
      const d = document.createElement('div');
      for (const a of h.attributes) d.setAttribute(a.name, a.value);
      d.append(...h.childNodes); h.replaceWith(d);
    });
    c.querySelectorAll('[id]').forEach(n => {
      const id = n.id, nid = `in-${id}`; n.id = nid;
      c.querySelectorAll(`[fill="url(#${id})"]`).forEach(m => m.setAttribute('fill', `url(#${nid})`));
    });
    return c;
  };
  const bgGrid = cloneOf('.build-pin .sheet-grid'), bgGlow = cloneOf('.build-pin .glow');
  [bgGlow, bgGrid].forEach(n => n && vp.prepend(n));
  const heroC = cloneOf('.build-pin .hero'), annoC = cloneOf('.build-pin .annos'), navC = cloneOf('.nav'), datumC = cloneOf('.datum');
  [annoC, heroC, datumC, navC].forEach(n => n && vp.append(n));
  heroC?.classList.remove('is-in');
  const fadeEls = [heroC?.querySelector('.hero-side'), navC, datumC, heroC?.querySelector('.cue')].filter(Boolean);
  fadeEls.forEach(n => { n.style.opacity = 0; });
  const annoSpans = annoC ? [...annoC.querySelectorAll('.anno')] : [];
  annoSpans.forEach(n => { n.style.opacity = 0; });
  // the headline: same traced type as the page; outline written left to right, then filled
  const titleSvg = heroC?.querySelector('.hero-title .trace');
  const titleTx = titleSvg ? [...titleSvg.querySelectorAll('text')] : [];
  const titleStops = titleTx.map(t => { const id = (t.getAttribute('fill') || '').match(/#([^)]+)/)?.[1]; return id ? [...titleSvg.querySelectorAll(`#${CSS.escape(id)} stop`)] : []; });
  titleTx.forEach(t => { t.style.strokeDashoffset = 0; t.style.strokeOpacity = 1; });
  titleStops.forEach(s => s.forEach(x => x.setAttribute('offset', 0)));
  const realSvg = document.querySelector('.build-pin .hero-title .trace');
  const realBox = realSvg?.getBoundingClientRect();
  const lineBoxes = realSvg ? [...realSvg.querySelectorAll('text')].map(t => t.getBoundingClientRect()) : [];
  const title = { w: [0, 0] };
  const setClip = () => {
    if (!titleSvg || !realBox || lineBoxes.length < 2) return;
    const m = (lineBoxes[0].bottom + lineBoxes[1].top) / 2 - realBox.top, H = realBox.height + 40;
    const x1 = title.w[0] - realBox.left, x2 = title.w[1] - realBox.left;
    titleSvg.style.clipPath = `polygon(-20px -20px, ${f2(x1)}px -20px, ${f2(x1)}px ${f2(m)}px, ${f2(x2)}px ${f2(m)}px, ${f2(x2)}px ${f2(H)}px, -20px ${f2(H)}px)`;
  };
  title.w = [realBox ? realBox.left - 30 : 0, realBox ? realBox.left - 30 : 0]; setClip();

  /* ---------- the drawing ---------- */
  const defs = mk('defs');
  const gCons = mk('g', { class: 'w-cons' }), gPlan = mk('g', { class: 'w-plan' }), gMk = mk('g', { class: 'w-mk' }), gDim = mk('g', { class: 'w-dim' });

  let maskN = 0;
  function stroke(d, cls, parent, dashed) {
    const p = mk('path', { d, class: cls }, parent);
    const len = Math.max(.01, p.getTotalLength());
    let ctl = p;
    if (dashed) {
      const id = `inM${++maskN}`;
      const m = mk('mask', { id, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: VW, height: VH }, defs);
      ctl = mk('path', { d, class: 'mask-p' }, m);
      p.setAttribute('mask', `url(#${id})`);
    }
    ctl.style.strokeDasharray = `${len + 1} ${len + 1}`;
    ctl.style.strokeDashoffset = len + 1;
    return { p, len, set: t => { ctl.style.strokeDashoffset = ((len + 1) * (1 - t)).toFixed(2); } };
  }
  const strokesOf = (segs, cls, parent, dashed) => polys(segs).map(pts => stroke(dOf(pts), cls, parent, dashed));

  // dashes match the stage's construction lines (1.1 on, .8 off, in page units)
  svg.style.setProperty('--dash', `${f2(1.1 * F.ppu)} ${f2(.8 * F.ppu)}`);
  const S = {};
  S.cons = F.cons.map(s => strokesOf([s], 'w-c', gCons, true)[0]);
  S.g = Object.fromEntries(F.groups.map(g => [g.name, strokesOf(g.segs, g.name === 'mark' ? 'w-p w-ink' : 'w-p', gPlan)]));
  S.dim = strokesOf(F.dim, 'w-d', gDim);
  // the mark is constructed with a compass before it is inked: centre lines, the 24° axis, R 35, the light-well, the ellipse
  const mp = F.markPt, A = -24 * Math.PI / 180;
  const rot = (x, y) => [x * Math.cos(A) - y * Math.sin(A), x * Math.sin(A) + y * Math.cos(A)];
  const curve = (fn, n = 72) => dOf(Array.from({ length: n + 1 }, (_, i) => mp(...fn(i / n * Math.PI * 2))));
  S.mH = stroke(dOf([mp(-48, 0), mp(48, 0)]), 'w-k', gMk);
  S.mV = stroke(dOf([mp(0, -48), mp(0, 48)]), 'w-k', gMk);
  S.mAx = stroke(dOf([mp(...rot(-50, 0)), mp(...rot(50, 0))]), 'w-ka', gMk);
  S.mC = stroke(curve(t => [35 * Math.cos(t), 35 * Math.sin(t)]), 'w-k', gMk);
  S.mI = stroke(curve(t => [24 * Math.cos(t), 24 * Math.sin(t)]), 'w-k w-kd', gMk, true);
  S.mE = stroke(curve(t => rot(12 * Math.cos(t), 29.5 * Math.sin(t))), 'w-k w-kd', gMk, true);
  const tap = (x, y) => { const c = mp(...rot(x, y)); return stroke(`M${f2(c[0] + 4)} ${f2(c[1])}A4 4 0 1 1 ${f2(c[0] - 4)} ${f2(c[1])}A4 4 0 1 1 ${f2(c[0] + 4)} ${f2(c[1])}`, 'w-ka', gMk); };
  S.tA = tap(-7.638, -22.752); S.tB = tap(-7.638, 22.752);

  /* ---------- the drawing app around it ---------- */
  const UW = 1000, UH = 1000 * VH / VW;
  ui.setAttribute('viewBox', `0 0 ${UW} ${f2(UH)}`);
  const um = (tag, attrs, parent = ui) => mk(tag, attrs, parent);
  const utx = (s, x, y, cls, anchorAt) => { const t = um('text', { x, y, class: cls, ...(anchorAt ? { 'text-anchor': anchorAt } : {}) }); t.textContent = s; return t; };
  um('rect', { x: 0, y: 0, width: UW, height: 20, class: 'ch-bar' });
  um('rect', { x: 0, y: f2(UH - 16), width: UW, height: 16, class: 'ch-bar' });
  um('rect', { x: UW - 30, y: 20, width: 30, height: f2(UH - 36), class: 'ch-bar' });
  um('path', { d: `M0 20.5H${UW}M0 ${f2(UH - 16.5)}H${UW}M${UW - 30.5} 20V${f2(UH - 16)}`, class: 'ch-line' });
  utx('oblune.sketch', 12, 13.5, 'ch-t ch-strong');
  utx('Sheet 00 · The hero', 96, 13.5, 'ch-t');
  const toolT = utx('Tool · —', UW / 2, 13.5, 'ch-t ch-acc', 'middle');
  const xyT = utx('x 0000  y 0000 px', UW - 12, 13.5, 'ch-t', 'end');
  const layerT = utx('Layer · Grid', 12, f2(UH - 5), 'ch-t');
  utx(`Frame ${VW} × ${VH}  ·  Units px  ·  Zoom 100%`, UW - 42, f2(UH - 5), 'ch-t', 'end');
  const toolIcons = TOOLS.map((name, i) => {
    const g = um('g', { class: 'ch-tool', transform: `translate(${UW - 15} ${44 + i * 28})` });
    um('rect', { x: -10, y: -10, width: 20, height: 20, rx: 3, class: 'ch-tbg' }, g);
    um('path', { d: ICONS[i], class: 'ch-ico', transform: 'scale(.82)' }, g);
    return g;
  });

  /* ---------- layout and 3D ---------- */
  let W, b, SW, SH, q, H, Lx, Ty, PX, PY, D, E, L3, LIFT, PS;
  const TP = { tilt: 60, rz: -11, s: .86, tx: 0, ty: 0, op: 0, rad: 5 };
  const pen = { x: VW * 1.2, y: VH * 1.3, z: 1, o: 0 };
  const DIR = (() => { const v = [.4, .38, .83], n = Math.hypot(...v); return v.map(c => c / n); })();
  const LD = [.3, .42];
  const NARROW = innerWidth < 760;
  function layout() {
    const vw = innerWidth, vh = innerHeight;
    const k = .036, ar = VW / VH;
    // as large as fits: the screen keeps the viewport's proportions
    // narrow: the tablet stands upright, so its near edge grows in perspective; keep it
    // small enough that the near edge and the dimension line on the left both stay on screen
    W = NARROW ? Math.min(vw * .72, (vh * .7) * ar / (1 - 2 * k)) : Math.min(vw * .66, vh * .74 * ar);
    b = W * k; SW = W - 2 * b; q = SW / VW; SH = VH * q; H = SH + 2 * b;
    if (H > vh * .82) { const f = vh * .82 / H; W *= f; b = W * k; SW = W - 2 * b; q = SW / VW; SH = VH * q; H = SH + 2 * b; }
    Lx = (vw - W) / 2 + (NARROW ? 12 : 0); Ty = (vh - H) / 2 - vh * (NARROW ? .035 : .015);
    Object.assign(tab.style, { width: `${W}px`, height: `${H}px`, left: `${Lx}px`, top: `${Ty}px` });
    tab.style.setProperty('--r', `${W * .034}px`); tab.style.setProperty('--t', `${Math.max(6, W * .011)}px`);
    Object.assign(screen.style, { left: `${b}px`, top: `${b}px`, width: `${SW}px`, height: `${SH}px` });
    Object.assign(vp.style, { width: `${VW}px`, height: `${VH}px`, transform: `scale(${q.toFixed(5)})` });
    const r = W * .034, rr = (x, y, w, h, kk) => `M${x + kk} ${y}H${x + w - kk}A${kk} ${kk} 0 0 1 ${x + w} ${y + kk}V${y + h - kk}A${kk} ${kk} 0 0 1 ${x + w - kk} ${y + h}H${x + kk}A${kk} ${kk} 0 0 1 ${x} ${y + h - kk}V${y + kk}A${kk} ${kk} 0 0 1 ${x + kk} ${y}Z`;
    tline.setAttribute('viewBox', `0 0 ${f2(W)} ${f2(H)}`);
    Object.assign(tline.style, { width: `${W}px`, height: `${H}px` });
    tlBody.setAttribute('d', rr(0, 0, W, H, r));
    tlScr.setAttribute('d', rr(b, b, SW, SH, 5));
    tlCam.setAttribute('d', `M${f2(W / 2 + 3)} ${f2(b / 2)}A3 3 0 1 1 ${f2(W / 2 - 3)} ${f2(b / 2)}A3 3 0 1 1 ${f2(W / 2 + 3)} ${f2(b / 2)}`);
    tlBtn.setAttribute('d', `M${f2(W * .78)} 0V-3H${f2(W * .86)}V0M${f2(W * .89)} 0V-3H${f2(W * .92)}V0`);
    const dy = -34, dx = -34, t = 6;
    tlDim.setAttribute('d', `M0 -8V${dy - 8}M${f2(W)} -8V${dy - 8}M-6 ${dy}H${f2(W + 6)}M${-t} ${dy + t}L${t} ${dy - t}M${f2(W - t)} ${dy + t}L${f2(W + t)} ${dy - t}`
      + `M-8 0H${dx - 8}M-8 ${f2(H)}H${dx - 8}M${dx} -6V${f2(H + 6)}M${dx - t} ${t}L${dx + t} ${-t}M${dx - t} ${f2(H + t)}L${dx + t} ${f2(H - t)}`);
    tlTw.textContent = '280.6'; tlTw.setAttribute('x', f2(W / 2)); tlTw.setAttribute('y', dy - 8);
    tlTh.textContent = (280.6 * H / W).toFixed(1); tlTh.setAttribute('x', dx - 10); tlTh.setAttribute('y', f2(H / 2)); tlTh.setAttribute('transform', `rotate(-90 ${dx - 10} ${f2(H / 2)})`);
    tlFig.setAttribute('x', 0); tlFig.setAttribute('y', f2(H + 34));
    if (NARROW) tlFig.textContent = 'Fig. 00 · The tablet';
    E = [b + SW / 2, b + SH / 2];
    PX = vw / 2; PY = vh * (NARROW ? .46 : .3); D = Math.max(NARROW ? 1100 : 1500, vw * 1.4);
    stageEl.style.perspective = `${D}px`; stageEl.style.perspectiveOrigin = `${PX}px ${PY}px`;
    L3 = SH * .62 * Math.min(1, 560 / SH); LIFT = SH * .07; PS = clamp(W / 1050, .55, 1.25);
  }
  layout();
  addEventListener('resize', layout);

  const matrix = () => new DOMMatrix().translate(E[0] + TP.tx, E[1] + TP.ty).scale(TP.s)
    .rotateAxisAngle(1, 0, 0, TP.tilt).rotateAxisAngle(0, 0, 1, TP.rz).translate(-E[0], -E[1]);
  let Mx = matrix();
  const project = (x, y, z) => {
    const p = Mx.transformPoint(new DOMPoint(x, y, z));
    const X = Lx + p.x, Y = Ty + p.y, k = D / (D - p.z);
    return [PX + (X - PX) * k, PY + (Y - PY) * k];
  };
  let lastCss = '';
  function render() {
    Mx = matrix();
    const css = `translate(${f2(E[0] + TP.tx)}px, ${f2(E[1] + TP.ty)}px) scale(${TP.s.toFixed(5)}) rotateX(${TP.tilt.toFixed(3)}deg) rotateZ(${TP.rz.toFixed(3)}deg) translate(${f2(-E[0])}px, ${f2(-E[1])}px)`;
    if (css !== lastCss) { tab.style.transform = css; lastCss = css; }
    tab.style.opacity = TP.op.toFixed(3);
    screen.style.borderRadius = `${f2(TP.rad)}px`;
    // lines are drawn about a pixel wide on the tablet, and land at the stage's hairline
    const scale = q * TP.s;
    svg.style.setProperty('--lw', f2(clamp(lw.k / scale, .2, 6)));
    if (pen.o <= 0.001) { penEl.style.opacity = shEl.style.opacity = 0; snd.penUp(); return; }
    const lx = b + pen.x * q, ly = b + pen.y * q, lz = pen.z * LIFT;
    const top = [lx + DIR[0] * L3, ly + DIR[1] * L3, lz + DIR[2] * L3];
    const a = project(lx, ly, lz), t = project(...top);
    const ang = Math.atan2(t[1] - a[1], t[0] - a[0]), len = Math.hypot(t[0] - a[0], t[1] - a[1]);
    // the sound of the drawing: how fast the nib moves on the sheet, and whether it is touching
    { const now = performance.now(), dt = Math.max(1, now - (ps.t || now - 16)) / 1000;
      const v = ps.t ? Math.hypot(pen.x - ps.x, pen.y - ps.y) / dt : 0;
      ps.v += (v - ps.v) * .45; ps.x = pen.x; ps.y = pen.y; ps.t = now;
      snd.pen({ speed: ps.v, onPaper: pen.o * (1 - clamp(pen.z / .04)), mark: INKS.has(curTool) ? 'ink' : 'pencil',
        pan: a[0] / innerWidth * 2 - 1, damp: tl.timeScale() > 3 ? .3 : 1 }); }
    penEl.style.transform = `translate(${f2(a[0])}px, ${f2(a[1] - 9)}px) rotate(${ang.toFixed(4)}rad) scale(${(len / 360).toFixed(4)}, ${PS.toFixed(3)})`;
    penEl.style.opacity = pen.o.toFixed(3);
    const sh = ([x, y, z]) => project(x + LD[0] * z, y + LD[1] * z, 0);
    const s0 = sh([lx, ly, lz]), s1 = sh(top);
    const sa = Math.atan2(s1[1] - s0[1], s1[0] - s0[0]), sl = Math.hypot(s1[0] - s0[0], s1[1] - s0[1]);
    shEl.style.transform = `translate(${f2(s0[0])}px, ${f2(s0[1] - 4)}px) rotate(${sa.toFixed(4)}rad) scale(${(sl / 400).toFixed(4)}, ${PS.toFixed(3)})`;
    shEl.style.opacity = (pen.o * (.5 - .22 * pen.z)).toFixed(3);
    xyT.textContent = `x ${String(Math.round(clamp(pen.x, 0, 9999))).padStart(4, '0')}  y ${String(Math.round(clamp(pen.y, 0, 9999))).padStart(4, '0')} px`;
  }
  const lw = { k: 1.05 };   // on-screen line width in css px; eases to one device pixel on landing
  const ps = { x: 0, y: 0, t: 0, v: 0 };
  const INKS = new Set([3, 5]);   // Ink and Type are inked; everything else is construction pencil
  let curTool = 0;

  /* ---------- the drawing, as a timeline ---------- */
  const tl = gsap.timeline({ paused: true });
  let cur = { x: pen.x, y: pen.y };
  let stepNo = 0;
  const STEPS = 10;
  function phase(name, tool, layer) {
    const n = ++stepNo;
    tl.call(() => {
      stepEl.textContent = `${String(n).padStart(2, '0')} / ${STEPS} · ${name}`;
      if (tool !== undefined) {
        curTool = tool;
        toolT.textContent = `Tool · ${TOOLS[tool]}`;
        toolIcons.forEach((g, i) => g.classList.toggle('is-on', i === tool));
      }
      if (layer) layerT.textContent = `Layer · ${layer}`;
    });
  }
  const unit = 1000 / VW;
  function travel(x, y, dur) {
    const x0 = cur.x, y0 = cur.y, d = Math.hypot(x - x0, y - y0) * unit;
    if (d < .6) return;
    dur = dur ?? clamp(.025 + d / 4600, .04, .12);
    const h = Math.min(1, .2 + d / 260), o = { u: 0 };
    tl.to(o, { u: 1, duration: dur, ease: 'power2.inOut', onUpdate() {
      pen.x = lerp(x0, x, o.u); pen.y = lerp(y0, y, o.u); pen.z = Math.sin(Math.PI * o.u) * h;
    } });
    cur = { x, y };
  }
  function draw(s, dur, ease = 'power1.inOut') {
    if (!s) return;
    const p0 = s.p.getPointAtLength(0);
    travel(p0.x, p0.y);
    const o = { t: 0 };
    tl.to(o, { t: 1, duration: dur, ease, onUpdate() {
      s.set(o.t);
      const pt = s.p.getPointAtLength(s.len * o.t);
      pen.x = pt.x; pen.y = pt.y; pen.z = 0;
    } });
    const e = s.p.getPointAtLength(s.len); cur = { x: e.x, y: e.y };
  }
  const drawAll = (list, dur) => (list || []).forEach(s => draw(s, dur));
  // marks that draw themselves while the pen is busy elsewhere
  function auto(s, dur, pos = '<') { if (!s) return; const o = { t: 0 }; tl.to(o, { t: 1, duration: dur, ease: 'power2.inOut', onUpdate: () => s.set(o.t) }, pos); }
  const autoAll = (list, dur, pos = '<', stagger = .03) => (list || []).forEach((s, i) => auto(s, dur, i ? `<${stagger}` : pos));

  // the tablet arrives, is traced, takes its fill; the screen wakes on a blank page
  tl.set(TP, { op: 1 }, 0);
  tl.to(TP, { tilt: NARROW ? 22 : 38, rz: NARROW ? -2.5 : -6, s: 1, duration: 1.4, ease: 'power3.out' }, 0);
  const trace = (n, d, pos) => tl.fromTo(n, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: d, ease: 'power2.inOut' }, pos);
  trace(tlBody, .8, .05); trace(tlScr, .6, .28); trace([tlCam, tlBtn], .3, .55); trace(tlDim, .5, .45);
  tl.fromTo([tlTw, tlTh, tlFig], { opacity: 0 }, { opacity: 1, duration: .3, stagger: .05 }, .6);
  tl.fromTo(fills, { opacity: 0 }, { opacity: 1, duration: .4, ease: 'power1.out', stagger: .06 }, .55);
  tl.to(off, { opacity: 0, duration: .4, ease: 'power2.inOut' }, .7);
  tl.fromTo([bgGrid, bgGlow, ui].filter(Boolean), { opacity: 0 }, { opacity: 1, duration: .35, stagger: .05 }, .75);
  tl.to(pen, { o: 1, duration: .25 }, .95);

  const G = S.g;
  // 01: the 12-column grid, ruled across the sheet
  phase('Column grid', 0, 'Grid');
  draw(S.cons[0], .14);
  autoAll(S.cons.slice(1), .26, '<0.04', .012);
  // 02: the page
  phase('The page', 1, 'Wireframe');
  draw(G.page?.[0], .38);
  drawAll(G.chrome, .1); autoAll(G.dots, .12, '<');
  drawAll(G.address, .1);
  // 03: header: logo, the assistant's bar, links, call to action
  phase('Header', 1);
  drawAll(G.logo, .07); drawAll(G.aibar, .1);
  drawAll(G.nav1, .04); autoAll([...(G.nav2 || []), ...(G.nav3 || [])], .1, '<0.02');
  drawAll(G.navcta, .07);
  // 04: headline, copy, buttons
  phase('Headline and copy', 1);
  drawAll(G.head1, .1); drawAll(G.head2, .08);
  drawAll(G.para1, .05); autoAll([...(G.para2 || []), ...(G.para3 || [])], .1, '<0.02', .03);
  drawAll(G.herocta, .07); drawAll(G.btn2, .07);
  // 05: the hero image is the mark, constructed then inked
  phase('The mark', 2, 'Mark');
  drawAll(G.heroimg, .16);
  auto(S.mH, .2, '>'); auto(S.mV, .2, '<0.04');
  draw(S.mAx, .09);
  draw(S.mC, .2); auto(S.mI, .2, '<0.08'); draw(S.mE, .17);
  const tapAt = s => { if (!s) return; const p0 = s.p.getPointAtLength(0); travel(p0.x, p0.y); tl.call(() => snd.tap(p0.x / VW * 2 - 1)); draw(s, .045); };
  tapAt(S.tA); tapAt(S.tB);
  phase('Inking the mark', 3, 'Ink');
  const [mDisc, ...mCres] = G.mark || [];
  mCres.forEach(s => draw(s, .22)); draw(mDisc, .24);
  tl.call(() => snd.note(0));       // the mark is finished: the thread's first note, the root
  tl.to(gMk, { opacity: .35, duration: .35 }, '<');
  // 06: the work grid
  phase('The work grid', 1, 'Wireframe');
  drawAll(G.sechead, .05);
  // the pen rules each tile's frame; its image box, cross and caption follow on their own
  const later = [];
  for (let i = 0; i < 8; i++) {
    const [outer, ...inner] = G[`tile${i}`] || [];
    draw(outer, .05);
    later.push([tl.duration(), inner]);
  }
  later.forEach(([t0, inner]) => inner.forEach((s, k) => auto(s, .13, t0 + k * .015)));
  // 07: dimensions
  phase('Dimensions', 4, 'Annotation');
  autoAll(S.dim, .24, '<0.1', .01);
  tl.to(annoSpans, { opacity: 1, duration: .25, stagger: .05 }, '<0.08');
  // 08: the headline, written, then filled
  phase('Headline', 5, 'Type');
  lineBoxes.forEach((r, i) => {
    const o = { u: 0 }, n = i ? 11 : 6, x0 = r.left, x1 = r.right, yc = r.top + r.height * .55, hh = r.height * .32;
    travel(x0, yc);
    tl.to(o, { u: 1, duration: .13 + n * .022, ease: 'none', onUpdate() {
      title.w[i] = lerp(x0 - 6, x1 + 8, o.u); setClip();
      pen.x = lerp(x0, x1, o.u); pen.y = yc - hh * Math.sin(o.u * n * 1.6 * Math.PI * 2); pen.z = 0;
    } });
    cur = { x: x1, y: yc };
  });
  tl.call(() => { title.w = [VW * 2, VW * 2]; setClip(); });
  titleStops.forEach((st, i) => { const o = { f: 0 }; tl.to(o, { f: 1, duration: .34, ease: 'power2.inOut', onUpdate() { st[0]?.setAttribute('offset', o.f.toFixed(4)); st[1]?.setAttribute('offset', Math.min(1, o.f + .002).toFixed(4)); } }, i ? '<0.12' : '<'); });
  // 09: the copy and the menu arrive; the app steps back
  phase('Copy and menu', 5);
  tl.call(() => heroC?.classList.add('is-in'), null, '<0.1');
  tl.to(fadeEls, { opacity: 1, duration: .4, stagger: .05, ease: 'power1.out' }, '<');
  { const o = { u: 0 }; let sx, sy;
    tl.call(() => { sx = cur.x; sy = cur.y; }, null, '<');
    tl.to(o, { u: 1, duration: .28, ease: 'power2.in', onUpdate() { pen.x = lerp(sx, VW * 1.25, o.u); pen.y = lerp(sy, VH * 1.35, o.u); pen.z = Math.min(1, o.u * 2.4); } }, '<');
    tl.to(pen, { o: 0, duration: .28 }, '-=0.22'); }
  tl.addLabel('zoom', '+=0.12');

  // the dive: the screen comes flat to the camera and grows until it is the window
  const Z = { u: 0 };
  let from = null, to = null, entered = false;
  tl.call(() => {
    from = { ...TP };
    const s = innerWidth / SW;
    to = { tilt: 0, rz: 0, s, tx: -Lx - E[0] - s * (b - E[0]), ty: -Ty - E[1] - s * (b - E[1]) };
    if (!entered) { entered = true; onEnter(); }
    snd.slide();   // the sheet comes up to you
  }, null, 'zoom');
  tl.to(Z, { u: 1, duration: 1.4, ease: 'none', onUpdate() {
    if (!from) return;
    const u = Z.u;
    const e = easeIO(range(u, 0, .84));
    const r = 1 - Math.pow(1 - range(u, 0, .66), 3);
    TP.tilt = lerp(from.tilt, to.tilt, r); TP.rz = lerp(from.rz, to.rz, r);
    TP.s = from.s * Math.pow(to.s / from.s, e);
    TP.tx = lerp(from.tx, to.tx, e); TP.ty = lerp(from.ty, to.ty, e);
    TP.rad = 5 * (1 - e);
    lw.k = lerp(1.05, 1 / dpr, e);
    ui.style.opacity = (1 - range(u, 0, .3)).toFixed(3);
    tlDims.style.opacity = (1 - range(u, 0, .2)).toFixed(3);
    capEl.style.opacity = skipEl.style.opacity = (1 - range(u, 0, .25)).toFixed(3);
    gMk.style.opacity = (.35 * (1 - range(u, .1, .6))).toFixed(3);
    // the tablet's body falls away past the window's edges; the sheet is all that is left
    el.style.background = `color-mix(in srgb, var(--paper) ${(100 * (1 - range(u, .84, 1))).toFixed(1)}%, transparent)`;
    tab.style.opacity = (1 - range(u, .88, 1)).toFixed(3);
  } }, 'zoom');

  /* ---------- run ---------- */
  return new Promise(resolve => {
    root.classList.add('is-intro');
    const tick = () => render();
    gsap.ticker.add(tick);
    const PACE = 2.1;   // drawing pace; the dive keeps its own
    tl.timeScale(PACE);
    const ff = () => { if (tl.time() < tl.labels.zoom - .01) tl.timeScale(9); };
    tl.call(() => tl.timeScale(1), null, 'zoom');
    skipEl.addEventListener('click', ff);
    const sb = el.querySelector('.in-sound');
    if (!snd.available) sb.remove();
    const off = snd.available ? snd.onChange(on => { sb.textContent = `Sound · ${on ? 'on' : 'off'}`; sb.setAttribute('aria-pressed', String(on)); }) : () => {};
    if (snd.available) sb.addEventListener('click', () => snd.toggle());
    const keys = e => { if (['Escape', 'Enter', ' ', 'ArrowDown', 'PageDown'].includes(e.key)) ff(); };
    addEventListener('keydown', keys);
    addEventListener('wheel', ff, { passive: true });
    addEventListener('touchmove', ff, { passive: true });
    tl.eventCallback('onComplete', () => {
      off();
      gsap.ticker.remove(tick);
      removeEventListener('keydown', keys); removeEventListener('wheel', ff); removeEventListener('touchmove', ff);
      removeEventListener('resize', layout);
      root.classList.remove('is-intro');
      el.remove();
      resolve();
    });
    render();
    tl.play();
  });
}
