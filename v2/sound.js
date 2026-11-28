/* =========================================================
   SOUND: the sound of the drawing, and one quiet thread.
   Rule: a sound plays only when something visible causes it.
   When nothing moves, the site is silent.

   - loops (pencil, ink, compass, winch, gantry) run at zero gain;
     whatever is drawing or moving asks for a level every frame
     (drive / follow / pen). A pump applies the loudest request and
     anything not asked for fades out, so nothing can get stuck on.
   - one-shots: tap, sheet slide, part set down, relay, stamp, ruler
   - the thread: a soft synthesised note at a few milestones only,
     in a key set by the season (winter D lydian, high; summer B♭
     pentatonic, an octave lower and warmer). Its one phrase is the
     eight tiles of the build, left unresolved on 08 "Yours next";
     sending the contact form resolves it.
   Kit: ElevenLabs sound effects, trimmed and loudness-matched.
   ========================================================= */

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/* MODE: 'sfx' = the sound of the drawing (above); 'bed' = one background track under the
   whole site, every drawing sound off; 'off' = no sound and no sound controls anywhere.
   'off' is the user's call for now (2026-11-28): they'll choose between 'sfx' and 'bed' later. */
const MODE = 'off';
export const available = MODE !== 'off';
const BED_XF = 4;   // seconds the track crossfades into itself at the loop

const LOOPS = ['pencil', 'ink', 'compass', 'winch', 'gantry'];
const SHOTS = ['tap', 'slide', 'setdown', 'relay', 'stamp', 'ruler', 'rule'];

const KEYS = {
  winter: { root: 587.33, warm: 0 },
  summer: { root: 233.08, warm: 1 },
};
const PHRASE = { winter: [0, 2, 4, 7, 6, 9, 7, 11], summer: [0, 2, 4, 7, 9, 7, 12, 14] };

let ctx = null, master, bus, fx, meter, loading = null, on = false, season = 'winter';
let bedTone = null, bedNext = 0, bedTimer = 0;
const buf = {}, loops = {}, req = {}, cur = {};

const stored = () => { try { return localStorage.getItem('oblune:sound') === '1'; } catch (e) { return false; } };
const store = v => { try { localStorage.setItem('oblune:sound', v ? '1' : '0'); } catch (e) {} };
const listeners = new Set();
const emit = () => listeners.forEach(f => f(on));
export const onChange = f => { listeners.add(f); f(on); return () => listeners.delete(f); };
export const isOn = () => on;
export const wanted = stored;
export const setSeason = s => {
  if (!KEYS[s]) return;
  season = s;
  // the bed: winter is open and bright, summer closes it down a little and warms it
  if (bedTone) bedTone.frequency.setTargetAtTime(s === 'summer' ? 3200 : 9000, ctx.currentTime, .8);
};

async function load(name) {
  const r = await fetch(new URL(`./sound/${name}.mp3`, import.meta.url));
  buf[name] = await ctx.decodeAudioData(await r.arrayBuffer());
}

function makeLoop(name) {
  const b = buf[name], src = ctx.createBufferSource();
  src.buffer = b; src.loop = true;
  // skip the codec's padding at either end so the seam doesn't tick
  src.loopStart = .03; src.loopEnd = b.duration - .03;
  const g = ctx.createGain(); g.gain.value = 0;
  const p = ctx.createStereoPanner();
  src.connect(g).connect(p).connect(bus);
  src.start(0, .03 + Math.random() * (b.duration - .1));
  loops[name] = { src, g, p };
  cur[name] = 0;
}

