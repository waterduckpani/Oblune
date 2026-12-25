/* The stage: one sheet of glass for the whole page. It owns the person, the light in the room, the pictures, the clear letters
   and the clock. A page hooks into it and says what should happen; nothing else touches the canvas. */
import { makeBody } from './body.js';
import { makeGlass, D } from './draw.js';
import { loadPerson, clamp, mix, ss } from './person.js';
import { WORK, LIGHT, FILE } from './work.js';
import { tail } from './wash.js';
export { clamp, mix, ss, D };
export const root = document.documentElement, $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)], wait = ms => new Promise(r => setTimeout(r, ms));
export const S = { W: innerWidth, H: innerHeight, A: 1.6, tall: false, calm: matchMedia('(prefers-reduced-motion:reduce)').matches, touch: matchMedia('(hover:none)').matches, live: false };
export const near = z => D / (D - z);
const DAY = { sky: [.80, .905, .985], key: [1, .97, .93], deep: [.20, .33, .56], tint: [1, 1, 1] };
const shine = ([d, m, g]) => ({ sky: g.map((v, i) => v * .72 + m[i] * .25), key: g.map(v => v * .45 + .56), deep: d.map((v, i) => v * .8 + m[i] * .35), tint: g.map(v => .82 + v * .17) });

export function makeStage(canvas) {
  const R = makeBody(), G = canvas && makeGlass(canvas), hooks = [], sized = [];
  const L = { ...Object.fromEntries(Object.entries(DAY).map(([k, v]) => [k, v.slice()])), aim: DAY, pal: [[.1, .2, .4], [.3, .5, .8], [.8, .9, 1]], day: 1, wave: [.7, .5, 9], life: 5, dark: 0, to: 0, fog: 0, fogTo: 0, foot: 0, footTo: 0, footH: .27, shine: 0, name: 'day', cuts: [null, null] };
  const St = { R, G, L, hooks, sized, trail: .042, ink: .5, asleep: false };
  St.world = (x, y) => [(x / S.W * 2 - 1) * S.A * R.H, (1 - y / S.H * 2) * R.H];
  St.rect = b => { const [x0, y0] = St.world(b.left, b.top), [x1, y1] = St.world(b.right, b.bottom); return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: (x1 - x0) / 2, h: (y0 - y1) / 2 }; };
  St.screen = b => { const k = near(b.z.x), X = S.A * R.H, w = b.w * b.k.x * k / X * S.W, h = b.h * b.k.x * k / R.H * S.H, x = ((b.x.x * k + R.eye.x.x * (1 - k)) / X * .5 + .5) * S.W, y = (.5 - (b.y.x * k + R.eye.y.x * (1 - k)) / R.H * .5) * S.H; return { left: x - w / 2, top: y - h / 2, width: w, height: h }; };
  /* a new light starts where they stand and spreads from there. the lettering turns when the light has reached it */
  let toned = 0; St.tone = () => { clearTimeout(toned); root.dataset.tone = L.to && S.live ? 'dark' : 'light'; };
  St.light = name => { if (L.name === name) return; L.name = name; const p = WORK[name] ? WORK[name].lit : LIGHT[name]; L.day = p ? 0 : 1; if (p) L.pal = p; L.aim = p ? shine(p) : DAY; const turn = L.to !== (p ? 1 : 0); L.to = p ? 1 : 0; const X = S.A * R.H; L.wave = [clamp(R.pos.x.x * near(R.pos.z.x) / X * .5 + .5, .05, .95), .55, 0]; if (turn || S.calm || !S.live) { clearTimeout(toned); toned = setTimeout(St.tone, S.calm || !S.live ? 0 : 420); } if (S.calm && G) G.jump(); St.wake(); };
  St.fog = (v, life = 5) => { L.fogTo = v; L.life = life; };
  const ease = (dt, k) => (S.calm ? 1 : 1 - Math.exp(-dt * k));
  function lightStep(dt) { const m = ease(dt, 3.6), f = ease(dt, 3.4); for (const c of ['sky', 'key', 'deep', 'tint']) for (let i = 0; i < 3; i++) L[c][i] += (L.aim[c][i] - L[c][i]) * m; L.dark += (L.to - L.dark) * m; L.fog += (L.fogTo - L.fog) * f; L.foot += (L.footTo - L.foot) * f; L.wave[2] = Math.min(9, L.wave[2] + dt * 1.7); L.shine += ((R.ptr.on && R.ptr.still < 2 && !S.touch ? 1 : 0) - L.shine) * ease(dt, 5); }

  /* ---- pictures: decoded off the main thread, a handful kept at a time ---- */
  const kept = new Map(), asked = new Map(), image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const bitmap = async (src, w) => { try { const r = await fetch(src); if (!r.ok) throw r.status; return await createImageBitmap(await r.blob(), w ? { resizeWidth: w, resizeQuality: 'high' } : undefined); } catch { return image(src); } };
  const trim = max => { for (const [k, t] of kept) { if (kept.size <= max) break; if (R.board.a === t || R.board.b === t) continue; kept.delete(k); G.drop(t); } };
  St.need = src => { if (!G || !src) return Promise.resolve(null); if (kept.has(src)) { const t = kept.get(src); kept.delete(src); kept.set(src, t); return Promise.resolve(t); } if (asked.has(src)) return asked.get(src);
    const small = S.W * Math.min(devicePixelRatio, 2) < 1300, p = bitmap(S.W * Math.min(devicePixelRatio, 2) < 1000 && FILE[src] || src, Math.min(2240, Math.max(1120, Math.ceil(S.W * .52 * Math.min(devicePixelRatio, 2) / 80) * 80))).then(b => { if (G.lost) return null; const t = G.picture(b); b.close && b.close(); kept.set(src, t); asked.delete(src); trim(small ? 5 : 7); St.wake(); return t; }).catch(() => { asked.delete(src); return null; }); asked.set(src, p); return p; };
  St.tex = src => { const t = kept.get(src); if (!t) St.need(src); return t || null; };

  /* ---- letters cut clear through the frost: drawn once, letter by letter, exactly where the browser set them ---- */
  const cuts = $$('[data-cut]').map(el => ({ el, x: 0, y: 0, w: 0, h: 0, top: 0, k: 0, read: 9, on: false, slot: -1, src: el.dataset.cut })); St.cuts = cuts; const slots = [null, null];
  const paint = async c => { const r = S.W * 0 + Math.min(devicePixelRatio || 1, 2), k = document.createElement('canvas'); k.width = Math.round(c.w * r); k.height = Math.round(c.h * r); const x = k.getContext('2d', { alpha: false }); x.fillStyle = '#000'; x.fillRect(0, 0, k.width, k.height); x.scale(r, r); x.fillStyle = '#f00';
    if (c.src) { const i = await image(c.src), b = c.el.firstElementChild.getBoundingClientRect(), o = c.el.getBoundingClientRect(); x.drawImage(i, PAD + b.left - o.left, PAD + b.top - o.top, b.width, b.height); x.globalCompositeOperation = 'multiply'; x.fillRect(0, 0, c.w, c.h); const q = x.createLinearGradient(PAD, 0, c.w - PAD, 0); q.addColorStop(0, '#000'); q.addColorStop(1, '#0f0'); x.globalCompositeOperation = 'lighter'; x.fillStyle = q; x.fillRect(0, 0, c.w, c.h); }
    else { const s = getComputedStyle(c.el); x.font = `${s.fontWeight} ${s.fontSize} Switzer, sans-serif`; x.textBaseline = 'alphabetic'; const m = x.measureText('Hg'), o = c.el.getBoundingClientRect(), w = document.createTreeWalker(c.el, NodeFilter.SHOW_TEXT), g = document.createRange(), rows = []; let n; while ((n = w.nextNode())) for (let i = 0; i < n.length; i++) { const ch = n.data[i]; if (!ch.trim()) continue; g.setStart(n, i); g.setEnd(n, i + 1); const b = g.getBoundingClientRect(), r = rows[rows.length - 1]; if (!r || b.top - r.t > 6) rows.push({ t: b.top, l: b.left, r: b.right, foot: (b.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent }); else r.r = b.right; x.fillText(ch, PAD + b.left - o.left, PAD + b.top - o.top + (b.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent); }
      // green counts along the lines in the order you read them. a line ends under the tails of its own letters, not where the next box starts
      if (c.el.hasAttribute('data-read')) { const all = rows.reduce((a, r) => a + r.r - r.l, 0), step = rows[1] ? rows[1].t - rows[0].t : c.h, em = parseFloat(getComputedStyle(c.el).fontSize); let a = 0; for (const r of rows) r.foot += tail(step / em) * em; x.globalCompositeOperation = 'lighter'; for (const r of rows) { const w = r.r - r.l, X0 = PAD + r.l - o.left, q = x.createLinearGradient(X0, 0, X0 + w, 0), f = v => `rgb(0,${Math.round(v / all * 255)},0)`; const turn = c.el.dataset.read === 'zig' && rows.indexOf(r) % 2; q.addColorStop(turn ? 1 : 0, f(a)); q.addColorStop(turn ? 0 : 1, f(a += w)); x.fillStyle = q; const y1 = r === rows[rows.length - 1] ? c.h : PAD + r.t - o.top + r.foot, y0 = r === rows[0] ? 0 : PAD + r.t - o.top + r.foot - step; x.fillRect(0, Math.round(y0), c.w, Math.round(y1) - Math.round(y0)); } } }
    return k; }, PAD = 14;
  let cutGen = 0; const layCuts = async () => { const gen = ++cutGen; for (const c of cuts) { const b = c.el.getBoundingClientRect(); if (!b.width) { c.img = null; continue; } c.w = Math.ceil(b.width) + PAD * 2; c.h = Math.ceil(b.height) + PAD * 2; c.x = Math.round(b.left) - PAD; c.stick = c.el.closest('.stick'); c.top = c.stick ? b.top - c.stick.getBoundingClientRect().top - PAD : b.top + scrollY - PAD; const img = await paint(c); if (gen !== cutGen) return; c.img = img; if (c.slot >= 0) { G.cut(c.slot, img); } } St.wake(); };
  // which of them are on the screen, and where (sections stick, so their letters stand still while they do)
  const showCuts = () => { if (!St.cutting) { L.cuts[0] = L.cuts[1] = null; return; } for (const c of cuts) { if (!c.img) continue; const y = c.stick ? c.stick.getBoundingClientRect().top + c.top : c.top - scrollY; c.y = y; c.on = y < S.H && y + c.h > 0; if (!c.on && c.slot >= 0) { slots[c.slot] = null; c.slot = -1; } } for (const c of cuts) if (c.on && c.slot < 0) { const i = slots.indexOf(null); if (i >= 0) { slots[i] = c; c.slot = i; G.cut(i, c.img); } } for (let i = 0; i < 2; i++) { const c = slots[i]; L.cuts[i] = c ? { x: c.x, y: c.y, w: c.w, h: c.h, k: c.k, read: c.read } : null; } };

  /* ---- size ---- */
  St.size = () => { S.W = innerWidth; S.H = innerHeight; S.A = S.W / S.H; S.tall = S.A < 1 || S.W <= 760; R.H = S.tall ? Math.max(1.28, .70 / S.A) : 1; R.X = S.A * R.H; R.max = R.X - .20; if (G) { const r = Math.min(devicePixelRatio || 1, 2); G.size(S.W, S.H, Math.min(r, Math.sqrt(6.2e6 / (S.W * S.H)))); } St.cutting = !!G && S.live && !S.touch && !S.calm; root.classList.toggle('cuts', !!G && S.live && !S.calm); root.classList.toggle('plain', !St.cutting); sized.forEach(f => f()); if (St.cutting) layCuts(); St.wake(); };
  const again = () => { if (G && !G.lost && S.live && !St.asleep) G.draw(R, L, .001); }; // a new size empties the canvas: fill it in the same breath
  let was = [0, 0], rz = 0; const resized = () => { if (S.touch && innerWidth === was[0] && Math.abs(innerHeight - was[1]) < 140) return; clearTimeout(rz); rz = setTimeout(() => { was = [innerWidth, innerHeight]; St.size(); again(); }, 60); }; // a phone's address bar coming and going is not a new size

  /* ---- the visitor's hand ---- */
  let last = null, mid = null, run = 0; const point = e => { const [x, y] = St.world(e.clientX, e.clientY), p = R.ptr; if (!S.calm) p.on = true; p.x = x; p.y = y; p.still = 0; if (St.trail && !S.calm && !St.asleep && R.strokes.length < 14) { const d = last ? Math.hypot(x - last[0], y - last[1]) : 9; if (d < .7 && d > .002) { const m = [(last[0] + x) / 2, (last[1] + y) / 2], r = St.trail * (S.tall ? 1.15 : 1); R.curve(mid || last, last, m, r, St.ink); mid = m; run += d; if (run > 1.1 && St.ink > 1 && L.fogTo > .5) { run = Math.random() * .5; R.drip(x, y - r * .8); } } else if (d >= .7) mid = null; } last = [x, y]; };
  addEventListener('pointermove', point, { passive: true });
  addEventListener('pointerdown', e => { last = mid = null; point(e); R.ptr.down = true; if (!St.asleep && !S.calm && !(e.target.closest && e.target.closest('input,textarea,label'))) R.tap(R.ptr.x, R.ptr.y, .8); }, { passive: true });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { R.ptr.down = false; last = mid = null; if (e.pointerType !== 'mouse') R.ptr.still = Math.max(R.ptr.still, 11.5); }, { passive: true });
  root.addEventListener('pointerleave', () => { R.ptr.on = false; last = mid = null; });

  /* ---- the clock: every frame of a fast screen while something is happening, every other one while you only look ---- */
  let run_ = false, seen = 0, beat = 16, frames = 0, late = 0, owed = 0, skip = false, y0 = 0, move = 0, carry = 0;
  function tick(ts) {
    if (!run_) return; const raw = (ts - seen) / 1000 || .016; seen = ts; if (raw < .05) beat += (raw * 1000 - beat) * .04;
    const dt = clamp(raw, .001, .05); for (const h of hooks) h(dt, ts);
    if (scrollY !== y0 || R.ptr.still < .6) move = ts; const vy = Math.abs(scrollY - y0) > S.H ? 0 : (scrollY - y0) / S.H * 2 / dt; y0 = scrollY; R.vy += (clamp(vy, -9, 9) - R.vy) * (1 - Math.exp(-dt * 7)); carry += dt; const fast = beat < 11, rest = fast && ts - move > 900;
    if (G && !G.lost && S.live && !St.asleep && !(rest && (skip = !skip))) { if (S.calm) R.snap(); else R.step(carry); lightStep(carry); showCuts(); G.draw(R, L, Math.min(carry, .05)); carry = 0; } else if (St.asleep) carry = 0;
    // if frames keep coming late, the sheet is drawn a little coarser: nobody sees that through frosted glass, everybody feels a late frame
    if (!S.calm && !St.asleep && !document.hidden && ++frames > 90) { late = late * .97 + (raw * 1000 > Math.max(beat * 1.7, 12.5) ? .03 : 0); if (late > .30 && G && G.q > .62) { G.quality(G.q > .85 ? .8 : .62); again(); late = 0; frames = 0; } }
    if (document.hidden || (S.calm && --owed <= 0)) { run_ = false; return; } requestAnimationFrame(tick); }
  St.wake = () => { owed = 4; if (run_ || document.hidden) return; run_ = true; seen = performance.now(); requestAnimationFrame(tick); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { St.wake(); St.onback && St.onback(); } }); St.stop = () => { run_ = false; };
  // the browser leaves a live canvas out of the picture it takes of the page you are leaving, so it gets a still of the glass instead
  let still = null; const lift = () => { if (still) { still.remove(); still = null; } };
  addEventListener('pageswap', e => { if (!e.viewTransition || !G || G.lost || !S.live || St.asleep) return; lift(); G.draw(R, L, .001); still = document.createElement('canvas'); still.width = canvas.width; still.height = canvas.height; still.getContext('2d', { alpha: false }).drawImage(canvas, 0, 0); still.style.cssText = `position:fixed;inset:0;width:100vw;height:100lvh;pointer-events:none;z-index:${getComputedStyle(canvas).zIndex}`; canvas.after(still); });
  addEventListener('pageshow', lift);

  /* ---- begin: the words are there at once, the person follows ---- */
  St.open = async () => {
    was = [innerWidth, innerHeight]; addEventListener('resize', resized); if (!G) root.classList.add('nogl'); St.size(); if (!G) { St.wake(); return false; }
    G.onlost = () => { S.live = false; St.size(); St.tone(); };
    try { const [data, skin] = await Promise.all([loadPerson('/assets/person/'), image('/assets/person/hand.webp').catch(() => null)]); if (!G.person(data, skin)) throw 0; R.load(data); } catch (e) { console.error('the glass stays still:', e); root.classList.add('nogl'); St.size(); return false; }
    S.live = true; St.size(); return true; };
  St.image = image; return St;
}
/* A line drawn by hand, as points: M, L and C only, in a box one high with y running upwards. */
export const pen = d => d.split('|').map(s => { const n = s.match(/[MLC]|-?\d*\.?\d+/g), out = []; let c = '', i = 0, p = [0, 0]; const num = () => +n[i++]; while (i < n.length) { if (/[MLC]/.test(n[i])) c = n[i++]; if (c === 'C') { const a = [num(), num()], b = [num(), num()], e = [num(), num()]; for (let t = 1; t <= 14; t++) { const u = t / 14, v = 1 - u; out.push([0, 1].map(k => v * v * v * p[k] + 3 * v * v * u * a[k] + 3 * v * u * u * b[k] + u * u * u * e[k])); } p = e; } else { const e = [num(), num()]; if (c === 'L') { const k = Math.max(1, Math.round(Math.hypot(e[0] - p[0], e[1] - p[1]) / .12)); for (let t = 1; t <= k; t++) out.push([mix(p[0], e[0], t / k), mix(p[1], e[1], t / k)]); } else out.push(e); p = e; } } return out; });
