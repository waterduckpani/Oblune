/* What the person does. No clips: every part of them is on a spring, so whatever you do, they carry on from where they are.
   R.mode   follow  one hand on the glass: it follows you, or a guide (touch, wipe, write, wave)
            both    both palms on the glass
            hold    both hands on the edges of what they are holding (R.board)
            rest    arms down                                                                                  */
import { makeBones, Q, U, add, sub, mul, dot, norm, cross, clamp, mix, ss, mixv } from './person.js';
import { D } from './draw.js';
const R_ = Math.PI / 180, S = (x, f, z = 1) => ({ x, v: 0, t: x, f, z }), run = (s, dt) => { const w = 6.2832 * s.f; s.v += (w * w * (s.t - s.x) - 2 * s.z * w * s.v) * dt; s.x += s.v * dt; };
/* Fingers, in degrees: [knuckle, middle, tip, spread, turn] for the thumb, index, middle, ring and little finger. The mesh rests lightly curled. */
export const HANDS = {
  rest: [[4, 6, 6, 0, 0], [16, 16, 8, 0, 0], [20, 20, 10, 0, 0], [24, 24, 12, 0, 0], [28, 26, 14, 0, 0]],
  hover: [[-10, 0, 6, 0, 0], [-6, 6, -4, 0, 0], [-1, 6, -3, 0, 0], [2, 5, -2, 0, 0], [8, 4, 0, 0, 0]],
  flat: [[-20, -6, 8, 0, 0], [-16, 0, -20, 0, 0], [-10, -5, -18, 0, 0], [-10, -10, -18, 0, 0], [-1, -15, -16, 0, 0]],
  point: [[30, 60, 70, 0, 30], [-4, 2, 0, 0, 0], [60, 74, 46, 2, 0], [66, 76, 46, 6, 0], [68, 76, 46, 14, 0]],
  wrap: [[22, 10, 8, 0, 0], [34, 12, 24, 0, 0], [45, 17, 9, 0, 0], [52, 14, 0, 0, 0], [59, 21, -1, 0, 0]],
  open: [[-8, -6, -8, 0, 0], [-8, -8, -4, 3, 0], [-6, -8, -4, 0, 0], [-6, -8, -4, -2, 0], [-8, -8, -4, -5, 0]],
  thumb: [[-34, -14, -22, 16, 0], [66, 74, 52, -4, 0], [70, 72, 50, 0, 0], [72, 74, 46, 5, 0], [72, 78, 46, 14, 0]],
};
const rad = h => h.map(f => f.map(v => v * R_)), POSES = Object.fromEntries(Object.entries(HANDS).map(([k, h]) => [k, rad(h)]));

