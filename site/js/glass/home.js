/* The home: what the person does as you scroll. Each section of the page is a scene. A scene says where they stand, what the light
   is and how misted the glass is, and moves things from the scroll position. Nothing here runs on a timer you have to wait for. */
import { S, $, $$, root, clamp, mix, ss, wait, pen } from './stage.js';
import { WORK, ORDER } from './work.js';
import { wash } from './wash.js';
const N = ORDER.length, SEG = () => (S.tall ? .58 : .66) * S.H;
const DIGIT = ['M.30,.78 L.52,.95 L.52,.05', 'M.22,.72 C.24,.98 .78,1.0 .76,.70 C.74,.48 .40,.30 .20,.06 L.80,.06', 'M.24,.82 C.34,1.02 .74,.98 .72,.74 C.70,.56 .52,.52 .44,.52 C.58,.52 .80,.46 .78,.26 C.76,-.02 .32,-.02 .20,.18', 'M.62,.96 C.50,.72 .34,.52 .16,.34 L.84,.34 | M.64,.60 L.64,.03', 'M.74,.95 L.34,.95 L.28,.56 C.44,.68 .80,.64 .78,.34 C.76,.00 .36,-.02 .20,.16'].map(pen);
const HI = pen('M.06,.95 L.06,.08 | M.06,.52 L.42,.52 | M.42,.95 L.42,.08 | M.70,.56 L.70,.08 | M.70,.80 L.705,.79');
const SMILE = pen('M.30,.70 L.31,.60 | M.70,.70 L.71,.60 | M.14,.40 C.26,.06 .74,.06 .88,.42');
const TILT = .9; // a finger that points at a line comes to it from the side, so the hand is never on the words
const BZ = -.070; // how far behind the glass a board is held: a finger's thickness