function build() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain(); master.gain.value = 0;
  const lim = ctx.createDynamicsCompressor();
  lim.threshold.value = -10; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = .003; lim.release.value = .2;
  meter = ctx.createAnalyser(); meter.fftSize = 256;
  master.connect(lim).connect(meter).connect(ctx.destination);
  bus = ctx.createGain(); bus.connect(master);
  // the thread's echo: a quarter-second repeat, darkened (a send; the dry note goes straight to master)
  fx = ctx.createGain();
  const d = ctx.createDelay(1); d.delayTime.value = .24;
  const fb = ctx.createGain(); fb.gain.value = .18;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
  const wet = ctx.createGain(); wet.gain.value = .18;
  fx.connect(d); d.connect(lp).connect(fb).connect(d); lp.connect(wet).connect(master);
  if (MODE === 'bed') {
    bedTone = ctx.createBiquadFilter(); bedTone.type = 'lowpass'; bedTone.Q.value = .5;
    bedTone.frequency.value = season === 'summer' ? 3200 : 9000;
    bedTone.connect(master);
    return load('bed');
  }
  return Promise.all([...LOOPS, ...SHOTS].map(load)).then(() => LOOPS.forEach(makeLoop));
}

/* the bed: the track plays, and BED_XF seconds before it ends the next copy fades in over it */
function bedPlay(at, first) {
  const b = buf.bed; if (!b) return;
  const src = ctx.createBufferSource(); src.buffer = b;
  const g = ctx.createGain();
  const inT = first ? 2.5 : BED_XF, end = at + b.duration;
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(1, at + inT);
  g.gain.setValueAtTime(1, end - BED_XF);
  g.gain.linearRampToValueAtTime(0, end);
  src.connect(g).connect(bedTone);
  src.start(at); src.stop(end + .05);
  bedNext = end - BED_XF;
}
function bedTick() {
  if (!on || !ctx || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  if (now > bedNext - 1) { const late = bedNext < now + .05; bedPlay(late ? now + .05 : bedNext, late); }   // after a long pause it just fades back in
}

/* must be called from a click / tap / key (browsers need a gesture before sound) */
export async function enable() {
  if (!available) return;
  if (!ctx) loading = build();
  if (ctx.state !== 'running') ctx.resume();
  on = true; store(true); emit();
  await loading;
  if (MODE === 'bed') {
    master.gain.setTargetAtTime(.55, ctx.currentTime, .4);
    if (!bedTimer) { bedPlay(ctx.currentTime + .05, true); bedTimer = setInterval(bedTick, 500); }
    return;
  }
  master.gain.setTargetAtTime(.9, ctx.currentTime, .05);
}
export function disable() {
  on = false; store(false); emit();
  if (ctx) master.gain.setTargetAtTime(0, ctx.currentTime, MODE === 'bed' ? .5 : .05);
}
export const toggle = () => (on ? disable() : enable());

/* ---------- loops: ask for a level; the loudest request wins; no request, it fades ---------- */
export function drive(name, level, { rate = 1, pan = 0 } = {}) {
  if (MODE === 'bed' || !on || !loops[name]) return;
  const r = req[name], l = clamp(level);
  if (!r || l >= r.l) req[name] = { l, rate, pan };
}
// follow a drawing by its progress u (0..1): the faster it is drawn, the louder
const prev = new Map();
export function follow(key, name, u, { gain = .45, ref = .8 } = {}) {
  if (!on) return;
  const now = performance.now(), P = prev.get(key);
  prev.set(key, { u, t: now });
  if (!P || now - P.t > 250) return;
  const v = Math.abs(u - P.u) / Math.max(.004, (now - P.t) / 1000);
  if (v < 1e-3) return;
  const s = clamp(v / ref);
  drive(name, Math.pow(s, .6) * gain, { rate: .9 + .25 * s });
}
// kept for callers that silence explicitly; the pump does this on its own
export const quiet = () => {};

function pump() {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  for (const name of LOOPS) {
    const L = loops[name]; if (!L) continue;
    const r = req[name], want = r ? r.l : 0;
    if (Math.abs(want - cur[name]) > .003 || (want === 0 && cur[name] !== 0)) {
      L.g.gain.setTargetAtTime(want, t, want > cur[name] ? .02 : .06);
      cur[name] = want;
    }
    if (r && want > 0) {
      L.src.playbackRate.setTargetAtTime(r.rate, t, .05);
      L.p.pan.setTargetAtTime(clamp(r.pan, -1, 1) * .45, t, .08);
    }
    req[name] = null;
  }
}
setInterval(pump, 32);

/* the intro's pen: speed in px/s, onPaper 0..1, mark 'pencil' | 'ink' */
export function pen({ speed, onPaper, mark, pan = 0, damp = 1 }) {
  const s = clamp(speed / 900);
  drive(mark, onPaper * Math.pow(s, .6) * damp * (mark === 'ink' ? .9 : .75), { rate: .86 + .32 * s, pan });
}
export const penUp = () => {};

/* ---------- one-shots ---------- */
function shot(name, { gain = 1, rate = 1, pan = 0 } = {}) {
  if (MODE === 'bed' || !on || !ctx || !buf[name]) return;
  const src = ctx.createBufferSource(); src.buffer = buf[name];
  src.playbackRate.value = rate * (1 + (Math.random() - .5) * .06);
  const g = ctx.createGain(); g.gain.value = gain;
  const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1) * .45;
  src.connect(g).connect(p).connect(bus);
  src.start();
}
export const tap = (pan = 0) => shot('tap', { gain: .55, pan });
export const tick = (pan = 0) => shot('tap', { gain: .22, rate: 1.35, pan });   // a grid snap
export const slide = () => shot('slide', { gain: .7 });
export const setdown = (pan = 0) => shot('setdown', { gain: .6, pan });
export const relay = (pan = 0) => shot('relay', { gain: .4, pan });
export const stamp = (pan = 0) => shot('stamp', { gain: .5, pan });
export const ruler = () => shot('ruler', { gain: .55 });
export const rule = (pan = 0) => shot('rule', { gain: .4, pan });