export function makeBody() {
  const pos = { x: S(.52, .62), y: S(-.13, 1.1), z: S(-5.4, .46), yaw: S(0, .9), pitch: S(0, 1.1), roll: S(0, .8) }, head = { yaw: S(0, 1.25), pitch: S(0, 1.25), roll: S(0, .9) };
  const arm = k => ({ k, x: S(k * .6, 1.5, .94), y: S(-1.5, 1.5, .94), z: S(-1, 1.7), up: S(0, 1.9), att: S(0, 4), press: S(0, 3), shrug: S(0, 1.4), q: Q.id.slice(), q1: Q.id.slice(), qt: Q.id.slice(), qf: 11, pose: 'rest', fs: POSES.rest.map((f, i) => f.map(v => S(v, 2.9 - i * .22, .9))), F: rad(HANDS.rest), wrist: [0, 0, 0], pole: [k * .75, -1, -.2], at: [0, 0, 0], land: false, tips: [] });
  const arms = [arm(-1), arm(1)], board = { on: false, a: null, b: null, slide: 0, gap: .02, r: .012, w: .8, h: .5, x: S(.6, 1.15, .95), y: S(-2.6, 1.15, .93), z: S(-.8, 1.05), k: S(1, 1.1), roll: S(0, 1, .7), o: S(1, 4) };
  const R = { pos, head, arms, board, t: 0, mode: 'away', H: 1, X: 1.66, stand: .5, drop: 0, low: -.7, min: .1, max: 1.6, reach: .55, ptr: { x: .9, y: 0, on: false, down: false, still: 0 }, rest: null, guide: null, look: null, busy: 0, active: 1, palms: null, near: null, box: [0, 0, 0, 0], strokes: [], rips: [{ x: 0, y: 0, t: 9, k: 0 }, { x: 0, y: 0, t: 9, k: 0 }], puff: { x: 0, y: 0, r: .8, k: S(0, .7) }, pen: null, cues: [], drops: [], bones: null, turnTo: 0, stamp: 1, vy: 0, eye: { x: S(0, .85), y: S(0, .95) } };
  const all = [pos, head, board, R.puff, R.eye, ...arms].flatMap(o => Object.values(o).filter(s => s && s.f && 't' in s)).concat(arms.flatMap(a => a.fs.flat()));
  R.load = data => { R.bones = makeBones(data); limbs(); };

  /* ---- small things they do ---- */
  R.at = (t, fn, tag) => R.cues.push([R.t + t, fn, tag]); R.hush = tag => { R.cues = R.cues.filter(c => c[2] !== tag); };
  R.tap = (x, y, k = 1) => { const r = R.rips[0].t > R.rips[1].t ? R.rips[0] : R.rips[1]; r.x = x; r.y = y; r.t = 0; r.k = k; };
  R.free = () => { R.hush('act'); R.guide = null; R.pen = null; };
  R.enter = quick => { R.mode = 'follow'; pos.z.t = -.86; R.busy = quick ? .45 : 1.0; };
  R.knock = (x, y, n = 2, beat = null, arm = 1) => { R.free(); R.guide = { x, y, kind: 'point', z: -.14, free: true, f: beat ? 2.6 : 1.8, arm }; let t = beat ? .52 : .80; for (let i = 0; i < n; i++) { if (i) t += beat ? beat[i - 1] : .26; R.at(t, () => { if (R.guide) { R.guide.z = .012; R.guide.zf = 7; } }, 'act'); R.at(t + .09, () => R.tap(x, y, .8), 'act'); R.at(t + .13, () => { if (R.guide) R.guide.z = -.10; }, 'act'); } R.at(t + .62, R.free, 'act'); };
  R.nod = (n = 1) => { for (let i = 0; i < n; i++) R.at(i * .30, () => { head.pitch.v += 3.4; }, 'nod'); };
  R.wave = (x, y, secs = 2.1) => { R.free(); const t0 = R.t; R.guide = { x, y, arm: x > R.stand ? 1 : 0, kind: 'open', z: -.09, free: true, f: 1.7, swing: () => Math.sin((R.t - t0) * 8.2) * .32 * ss(.25, .6, R.t - t0) }; R.at(secs, R.free, 'act'); };
  R.thumb = (x, y, secs = 1.8) => { R.free(); R.guide = { x, y, kind: 'thumb', z: -.13, free: true, f: 1.7 }; R.at(secs, R.free, 'act'); };
  R.mist = (x, y, r, k = .9) => { Object.assign(R.puff, { x, y, r }); R.puff.k.t = k; };
  // a round line through the places a finger has been, however few there were: from the last halfway point, bent by the last point, to the next halfway point
  R.curve = (o, l, m, r, k) => { const n = Math.hypot(m[0] - o[0], m[1] - o[1]) > .035 ? 3 : 1; let q = o; for (let i = 1; i <= n; i++) { const t = i / n, v = 1 - t, w = [0, 1].map(d => v * v * o[d] + 2 * v * t * l[d] + t * t * m[d]); R.strokes.push([...q, ...w, r, k]); q = w; } };
  /* wiped water gathers at the lower edge until it is heavy enough to run: it waits, slips, sticks, and slips again */
  R.drip = (x, y, wait = .5 + Math.random() * 1.7) => { if (R.drops.length < 5) R.drops.push({ x, y, lx: x, ly: y, v: 0, go: 0, t: 0, wait, left: .10 + Math.pow(Math.random(), 1.6) * .55, r: .0085 + Math.random() * .0045 }); };
  R.dry = b => { R.drops = b ? R.drops.filter(d => d.x < b[0] || d.x > b[2] || d.y < b[1] || d.y > b[3]) : []; };
  const dripStep = dt => { for (const d of R.drops) { if ((d.wait -= dt) > 0 || d.left <= 0) continue; if ((d.t -= dt) <= 0) { const slow = Math.random() < .38; d.t = slow ? .12 + Math.random() * .5 : .10 + Math.random() * .4; d.go = slow ? .012 : .10 + Math.random() * .42; } d.v += (d.go - d.v) * (1 - Math.exp(-dt * 7)); const s = d.v * dt; d.y -= s; d.x += (Math.random() - .5) * s * .30; d.left -= s; if (d.y < -R.H - .05) d.left = 0; } };
  R.heads = () => { const out = []; for (const d of R.drops) if (d.wait <= 0) { out.push([d.lx, d.ly, d.x, d.y, d.r, d.left > 0 ? 4 : 5]); d.lx = d.x; d.ly = d.y; if (d.left <= 0) d.over = true; } if (out.length) R.drops = R.drops.filter(d => !d.over); return out; };
  /* writing in the mist with a fingertip. strokes: lists of [x, y] in a box one high; they are drawn where the finger really is */
  R.write = (strokes, o) => { R.free(); const at = p => [o.x + (p[0] - (o.mid ?? .5)) * o.size, o.y + (p[1] - .5) * o.size], s = strokes.map(k => { const p = k.map(at), l = [0]; for (let i = 1; i < p.length; i++) l.push(l[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { p, l, len: l[l.length - 1] }; }); R.pen = { s, i: -1, t: 0, pace: o.pace || 1.5, r: o.r || .030, last: null, done: o.done, hold: o.hold || .35, wait: 0, quick: o.quick || 0, drips: o.drips }; const f = s[0].p[0]; R.guide = { x: f[0], y: f[1], kind: 'point', z: -.10, free: true, f: mix(1.9, 3.8, o.quick || 0), arm: o.arm, wide: o.wide }; };
  function penStep(dt) { const P = R.pen, g = R.guide; if (!P || !g) return; const a = arms[R.active];
    if (P.i < 0) { P.wait += dt; if (Math.hypot(a.x.x - g.x, a.y.x - g.y) < mix(.04, .09, P.quick) && P.wait > mix(.3, .06, P.quick) || P.wait > 2.2) { P.i = 0; P.t = 0; } return; }
    const s = P.s[P.i]; if (!s) { P.hold -= dt; g.z = -.10; if (P.hold <= 0) { const d = P.done; R.free(); d && d(); } return; }
    const lead = (P.i ? .20 : .12) * (1 - .6 * P.quick), secs = Math.max(.10, s.len / P.pace) + .06; P.t += dt; const k = clamp((P.t - lead) / secs, 0, 1), e = mix(k, k * k * (3 - 2 * k), .55) * s.len; let j = 1; while (j < s.l.length - 1 && s.l[j] < e) j++; const u = s.l.length > 1 ? clamp((e - s.l[j - 1]) / Math.max(s.l[j] - s.l[j - 1], 1e-5), 0, 1) : 0, A = s.p[Math.max(0, j - 1)], B = s.p[Math.min(j, s.p.length - 1)];
    g.x = mix(A[0], B[0], u); g.y = mix(A[1], B[1], u); g.f = P.t < lead ? 5 : 8.5; const down = P.t > lead * .72 && k < 1; g.z = down ? .006 : -.07; g.zf = 6; g.slide = down;
    if (a.z.x > -.04 && P.t > lead * .72) { const c = [a.x.x, a.y.x], l = P.last;
      if (!l) { R.strokes.push([...c, ...c, P.r, 1.5]); P.mid = c; } else { const m = [(l[0] + c[0]) / 2, (l[1] + c[1]) / 2]; R.curve(P.mid, l, m, P.r, 1.5); P.mid = m; } P.last = c; }
    if (k >= 1) { if (P.last) { R.strokes.push([...P.mid, ...P.last, P.r, 1.5]); if (P.drips && s.len > .1) { const f = s.p.reduce((a, b) => (b[1] < a[1] ? b : a)); R.drip(f[0], f[1] - P.r * .8, .5 + Math.random() * 1.2); } } P.last = null; P.i++; P.t = 0; } }

  /* ---- hands: a goal is a point on the glass, how the hand is turned, and what the fingers do ---- */
  const pose = (a, id) => { if (a.pose === id) return; a.pose = id; };
  const upright = (lean, pitch, yaw = 0) => Q.mul(Q.mul(Q.axis([0, 0, 1], lean), Q.axis([0, 1, 0], yaw)), Q.axis([1, 0, 0], pitch)); // hand frame: y along the fingers, z out of the palm
  const FLAT = .18, PALM = [0, .0677 * U, .0256 * U], hangs = k => Q.frame([k * .10, -1, .16], [k * .25, -.16 * k, -k]);
  const leanOf = (a, x, y) => { const e = a.E || [pos.x.x + a.k * .8, -.6, -.5]; return clamp(-Math.atan2(x - e[0], Math.max(y - e[1], .12)) * .55, -.70, .70); };
  // four fingers over the front of an edge, the thumb behind it
  const grips = (k, roll) => Q.mul(Q.axis([0, 0, 1], roll), Q.frame([k * .02, .46, .89], [0, -.95 * k, .30 * k]));
  const EDGE = (k, r) => Q.rot(Q.axis([0, 0, 1], r), [-.048 * k * U, .040 * U, .095 * U]); // from the wrist to the spot on the edge the fingers close over

  function targets(dt) {
    const { ptr, guide: g } = R, t = R.t, br = Math.sin(t * 1.55), sway = Math.sin(t * .47) * .016 + Math.sin(t * .83 + 1) * .009, seen = ptr.on && ptr.still < 14 && R.follow !== false, rest = R.rest || { x: R.stand + .60, y: -.02 + R.drop * 1.3 };
    const far = ptr.on && ptr.still < 20; R.eye.x.t = far ? clamp(ptr.x / R.X, -1, 1) * .30 : Math.sin(t * .31) * .05; R.eye.y.t = (far ? clamp(ptr.y / R.H, -1, 1) * .13 : 0) + clamp(R.vy * .035, -.20, .20); pos.x.f = g && g.own ? 1.05 : .62;
    for (const a of arms) { a.x.f = a.y.f = 1.5; a.z.f = 1.8; a.qf = 11; a.hold = false; a.lean0 = null; }
    if (R.mode === 'follow') {
      const px = g ? g.x : seen ? ptr.x : rest.x, py = g ? g.y : seen ? ptr.y : rest.y, rel = px - pos.x.x; // which hand: the one on your side, and no dithering in the middle
      if (g && g.arm != null) R.active = g.arm; else if (!g && !seen) R.active = 1; else if (rel > .26) R.active = 1; else if (rel < -.26) R.active = 0;
      const a = arms[R.active], o = arms[1 - R.active], hx = g && g.free ? px : clamp(px, R.min, R.max), hy = (g && g.free) || !seen ? py : clamp(py, R.low, R.H * .72), ready = R.busy <= 0, kind = g ? g.kind || 'palm' : 'palm';
      a.up.t = ready ? 1 : 0; o.up.t = 0; const far = Math.hypot(hx - a.x.x, hy - a.y.x), sp = Math.hypot(a.x.v, a.y.v); if (g && g.f) a.x.f = a.y.f = g.f; if (g && g.zf) a.z.f = g.zf; if (g && g.swing) a.qf = 26;
      a.x.t = hx; a.y.t = hy; a.kind = kind; a.land = ready && a.up.x > .8 && ((far < .10 && sp < .55) || (g && g.slide && far < .34)); // it travels just off the glass and lands when it gets there
      let z = !ready ? -.7 : a.land ? .005 : -mix(.07, .24, ss(.1, .7, far)); if (g && g.z != null) z = g.z; else if (kind === 'palm' && a.land && ptr.down && !g) z = .016; a.z.t = z; a.press.t = a.land && z > -.02 ? (ptr.down && !g ? 1 : .6) : 0;
      pose(a, kind === 'point' ? 'point' : kind === 'open' ? 'open' : kind === 'thumb' ? 'thumb' : a.land ? 'flat' : 'hover'); pose(o, 'rest');
      const wide = g && g.wide != null ? g.wide : g && g.free ? 1.25 : R.reach, lean = clamp(hx - a.k * .56, R.stand - wide, R.stand + wide * .76);
      pos.x.t = lean + sway; pos.y.t = -.13 + R.drop + clamp((hy - .1) * .07, -.05, .06) + br * .003; pos.z.t = ptr.down && a.land ? -.72 : R.near ?? -.84;
      const lx = R.look ? R.look.x : px, ly = R.look ? R.look.y : py; pos.yaw.t = clamp((px - pos.x.x) * .24, -.32, .32); pos.roll.t = sway * .7 - clamp(pos.x.v * .10, -.07, .07); pos.pitch.t = .02;
      head.yaw.t = clamp((lx - pos.x.x) * .62, -.72, .72); head.pitch.t = clamp((.42 - ly) * .26, -.18, .36); head.roll.t = clamp((lx - pos.x.x) * -.05, -.08, .08) + Math.sin(t * .61) * .02;
    } else if (R.mode === 'both') {
      const P = R.palms; let lx = 0; arms.forEach((a, i) => { const q = P[i], d = seen ? Math.hypot(ptr.x - q.x, ptr.y - q.y) : 9, pull = ss(.75, .15, d) * .38; a.up.t = 1; a.kind = 'palm'; a.x.t = q.x + (d < 9 ? (ptr.x - q.x) * pull : 0); a.y.t = q.y + (d < 9 ? (ptr.y - q.y) * pull : 0); const far = Math.hypot(a.x.t - a.x.x, a.y.t - a.y.x); a.land = far < .12 && a.up.x > .8; a.z.t = a.land ? (ptr.down && d < .5 ? .016 : .006) : -mix(.06, .24, ss(.12, .8, far)); a.press.t = a.land ? .7 : 0; pose(a, a.land ? 'flat' : 'hover'); });
      if (seen) lx = clamp(ptr.x - R.stand, -1, 1); pos.x.t = R.stand + sway * .8 + lx * .03; pos.y.t = -.13 + R.drop + br * .004; pos.z.t = R.near ?? -.60; pos.yaw.t = lx * .10; pos.pitch.t = .03; pos.roll.t = sway * .5; head.yaw.t = lx * .45; head.pitch.t = seen ? clamp((.45 - ptr.y) * .2, -.14, .28) : .05; head.roll.t = Math.sin(t * .5) * .03 - lx * .04;
    } else if (R.mode === 'hold') {
      const b = board, off = clamp(b.y.x - (b.home ?? b.y.t), -1.4, 1.4), low = ss(-.35, -1.0, off);
      arms.forEach((a, i) => { a.hold = !(g && g.arm === i); a.up.t = 1; if (!a.hold) { a.x.t = g.x; a.y.t = g.y; a.kind = g.kind || 'point'; if (g.f) a.x.f = a.y.f = g.f; const far = Math.hypot(g.x - a.x.x, g.y - a.y.x); a.land = far < .10; a.z.t = g.z != null && a.land ? g.z : a.land ? .008 : -mix(.07, .24, ss(.1, .7, far)); if (g.zf) a.z.f = g.zf; pose(a, a.kind === 'point' ? 'point' : a.land ? 'flat' : 'hover'); } else pose(a, a.att.x > .5 ? 'wrap' : 'hover'); });
      pos.x.t = b.x.t + arms.reduce((n, a) => n + (a.hold ? 0 : a.k * .2), 0) + sway * .6; pos.y.t = -.13 + (R.lift ?? .30) - low * .55 + clamp(off, 0, 1) * .05 + br * .003; pos.z.t = R.near ?? -.74; pos.yaw.t = Math.sin(t * .4) * .03 + (R.turnTo || 0); pos.pitch.t = low * .3; pos.roll.t = sway * .5;
      const lx = seen ? clamp((ptr.x - pos.x.x) * .3, -.4, .4) : 0; head.yaw.t = R.look ? clamp((R.look.x - pos.x.x) * .5, -.5, .5) : lx; head.pitch.t = R.look ? clamp((.75 - R.look.y) * .34, .05, .5) : .12 + low * .4; head.roll.t = Math.sin(t * .5) * .025;
    } else { arms.forEach(a => { a.up.t = 0; pose(a, 'rest'); }); pos.x.t = R.stand + sway; pos.y.t = -.13 + R.drop + br * .003; pos.z.t = R.near ?? -.86; pos.yaw.t = pos.pitch.t = 0; pos.roll.t = sway * .5; const lx = seen ? clamp((ptr.x - pos.x.x) * .5, -.6, .6) : 0; head.yaw.t = lx; head.pitch.t = seen ? clamp((.42 - ptr.y) * .22, -.16, .3) : .04; head.roll.t = Math.sin(t * .5) * .03; }
    // fingers are never quite still, and they do not arrive together
    arms.forEach((a, n) => { const P = POSES[a.pose], life = a.pose === 'wrap' ? .4 : a.land ? .25 : 1; a.fs.forEach((f, i) => f.forEach((s, j) => { s.t = P[i][j] + (j < 3 ? Math.sin(t * (.9 + i * .23) + i * 2.1 + n * 1.7) * .030 * life : 0); })); });
  }
  function limbs(dt = 0) {
    if (!R.bones) return; const walk = clamp(Math.abs(pos.z.v) + Math.abs(pos.x.v) * .7, 0, 1.4), ph = R.t * 7.4, bob = Math.abs(Math.sin(ph * .5)) * .028 * walk;
    const at = [pos.x.x + Math.sin(ph * .5) * .02 * walk, pos.y.x + bob, pos.z.x], turn = Q.euler(pos.yaw.x, pos.pitch.x, pos.roll.x), look = Q.euler(pos.yaw.x * .6 + head.yaw.x, pos.pitch.x * .5 + head.pitch.x, head.roll.x + pos.roll.x * .5); R.at3 = at;
    arms.forEach((a, i) => {
      const g = R.guide, up = ss(0, 1, a.up.x), F = a.F = a.fs.map(f => f.map(s => s.x)); let qt, w;
      if (a.hold && board.on) { // on the edge of what they are holding: they reach for it, then they have it
        const b = board, k = b.k.x, ca = Math.cos(b.roll.x), sa = Math.sin(b.roll.x), e = a.k * b.w * k, l = Math.min(0, -b.h * k + .34) + (a.k > 0 ? -.03 : .02), E = [b.x.x + ca * e - sa * l, b.y.x + sa * e + ca * l, b.z.x]; qt = grips(a.k, b.roll.x); a.gx = E;
        if (a.att.t < 1) { a.x.t = E[0] + a.k * .05; a.y.t = E[1]; a.z.t = E[2] - .02; a.x.f = a.y.f = 2.4; a.z.f = 2.4; if (Math.hypot(a.x.x - E[0], a.y.x - E[1]) < .17) a.att.t = 1; } const q = clamp(a.att.x, 0, 1), P = [mix(a.x.x, E[0], q), mix(a.y.x, E[1], q), mix(a.z.x, E[2], q)]; if (q > .98) { a.x.x = a.x.t = E[0]; a.y.x = a.y.t = E[1]; a.z.x = a.z.t = E[2]; a.x.v = b.x.v; a.y.v = b.y.v; a.z.v = 0; }
        a.qt = qt; turnHand(a, dt); w = sub(P, EDGE(a.k, b.roll.x));
      } else {
        a.att.t = 0; a.att.x *= dt ? Math.exp(-dt * 14) : 0; const sw = g && g.swing && a === arms[R.active] ? g.swing() : 0, lean = g && g.tilt != null && (R.mode !== 'follow' || a === arms[R.active]) ? g.tilt : leanOf(a, a.x.x, a.y.x) + clamp(a.x.v * -.10, -.22, .22) + sw, off = ss(0, -.22, a.z.x);
        const kind = a.kind || 'palm'; qt = kind === 'point' ? upright(lean, .40, a.k * -.42) : kind === 'thumb' ? Q.frame([-.52 * a.k, .12, .84], [0, -a.k, .14 * a.k]) : upright(lean, FLAT + .16 * off + clamp(a.y.v * -.08, -.12, .12), a.k * -.12 * off);
        const T = [a.x.x, a.y.x, a.z.x]; const down = add(at, Q.rot(turn, [a.k * .57, -1.42 + Math.sin(ph * .5 + (a.k > 0 ? 0 : 3.14)) * .02 * walk, .10 + Math.sin(ph * .5 + (a.k > 0 ? 0 : 3.14)) * .22 * walk])), qd = Q.mul(turn, hangs(a.k));
        a.qt = up < 1 ? Q.slerp(qd, qt, ss(.15, .85, up)) : qt; turnHand(a, dt); const c = kind === 'point' ? sub(R.bones.fingers(R.bones.A[i], a.q, [0, 0, 0], F, false)[1], Q.rot(a.q, [0, 0, -.010 * U])) : Q.rot(a.q, PALM); const wu = sub(T, c); w = up < 1 ? mixv(down, wu, up) : wu; if (up < 1) w[2] -= Math.sin(up * Math.PI) * .10; const far = 1 - Math.abs(a.q[0] * a.qt[0] + a.q[1] * a.qt[1] + a.q[2] * a.qt[2] + a.q[3] * a.qt[3]); w[2] -= clamp(far * 2.4 - .01, 0, .34); } // it stays clear of the glass until it has turned to face it
      a.wrist = w; a.shrug.t = clamp((w[1] - at[1]) * .22, -.02, .22) * up; a.arm = { wrist: w, q: a.q, F, shrug: a.shrug.x, pole: a.hold ? [a.k * .75, -1, -.35] : [a.k * mix(.35, .72, up), mix(-.4, -1, up), mix(-1, g && g.own ? -1.15 : -.30, up)] };
    });
    R.bones.solve({ at, turn, head: look, breath: Math.sin(R.t * 1.55) * .006 }, arms.map(a => a.arm)); const bx = [9, 9, -9, -9]; arms.forEach(a => { a.E = a.arm.E; a.tips = a.arm.tips; for (const p of [a.arm.S, a.arm.E, a.arm.W, ...a.arm.tips]) { const k = D / (D - p[2]); bx[0] = Math.min(bx[0], p[0] * k); bx[1] = Math.min(bx[1], p[1] * k); bx[2] = Math.max(bx[2], p[0] * k); bx[3] = Math.max(bx[3], p[1] * k); } }); R.box = [bx[0] - .34, bx[1] - .34, bx[2] + .34, bx[3] + .34];
  }
  /* a palm that rests leaves its print. one that moves wipes: a soft band, never a string of prints */
  function wipes(dt) { let sp = 0; for (const a of arms) { const on = a.land && a.up.x > .8 && a.kind === 'palm' && a.z.x > -.03, v = Math.hypot(a.x.v, a.y.v); if (on) sp = Math.max(sp, v); if (!on || (R.guide && R.guide.own)) { a.mark = null; continue; } if (!a.mark) a.mark = [a.x.x, a.y.x]; const d = Math.hypot(a.x.x - a.mark[0], a.y.x - a.mark[1]); if (d > .03 && R.strokes.length < 12) { if (d < .5 && v > .12) R.strokes.push([...a.mark, a.x.x, a.y.x, .142, 2 + .95 * ss(.10, .5, v)]); a.mark = [a.x.x, a.y.x]; } } R.stamp += ((R.pen || (R.guide && /thumb|open/.test(R.guide.kind)) ? 0 : (R.prints ?? 1) * (1 - ss(.10, .42, sp))) - R.stamp) * (1 - Math.exp(-dt * 12)); }
  const turnHand = (a, dt) => { if (!dt) { a.q = a.q1 = a.qt; return; } const k = 1 - Math.exp(-dt * a.qf * 1.6); a.q1 = Q.slerp(a.q1, a.qt, k); a.q = Q.slerp(a.q, a.q1, k); };
  function step(dt) { R.t += dt; R.busy = Math.max(0, R.busy - dt); R.ptr.still += dt; for (const r of R.rips) { r.t += dt; if (r.t > 1.7) r.k = 0; } for (let i = 0; i < R.cues.length; i++) if (R.cues[i][0] <= R.t) { const [c] = R.cues.splice(i--, 1); c[1](); }
    penStep(dt); targets(dt); limbs(dt); wipes(dt); dripStep(dt); const n = Math.max(1, Math.ceil(dt * 180)); for (let i = 0; i < n; i++) for (const s of all) run(s, dt / n); }
  R.step = dt => step(Math.min(dt, .05));
  R.snap = () => { for (let k = 0; k < 3; k++) { targets(0); arms.forEach(a => { if (a.hold && board.on) a.att.t = 1; }); for (const s of all) { s.x = s.t; s.v = 0; } limbs(0); } };
  R.pace = (b, f) => { b.x.f = b.y.f = f; b.z.f = f * .92; b.k.f = f * .95; };
  return R;
}