export function makeHome(St, lenis) {
  const { R, G, L } = St, B = R.board, scenes = $$('[data-scene]').map(el => ({ el, id: el.dataset.scene, top: 0, h: 1 })), by = Object.fromEntries(scenes.map(s => [s.id, s]));
  const A = { now: null, busy: false }, put = (s, v) => { s.x = s.t = v; s.v = 0; }, X = f => R.X * f, tall = () => S.tall, plain = () => !root.classList.contains('cuts');
  const clear = () => { R.free(); R.hush('how'); R.hush('hi'); R.puff.k.t = 0; R.mode = 'follow'; R.near = null; R.rest = null; R.look = null; R.reach = .55; R.lift = tall() ? .40 * R.H : .215; R.prints = .55; St.ink = .5; L.footTo = 0; R.follow = true; };
  const stand = (x, xt, drop = 0, dropT = -.27) => { R.stand = tall() ? xt : X(x); R.drop = tall() ? dropT * R.H : drop; R.rest = tall() && dropT < -.3 ? { x: .56, y: -1.30 * R.H } : null; R.follow = !R.rest; R.min = tall() ? -R.X + .24 : Math.min(.02, R.stand - .72); R.low = tall() ? -.62 * R.H : -.72; };
  const cutK = (id, k) => { for (const c of St.cuts) if (by[id].el.contains(c.el)) c.k = k; };

  /* ---- what they hold: one board. it never leaves their hands while you change your mind, the picture slides inside it ---- */
  const H = { own: '', want: null, have: null, from: null, dir: 1, u: { x: 0, v: 0 }, t: 0 };
  const hold = (own, r) => { if (H.own !== own || !B.on) { H.own = own; H.have = null; B.on = true; B.a = B.b = null; B.slide = 0; B.r = .010; put(B.o, 1); } B.w = r.w; B.h = r.h; };
  const spot = () => { const w = tall() ? R.X * .60 : Math.min(.70, (R.X - .30 - .06) / 2 * .98); return tall() ? { x: 0, y: -.30 * R.H, w, h: w * .625 } : { x: Math.min(R.stand, R.X - w - .24), y: -.13, w, h: w * .625 }; };
  A.peek = id => { clearTimeout(H.t); if (id) St.need(WORK[id].shot); H.t = setTimeout(() => { H.want = id; }, H.have || H.want ? 110 : 0); St.wake(); };
  A.unpeek = (now = 0) => { clearTimeout(H.t); H.t = setTimeout(() => { H.want = null; }, now || 380); };
  function peekStep(dt) {
    if (H.own !== 'peek' && !H.want) return false; if (A.now === by.work && !plain()) { H.want = null; return false; } const p = spot();
    if (H.want) { const t = St.tex(WORK[H.want].shot); if (H.own !== 'peek') { if (!t) return false; hold('peek', p); H.have = H.want; H.from = null; B.a = B.b = t; H.u.x = 0; clear(); if (!tall()) R.lift = .05; put(B.x, p.x); put(B.y, -R.H - p.h - .3); put(B.z, -.55); put(B.k, 1); put(B.roll, 0); R.pace(B, 1.25); R.mode = 'hold'; }
      else if (H.want !== H.have && t && !H.from) { H.dir = WORK[H.want].i > WORK[H.have].i ? 1 : -1; H.from = H.have; H.have = H.want; H.u.x = 0; H.u.v = 0; H.pic = t; }
      if (H.from) { const w = 6.2832 * 1.55; H.u.v += (w * w * (1 - H.u.x) - 2 * w * H.u.v) * dt; H.u.x += H.u.v * dt; const o = St.tex(WORK[H.from].shot) || B.a; if (H.dir > 0) { B.a = o; B.b = H.pic; B.slide = H.u.x; } else { B.a = H.pic; B.b = o; B.slide = 1 - H.u.x; } if (H.u.x > .996) { H.from = null; B.a = B.b = H.pic; B.slide = 0; } }
      B.x.t = p.x; B.y.t = B.home = p.y; B.z.t = BZ; B.k.t = 1; B.roll.t = R.ptr.on ? clamp((R.ptr.y - p.y) * .016, -.014, .014) : 0; B.w = p.w; B.h = p.h; R.mode = 'hold'; R.guide = null; return true; }
    B.home = p.y; B.y.t = -R.H - p.h - .4; B.z.t = -.5; if (B.y.x < -R.H - p.h - .02) { B.on = false; H.own = ''; H.have = null; clear(); A.now && A.now.set && A.now.set(); return false; } return true; }

  /* ---- a link you point at: their finger comes to it from the other side ---- */
  const F = { el: null, t: 0 }; $$('[data-touch]').forEach(el => { el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { F.el = el; F.t = R.t; F.felt = null; } }); el.addEventListener('pointerleave', () => { if (F.el === el) F.el = null; }); el.addEventListener('focus', () => { if (el.matches(':focus-visible')) F.el = el; }); el.addEventListener('blur', () => { if (F.el === el) F.el = null; }); });
  function reachStep() { const el = F.el; if (!el || S.calm || !S.live || R.mode !== 'follow' || R.pen || R.t - F.t < .07) return false; const b = St.rect(el.getBoundingClientRect()); if (!el.isConnected || b.x < -R.X * .55) return false; const side = ss(R.X - .62, R.X - .16, b.x); R.guide = { x: b.x - side * b.w * .35, y: b.y - b.h - .012, kind: 'point', free: true, z: null, f: 2.1, wide: 1.5, slide: true, mine: true, tilt: side > .3 ? -.42 : null }; R.look = { x: b.x, y: b.y }; const a = R.arms[R.active]; if (F.felt !== el && a.land && a.z.x > -.022) { F.felt = el; R.tap(b.x, b.y - b.h * .5, .34); el.animate([{ scale: 1 }, { scale: .962, offset: .28 }, { scale: 1.012, offset: .66 }, { scale: 1 }], { duration: 560, easing: 'ease-out' }); } return true; }

  /* ---- words under the mist that a palm wipes clear. row by row: lifted and brought back to the next line, or down and back the other way (zig) ---- */
  const wiper = (el, zig = false) => ({ el, rows: [], from: [], read: [], next: .3, w: null, fill: false, words: null,
    meas() { if (St.cutting === !!this.words) { const t = el.textContent; if (St.cutting) { el.textContent = t; this.words = null; } else { el.innerHTML = t.split(' ').map(w => `<span>${w}</span>`).join(' '); this.words = $$('span', el); } } const y0 = (el.closest('.stick') || el.closest('[data-scene]')).getBoundingClientRect().top, g = document.createRange(), rows = this.rows = [], tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; while ((n = tw.nextNode())) for (let i = 0; i < n.length; i++) { g.setStart(n, i); g.setEnd(n, i + 1); const b = g.getBoundingClientRect(); if (!b.width) continue; const r = rows[rows.length - 1]; if (!r || Math.abs(r.top - (b.top - y0)) > 6) rows.push({ left: b.left, right: b.right, top: b.top - y0, bottom: b.bottom - y0 }); else r.right = b.right; }
      let a = 0, s = 0; for (const r of rows) s += r.right - r.left; this.sum = s; this.gap = zig ? (rows[1] ? rows[1].top - rows[0].top : 0) : s / rows.length * .24; s = 0; this.from = []; this.read = []; for (const r of rows) { this.from.push(a); this.read.push(s); s += r.right - r.left; a += r.right - r.left + this.gap; } this.all = a - this.gap; },
    path(D) { D = clamp(D, 0, this.all); let i = this.rows.length - 1; while (i > 0 && D < this.from[i]) i--; const r = this.rows[i], w = r.right - r.left, k = D - this.from[i], y = (r.top + r.bottom) / 2, back = zig && i % 2 === 1; if (k <= w) return { i, r, w, back, up: 0, x: back ? r.right - k : r.left + k, y, read: this.read[i] + k };
      const u = (k - w) / this.gap, e = u * u * (3 - 2 * u), t = this.rows[i + 1]; return { i, r, w, back, gap: true, up: zig ? 0 : Math.sin(Math.PI * u), x: mix(back ? r.left : r.right, zig && !back ? t.right : t.left, e), y: mix(y, (t.top + t.bottom) / 2, e), read: this.read[i] + w }; },
    spot(D, off) { const p = this.path(D), [x, y] = St.world(p.x, p.y + off); return [x, y - .015 + Math.sin(D * .017) * .014, p]; },
    // what the palm has gone over between two points of its way. the water it pushes down gathers, and now and then a drop of it runs
    clean(a, b, off) { const cuts_ = [a]; this.rows.forEach((r, i) => { for (const c of [this.from[i], this.from[i] + r.right - r.left]) if (c > a && c < b) cuts_.push(c); }); cuts_.push(b); for (let i = 1; i < cuts_.length; i++) { const u = cuts_[i - 1], v = cuts_[i]; if (v - u < .01) continue; const m = this.path((u + v) / 2); if (m.gap && !zig) continue; const h = Math.max(.142, (m.r.bottom - m.r.top) / S.H * R.H * 1.15), n = Math.ceil((v - u) / 150); let p = this.spot(u + .001, off); for (let j = 1; j <= n; j++) { const q = this.spot(mix(u, v, j / n) - .001, off); R.strokes.push([p[0], p[1], q[0], q[1], h, 3.25]); R.dry([Math.min(p[0], q[0]) - .1, p[1] - h * .6, Math.max(p[0], q[0]) + .1, p[1] + h * 1.3]); p = q; }
        this.next -= (v - u) / S.H * 2 * R.H; if (this.next < 0 && !S.calm && !this.fill && !zig) { this.next = .28 + Math.random() * .42; R.drip(p[0] + (Math.random() - .5) * .08, p[1] - h * .60); } } },
    // the words appear where the glass has really been wiped, so the hand decides, and it is never far behind
    run(D, off, live) { let W = this.w ?? D; if (!live) W = D; else { const p = this.path(D), a = R.arms[0], [, wy] = St.world(0, p.y + off), px = (a.x.x / R.X * .5 + .5) * S.W, there = !p.gap && a.up.x > .8 && a.z.x > -.05 && Math.abs(a.y.x - wy) < .13; W = D < W ? D : Math.max(W, there ? Math.min(D, this.from[p.i] + clamp(p.back ? p.r.right - px : px - p.r.left, 0, p.w)) : 0, p.gap ? D : 0, D - .30 / R.H * S.H / 2); if (this.fill) { this.clean(0, W, off); this.fill = false; } else if (W > this.w) this.clean(this.w ?? 0, W, off); } this.w = W; this.show(this.path(W).read / this.sum); },
    show(f) { for (const c of St.cuts) if (c.el === el) c.read = f - .024 + .06 * ss(.975, 1, f); if (this.words) this.words.forEach((w, i) => { const on = f * this.words.length > i + .2 || f >= 1; if (on !== w._on) { w._on = on; w.classList.toggle('on', on); } }); },
    guide(D, off, f) { const [x, y, p] = this.spot(D, off); return { x, y: Math.max(-R.H * .8, y), kind: 'palm', free: true, slide: true, own: true, f, arm: 0, wide: tall() ? .5 : 1.35, z: p.up > .04 ? -.02 - .11 * p.up : null }; } });

  /* ================= the scenes ================= */
  /* hello: the pane is misted over. they come up to it, wipe your first line clear, and follow you. leave them alone and they tap, breathe on it and write to you */
  Object.assign(by.hello, {
    wipe: wiper($('.hello h1'), true), o: null, gone: 9,
    // the opening. it can be read from the first moment, and the moment you do something it hurries
    begin() { this.o = { t: 0 }; for (const w of W) if (w.hello) w.p = -1; this.gone = 0; this.wipe.w = 0; this.wipe.show(0); L.fog = L.fogTo = .90; put(R.pos.x, tall() ? .1 : -.25); R.enter(true); },
    plain() { this.wipe.show(1); for (const c of St.cuts) if (c.el === this.wipe.el) c.read = 9; },
    set() { clear(); stand(.50, .10, 0, -.48); if (tall()) { R.rest = { x: R.X - .26, y: -.40 * R.H }; R.follow = true; } St.light('day'); }, enter() { this.set(); this.said = 0; this.quiet = 0; },
    tick(dt, y) { const p = clamp(y / S.H, 0, 1), o = this.o, held = H.own === 'peek' || H.want; L.footTo = tall() ? 1 : 0; L.footH = .30 + p * 1.15; cutK('hello', 1 - ss(.45, .95, p)); this.gone += dt;
      if (o) { o.t += dt * (y > 30 || held || F.el ? 3 : 1); const W = this.wipe, secs = W.all / (2.7 / R.H * S.H / 2), k = clamp((o.t - .95) / secs, 0, 1), D = mix(k, k * k * (3 - 2 * k), .5) * W.all; St.fog(.90, 60); L.footTo = 0; W.run(D, -y, !held); if (!held) R.guide = W.guide(D, -y, 4.6); if (k < 1) return; this.o = null; this.plain(); R.guide = null; this.quiet = 0; }
      St.fog(mix(tall() ? .20 : .10, .86, ss(.25, .95, p)), 4.5);
      this.quiet = R.ptr.still > 1 && p < .1 && H.own !== 'peek' && !F.el ? this.quiet + dt : 0;
      if (this.quiet > 7 && this.said < 3 && !S.calm) { this.quiet = -9; this.said++; const x = tall() ? .1 : R.stand - .06, yy = tall() ? -.20 * R.H : -.36; R.knock(x, yy, 2); R.at(2.3, () => { if (A.now === this && H.own !== 'peek') { R.mist(x, yy, .56, .95); R.write(HI, { x, y: yy, size: .42, mid: .4, r: .034, pace: 1.7, arm: 1, wide: .14, hold: 1.0, done: () => R.at(2.6, () => { R.puff.k.t = 0; }, 'puff') }); } }, 'hi'); }
      if (R.ptr.still < .2 && this.quiet <= 0 && R.puff.k.t > 0 && !R.pen) R.puff.k.t = 0; },
    leave() { R.hush('hi'); R.puff.k.t = 0; R.dry(); } });

  /* the sentence: the words are there under thick mist, and a palm clears them line by line */
  const said = wiper($('.wipe')); Object.assign(by.line, {
    set() { clear(); if (tall()) stand(0, .06, 0, -.55); else stand(.62, 0); R.prints = .25; St.ink = .9; St.light('day'); }, enter() { this.set(); said.fill = true; }, leave() { R.free(); R.dry(); },
    tick(dt, y) {
      if (!said.rows.length) return; const end = this.h - S.H, q = (y - this.top) / Math.max(1, end), off = y < this.top ? this.top - y : Math.min(0, this.top + end - y), d = clamp((q - .01) / .85, 0, 1) * said.all, was = this.d ?? d;
      const D = this.d = was + (d - was) * (S.calm ? 1 : 1 - Math.exp(-dt * 13)), now = A.now === this && H.own !== 'peek'; this.rev = d < was - 3 ? .5 : Math.max(0, (this.rev || 0) - dt);
      St.fog(mix(.86, .30, ss(.92, 1, q)), q > .93 ? 2.2 : d < 1 ? .35 : this.rev > 0 ? 2.5 : 40); // it stays clear behind the hand while you read, and closes over again when you go back
      cutK('line', ss(this.top - S.H * .8, this.top - S.H * .25, y) * (1 - ss(.985, 1.0, (y - this.top) / this.h + S.H * .32 / this.h)));
      said.run(D, off, now && !S.calm); if (!now) return; if (q < .94 && !S.calm) R.guide = said.guide(D, off, 4.2); else if (R.guide && !R.pen) R.guide = null; } });

  /* the work: one board in their hands. your scroll slides them all through it, and the room takes each one's colours */
  const work = by.work, projs = $$('.proj'), names = $$('.names a'), slot = $('.slot');
  Object.assign(work, {
    s: 0, at: -1, over: false, y(i) { return plain() ? projs[i].getBoundingClientRect().top + scrollY - 80 : this.top + i * SEG() + 1; },
    set() { clear(); if (!tall()) stand(.36, 0); else stand(0, 0); if (plain()) { St.light('day'); St.fog(.4); return; } R.mode = 'hold'; }, enter() { this.set(); this.at = -1; }, leave() { this.at = -1; },
    board(y, dt) { // it belongs to the scroll: it rises with the page, stays while they all go through it, and leaves with it
      if (plain()) return false; const l = y - this.top, end = this.h - S.H; if (l < -S.H * 1.05 || l > end + S.H * 1.05 || H.own === 'peek') { if (H.own === 'work') { B.on = false; H.own = ''; } return false; } const sl = R.slot; hold('work', sl);
      const raw = clamp(l / SEG(), 0, N - 1), f = Math.min(Math.floor(raw), N - 2), t = raw - f, s = this.s = f + mix(t, t * t * t * (t * (t * 6 - 15) + 10), .80), i = Math.min(Math.floor(s), N - 1), j = Math.min(i + 1, N - 1), ex = (l < 0 ? l : Math.max(0, l - end)) / S.H * 2 * R.H; this.ex = ex;
      B.a = St.tex(WORK[ORDER[i]].shot) || this.lastA || null; B.b = St.tex(WORK[ORDER[j]].shot) || B.a; this.lastA = B.a; B.slide = s - i; B.o.t = B.a ? 1 : 0;
      const v = clamp((s - (this.ps ?? s)) / Math.max(dt, .008), -4, 4); this.ps = s; this.v = (this.v || 0) + (v - (this.v || 0)) * (1 - Math.exp(-dt * 8)); this.near = (this.near || 0) + ((this.over && !S.calm ? 1 : 0) - (this.near || 0)) * (1 - Math.exp(-dt * 7));
      put(B.x, sl.x); put(B.y, sl.y + ex + clamp(this.v * .010, -.022, .022)); put(B.z, BZ - .5 * ss(.35, 1.6, Math.abs(ex))); put(B.k, 1 + this.near * .016); B.home = sl.y; B.roll.t = clamp(this.v * -.0035, -.012, .012) + (this.over ? clamp((R.ptr.x - sl.x) * -.012, -.010, .010) : 0); return true; },
    tick(dt, y) { if (plain() || H.own === 'peek') return; const s = this.s, n = clamp(Math.round(s), 0, N - 1); R.mode = 'hold'; St.fog(0, 2);
      if (n !== this.at) { this.at = n; const w = WORK[ORDER[n]]; St.light(w.id); slot.href = w.page; slot.setAttribute('aria-label', `Open ${w.name}`); names.forEach((a, i) => (i === n ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'))); const a = names[n], u = a.closest('ul'); if (u.scrollWidth > u.clientWidth + 2) u.scrollTo({ left: a.parentNode.offsetLeft - u.clientWidth / 2 + a.offsetWidth / 2, behavior: 'smooth' }); for (const k of [1, -1, 2]) if (ORDER[n + k]) St.need(WORK[ORDER[n + k]].shot); } },
    run() { const s = this.s, i = Math.min(Math.floor(s), N - 2), t = s - i, a = names[i]._x, b = names[i + 1]._x; if (!a) return; line.style.setProperty('--l', mix(a[0], b[0], t * t * (3 - 2 * t) * t).toFixed(1)); line.style.setProperty('--r', mix(a[1], b[1], 1 - Math.pow(1 - t, 3)).toFixed(1)); },
    text() { this.run(); const s = this.s, e = clamp(1 - Math.abs(this.ex) * (tall() ? 2.6 : .9), 0, 1); projs.forEach((el, i) => { const u = i - s, d = Math.abs(u), o = d > .5 ? 0 : (1 - ss(.12, .46, d)) * e; if (o === el._o && u === el._u) return; el._o = o; el._u = u; el.style.opacity = o.toFixed(3); el.style.transform = `translate3d(0,calc(${tall() ? '0%' : '-52%'} + ${(u * S.H * (tall() ? .03 : .30) - this.ex * S.H * .5 / R.H).toFixed(1)}px),0)`; const v = o > .02; if (v !== el._v) { el._v = v; el.style.visibility = v ? 'visible' : 'hidden'; } }); $('.names').style.opacity = (e * ss(.35, .85, L.dark)).toFixed(2); /* the names only stand on a dark room */ } });
  const line = Object.assign(document.createElement('li'), { className: 'run' }); line.setAttribute('aria-hidden', 'true'); $('.names ul').append(line);
  slot.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') work.over = true; }); slot.addEventListener('pointerleave', () => { work.over = false; });

  /* what I do: a finger beside the line you are reading */
  const svc = $$('.svc'), nearest = (els, y, f) => { let k = 0, best = 1e9; els.forEach((el, i) => { const d = Math.abs(el._top + el._h / 2 - y - S.H * f); if (d < best) { best = d; k = i; } }); return k; };
  Object.assign(by.services, {
    k: -1, hov: -1, set() { clear(); stand(S.A < 1.5 ? .80 : .60, .02, -.04, -.55); /* on a narrow window they step aside, off the list */ this.k = -1; St.light('day'); }, enter() { this.set(); }, leave() { R.free(); R.look = null; svc.forEach(e => e.classList.remove('on')); this.k = -1; },
    tick(dt, y) { St.fog(tall() ? .82 : .16, 3); const k = this.hov >= 0 ? this.hov : nearest(svc, y, tall() ? .34 : .48); if (k !== this.k) { this.k = k; svc.forEach((el, i) => el.classList.toggle('on', i === k)); } if (H.own === 'peek' || F.el) return; if (tall()) { R.guide = null; return; }
      const el = svc[k], [wx] = St.world(el._right, 0), [, wy] = St.world(0, el._mid - y); R.guide = { x: Math.min(wx + .05, R.stand - .12), y: clamp(wy, -.62, .66), kind: 'point', free: true, arm: 0, f: 1.7, wide: S.A < 1.5 ? .12 : .4, slide: true, tilt: TILT }; R.look = R.ptr.on && R.ptr.still < 5 ? { x: R.ptr.x, y: R.ptr.y } : { x: wx - .5, y: wy }; } });
  svc.forEach((el, i) => { el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') by.services.hov = i; }); el.addEventListener('pointerleave', () => { by.services.hov = -1; }); });

  /* the studio: one person, both palms on the glass */
  const duo = $('.duo'), sth = $('#st-h');
  Object.assign(by.studio, {
    part: -1, set() { this.part = -1; }, enter() { this.part = -1; }, leave() { this.part = -1; },
    tick(dt, y) { const l = (y - this.top) / S.H, e = duo.offsetHeight / S.H - 1, p = l < e + .42 ? 0 : 1; if (p !== this.part) { if (H.own === 'peek') return; this.part = p; clear(); if (p) stand(.52, .02, 0, -.52); else { stand(0, 0, -.01, .10); R.mode = 'both'; R.near = -.58; } St.light('day'); }
      // the mist climbs with the words as they leave, so they never cross a face, and clears once they have gone
      const up = clamp(l - e, 0, 1); St.fog(p ? (tall() ? .74 : .10) : 0, 3); L.footH = (tall() ? .52 : .50) + up * 1.15; L.footTo = up < .80 ? 1 : 0; if (!p) { const w = tall() ? R.X - .26 : Math.min(1.04, R.X - .34), h = tall() ? .16 * R.H : .22; R.palms = [{ x: -w, y: h }, { x: w, y: h + .015 }]; } } });

  /* how I work: they write the number of the one you are reading */
  const pats = $$('.pat');
  Object.assign(by.how, {
    k: -1, set() { clear(); stand(.50, .30, 0, -.36); this.k = -1; St.light('day'); }, enter() { this.set(); }, leave() { R.hush('how'); R.free(); R.dry(); this.k = -1; pats.forEach(e => e.classList.remove('on')); },
    tick(dt, y) { const v = Math.abs(y - (this.y ?? y)) / Math.max(dt, .008); this.y = y; this.v = (this.v || 0) + (v - (this.v || 0)) * (1 - Math.exp(-dt * 8)); // the faster you read, the faster they write
      const out = start.top - y < S.H * (tall() ? .98 : .74); let k = nearest(pats, y, .60); if (tall()) { k = 0; pats.forEach((el, i) => { const m = (el._mid - y) / S.H; if (m < .57) k = i; const o = ss(.68, .54, m).toFixed(2); if (o !== el._o) { el._o = o; el.style.opacity = o; } }); }
      if (out) { if (!this.out) { this.out = true; this.k = -1; R.hush('how'); R.free(); R.dry(); this.wipe = .5; R.guide = { x: tall() ? .52 : Math.min(R.stand + .62, R.X - .30), y: tall() ? -1.35 * R.H : -.10, kind: 'palm', arm: 1, free: true, wide: .3 }; } } else if ((this.out = false) || (k !== this.k && H.own !== 'peek')) { const q = clamp((this.v - 120) / 420, 0, 1); this.k = k; pats.forEach((el, i) => el.classList.toggle('on', i === k)); R.hush('how'); R.free(); R.dry(); this.wipe = mix(.34, .22, q); const rest = () => { R.guide = { x: tall() ? .52 : Math.min(R.stand + .62, R.X - .30), y: tall() ? -1.35 * R.H : -.10, kind: 'palm', arm: 1, free: true, wide: .3 }; }; rest(); if (!S.calm) R.at(mix(.42, .10, q), () => R.write(DIGIT[k], { x: R.stand - .10, wide: .10, y: tall() ? -.62 * R.H : -.20, size: tall() ? .60 : .80, r: tall() ? .036 : .046, pace: mix(2.4, 8, q), quick: q, arm: 1, hold: .12, drips: true, done: rest }), 'how'); }
      this.wipe = Math.max(0, (this.wipe || 0) - dt); St.fog(tall() ? .84 : .82, this.wipe > 0 ? .10 : 26); R.look = null; } });

  /* start a project: the questions are on the glass, and they point at the one you are answering */
  const start = Object.assign(by.start, {
    state: 'fill', set() { clear(); stand(.60, .1, 0, -.6); St.light('day'); }, enter() { this.set(); this.age = 0; }, leave() { R.hush('point'); R.free(); R.look = null; },
    tick(dt, y) { this.age = (this.age || 0) + dt; St.fog(tall() ? .78 : .52, this.age < .4 ? .12 : this.age < 1.6 ? .45 : 14); if (H.own === 'peek' || F.el || R.pen || this.state === 'said') return; const f = document.activeElement, on = f && f.closest && f.closest('.brief') && f.matches('textarea,input') && !tall(); if (on) { const b = St.rect((f.closest('.fld') || f.closest('fieldset')).getBoundingClientRect()); R.guide = { x: Math.min(b.x + b.w + .09, R.X - .5), y: b.y - b.h * .4, kind: 'point', arm: 0, free: true, f: 1.9, wide: .3, slide: true, tilt: TILT }; R.look = { x: b.x, y: b.y }; } else if (R.guide && !R.pen) { R.guide = null; R.look = null; } },
    // something is missing: they tap the glass beside it
    point(el) { if (S.calm || tall() || !S.live) return; const b = St.rect(el.getBoundingClientRect()); R.hush('point'); for (const t of [.5, .82]) R.at(t, () => R.tap(Math.min(b.x + b.w + .09, R.X - .5), b.y - b.h * .4, .5), 'point'); },
    nod(n) { if (S.live && !S.calm) R.nod(n); },
    async sent() { if (S.calm || !S.live) return; this.state = 'said'; R.thumb(tall() ? .3 : R.stand - .50, tall() ? -.1 * R.H : .06, 2.4); R.at(2.5, () => { this.state = 'done'; }, 'got'); await wait(380); } });

  /* the end: the light that is really there, the name of the studio clear through the mist, and a pane to draw on */
  const delhi = () => new Date(Date.now() + 5.5 * 36e5); A.delhi = delhi;
  Object.assign(by.end, {
    set() { clear(); stand(.10, .0, -.02, -.12); St.ink = 1.1; R.rest = tall() ? { x: R.X - .28, y: -.42 * R.H } : { x: Math.min(R.stand + .56, R.X - .74), y: .10 }; St.light(this.sky()); }, sky() { const h = delhi().getUTCHours(); return h >= 5 && h < 7 ? 'dawn' : h >= 7 && h < 17 ? 'day' : h >= 17 && h < 19 ? 'dusk' : 'night'; },
    enter() { this.set(); this.age = 0; this.did = 0; this.ink = 0; this.box = null; this.waved = false; }, leave() { R.free(); R.dry(); R.look = null; },
    tick(dt, y) { const e = clamp((y - this.top) / Math.max(1, this.h - S.H), 0, 1); this.age = (this.age || 0) + dt; St.fog(.70 - (tall() ? 0 : .14) * L.dark, this.age < 1.4 ? .45 : 22); this.seen = Math.max(this.seen || 0, ss(.30, .96, e)); this.sm = (this.sm || 0) + (this.seen - (this.sm || 0)) * (1 - Math.exp(-dt * 4)); for (const c of St.cuts) if (this.el.contains(c.el)) c.read = S.calm || this.sm > .995 ? 1.2 : mix(-.02, 1.03, this.sm) - 4; cutK('end', ss(-.4, .3, (y - this.top) / S.H + .4)); R.reach = 1.1; R.min = -R.X + .2; if (!this.waved && !S.calm && e > .9) { this.waved = true; tall() ? R.wave(R.X - .30, -.30 * R.H, 2.2) : R.wave(R.rest.x, .16, 2.4); }
      const moving = R.ptr.on && R.ptr.still < .12; if (R.ptr.still > 2.4) { this.ink = 0; this.box = null; } if (moving && this.px != null) { this.ink += Math.hypot(R.ptr.x - this.px, R.ptr.y - this.py); const b = this.box = this.box || [9, 9, -9, -9]; b[0] = Math.min(b[0], R.ptr.x); b[1] = Math.min(b[1], R.ptr.y); b[2] = Math.max(b[2], R.ptr.x); b[3] = Math.max(b[3], R.ptr.y); } this.px = R.ptr.x; this.py = R.ptr.y;
      // draw a circle and they put a smile in it
      const b = this.box, w = b ? b[2] - b[0] : 0, h = b ? b[3] - b[1] : 0, ring = Math.min(w, h) > .30 && Math.max(w, h) < 1.35 && this.ink > (w + h) * 1.3 && this.ink < (w + h) * 3.4; if (ring && this.ink > .9 && R.ptr.still > .6 && R.ptr.still < 2 && !R.pen && this.did < 4 && !S.calm) { this.ink = 0; this.box = null; this.did++; const k = clamp(Math.min(w, h) * .56, .18, .56); R.write(SMILE, { x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2, size: k, r: clamp(k * .072, .018, .036), pace: 1.7, hold: .6 }); } } });

  /* ---- words come out of the mist as you scroll to them, line after line, and go back into it if you go back ---- */
  const W = S.calm ? [] : $$('.h-l,.ask,.lab,[data-r],.duo h2,.pat h3,.pat p,.brief legend,.fld>span,.e-t .t-lead,.e-n').map(el => ({ el, p: -1, hello: !!el.closest('.hello') }));
  const washes = () => { const max = document.documentElement.scrollHeight - S.H, y = scrollY; for (const w of W) { const st = w.el.closest('.stick'), b = w.el.getBoundingClientRect(); if (!b.width) continue; const top = st ? st.parentNode.getBoundingClientRect().top + y + b.top - st.getBoundingClientRect().top : b.top + y; w.mask = wash(w.el); w.b = Math.min(top + b.height * .55 - S.H * .68, max - 6); w.a = Math.min(top - S.H * .95, w.b - S.H * .16); w.p2 = -1; w.on = null; } };
  const washStep = (dt, y) => { for (const w of W) { if (w.b == null) continue; const t = w.hello ? (by.hello.gone > (w.el.matches('.ask') ? 1.75 : 1.35) ? 1 : 0) : clamp((y - w.a) / (w.b - w.a), 0, 1), far = w.p >= 0 && (y < w.a - S.H || y > w.b + S.H * 2); w.p = w.p < 0 || far ? t : w.p + (t - w.p) * (1 - Math.exp(-dt * (w.hello ? 3.4 : 7))); if (Math.abs(t - w.p) < .002) w.p = t; if (w.p === w.p2) continue; const full = w.p >= 1, was = w.p2 >= 1 && w.p2 !== -1; w.p2 = w.p; if (full !== was || w.on == null) { w.on = full; w.el.style.maskImage = w.el.style.webkitMaskImage = full ? 'none' : w.mask; } if (!full) w.el.style.setProperty('--p', w.p.toFixed(4)); } };

  /* ---- they answer you. knock on the glass and they knock back, in your rhythm. shake your hand and they wave ---- */
  const T = { hits: [], x: 0, y: 0, dir: 0, from: 0, turns: [], rest: 0 };
  addEventListener('pointerdown', e => { if (S.calm || e.button || (e.target.closest && e.target.closest('a,button,input,textarea,label'))) return; if (T.hits.length && R.t - T.hits[T.hits.length - 1] > .75) T.hits = []; T.hits.push(R.t); [T.x, T.y] = St.world(e.clientX, e.clientY); });
  const free = () => S.live && !S.calm && R.mode === 'follow' && !R.pen && !(R.guide && R.guide.own) && H.own !== 'peek' && A.now !== by.how && A.now !== by.line && !by.hello.o, answer = dt => {
    T.rest = Math.max(0, T.rest - dt); const n = T.hits.length; if (n && R.t - T.hits[n - 1] > .55) { const beat = T.hits.slice(1).map((t, i) => clamp(t - T.hits[i], .15, .6)); T.hits = []; if (n > 1 && n < 8 && free()) R.knock(clamp(T.x, R.stand - .95, R.X - .16), clamp(T.y, -.62 * R.H, .62 * R.H), n, beat, T.x > R.stand ? 1 : 0); }
    const x = R.ptr.x, d = Math.sign(x - (T.px ?? x)); T.px = x; if (d && d !== T.dir) { if (Math.abs(x - T.from) > .10) T.turns.push(R.t); T.dir = d; T.from = x; } T.turns = T.turns.filter(t => R.t - t < 1.0); if (T.turns.length >= 5 && !T.rest && free() && !S.touch) { T.rest = 5; T.turns = []; R.wave(clamp(R.ptr.x + .12, R.stand - .8, R.X - .24), clamp(R.ptr.y, -.3, .5), 1.9); } };

  /* ================= the running of it ================= */
  A.layout = () => { const y = scrollY; if (!plain()) work.el.style.setProperty('--len', `${Math.round((N - 1) * SEG() + S.H)}px`); if (!plain()) { const b = slot.getBoundingClientRect(), st = $('.stick', work.el).getBoundingClientRect(); R.slot = St.rect({ left: b.left, right: b.right, top: b.top - st.top, bottom: b.bottom - st.top }); } const nu = $('.names ul').getBoundingClientRect(), nx = $('.names ul').scrollLeft; names.forEach(a => { const b = a.getBoundingClientRect(); a._x = b.width ? [b.left - nu.left + nx, b.right - nu.left + nx] : null; }); line.style.width = '0'; line.style.width = $('.names ul').scrollWidth + 'px'; said.meas(); { const w = by.hello.wipe; w.meas(); if (!by.hello.o && root.classList.contains('ready')) by.hello.plain(); } scenes.forEach(s => { const b = s.el.getBoundingClientRect(); s.top = b.top + y; s.h = b.height; }); [...svc, ...pats].forEach(el => { const b = el.getBoundingClientRect(); el._top = b.top + y; el._h = b.height; const t = $('h3', el).getBoundingClientRect(), g = document.createRange(); const wd = q => { if (!q) return 0; g.selectNodeContents(q); return Math.max(...[...g.getClientRects()].map(r => r.right)); }; el._right = Math.max(wd($('h3', el)), wd($('p', el)), ...$$('li', el).map(wd)); el._mid = t.top + t.height / 2 + y; }); washes(); const n = A.now; if (n) { n.set && n.set(); if (n === work) work.at = -1; } lenis && lenis.resize(); };
  A.tick = dt => { const y = scrollY, m = y + S.H * .5; let n = scenes[0]; for (const s of scenes) if (s.top <= m) n = s; const o = A.now;
    if (n !== o) { if (o) o.leave && o.leave(); A.now = n; if (H.own === 'peek' || H.want) { H.want = null; } n.enter(); root.dataset.at = n.id; A.onscene && A.onscene(n.id); }
    const pk = peekStep(dt); if (work.board(y, dt)) work.text(); n.tick(dt, y); washStep(dt, y); answer(dt); if (n !== by.line && Math.abs(y - by.line.top) < by.line.h + S.H) { const f = L.fogTo, l = L.life; by.line.tick(dt, y); L.fogTo = f; L.life = l; } if (n !== by.hello && y < S.H * 1.1) cutK('hello', 0); if (!pk) { const did = reachStep(); if (!did && R.guide && R.guide.mine) { R.guide = null; R.look = null; } } if (A.menu) { St.fog(.96); L.footTo = 0; } };
  /* go somewhere: near is a scroll. far, the glass mists over, and clears again on the new place */
  A.go = async (y, first) => { y = Math.round(clamp(y, 0, document.documentElement.scrollHeight - S.H)); if (A.busy) return; const far = Math.abs(y - scrollY), jump = () => (lenis ? lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo({ top: y, behavior: 'instant' })); if (S.calm || first || plain()) return jump(); if (far < S.H * 1.6) { lenis ? lenis.scrollTo(y, { duration: .9 + far / S.H * .25, easing: t => 1 - Math.pow(1 - t, 3.6) }) : scrollTo({ top: y, behavior: 'smooth' }); return; }
    A.busy = true; root.classList.add('going'); await wait(260); jump(); await wait(90); root.classList.remove('going'); A.busy = false; };
  A.section = id => (id === 'top' || !by[id] ? 0 : by[id].top + (id === 'services' ? S.H * .10 : 1)); A.index = id => WORK[id].i; A.current = () => ORDER[clamp(Math.round(work.s), 0, N - 1)];
  A.begin = open => (open && !S.calm && S.live ? by.hello.begin() : by.hello.plain()); A.setMenu = v => { A.menu = v; }; A.by = by; A.work = work; A.start = start; A.scenes = scenes; A.hold = H; A.board = rest => (!B.on || !B.a ? null : rest && R.slot ? St.screen({ x: { x: R.slot.x }, y: { x: R.slot.y }, z: { x: BZ }, k: { x: 1 }, w: R.slot.w, h: R.slot.h }) : St.screen(B)); A.touch = F; return A;
}