/* ---------- the thread ---------- */
export function note(_degree = 0, { gain = .12, octave = 0, pan = 0, semi = 0 } = {}) {
  if (MODE === 'bed' || !on || !ctx) return;
  const K = KEYS[season];
  const f = K.root * Math.pow(2, semi / 12 + octave);
  const t = ctx.currentTime + .005;
  const out = ctx.createGain(); out.gain.value = 0;
  const p = ctx.createStereoPanner(); p.pan.value = pan;
  out.connect(p); p.connect(master); p.connect(fx);
  // a struck sine; glassy upper partial in winter, a warmer second partial in summer
  const car = ctx.createOscillator(); car.frequency.value = f;
  const mod = ctx.createOscillator(); mod.frequency.value = f * (K.warm ? 2 : 3.5);
  const mi = ctx.createGain(); mi.gain.setValueAtTime(f * (K.warm ? 1.1 : .7), t); mi.gain.exponentialRampToValueAtTime(f * .02, t + .5);
  mod.connect(mi).connect(car.frequency);
  car.connect(out);
  const h = ctx.createOscillator(); h.frequency.value = f * 2;
  const hg = ctx.createGain(); hg.gain.value = K.warm ? .16 : .05; h.connect(hg).connect(out);
  out.gain.setValueAtTime(0, t);
  out.gain.linearRampToValueAtTime(gain, t + .012);
  out.gain.exponentialRampToValueAtTime(gain * .3, t + .25);
  out.gain.exponentialRampToValueAtTime(.0001, t + 1.8);
  [car, mod, h].forEach(o => { o.start(t); o.stop(t + 1.9); });
}
export const tileNote = i => note(0, { semi: PHRASE[season][clamp(i, 0, 7)], gain: .07 + (i === 7 ? .02 : 0) });
export const resolve = () => note(0, { semi: 12, gain: .12 });

/* output level 0..1, for the drawn meter */
const lvl = new Uint8Array(128);
export function level() {
  if (!on || !meter) return 0;
  meter.getByteTimeDomainData(lvl);
  let m = 0; for (let i = 0; i < lvl.length; i++) m = Math.max(m, Math.abs(lvl[i] - 128));
  return m / 128;
}

document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) ctx.suspend(); else if (on) ctx.resume();
});
// a returning visitor who left sound on: it comes back on their first click, tap or key
if (available && stored()) {
  const wake = () => { removeEventListener('pointerdown', wake, true); removeEventListener('keydown', wake, true); if (!on && stored()) enable(); };
  addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true);
}
