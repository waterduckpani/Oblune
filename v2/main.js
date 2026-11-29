import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MODELS, DESK, NOTES as WNOTES, draw as isoDraw, proj as isoProj } from './iso.js';
import { runIntro } from './intro.js';
import * as snd from './sound.js';
import { DECALS, SCREENS, heroScreen } from './ui-art.js';
import { buildStudio } from './studio.js';

/* =========================================================
   OBLUNE v2 — drawn, then built
   The hero is a web page, wireframed on the ground. Scrolling
   brings a crew in to build it, one stage per discipline.
   ========================================================= */

const { gsap, ScrollTrigger } = window;
gsap.registerPlugin(ScrollTrigger);
const root = document.documentElement;
root.classList.add('js');

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(max-width: 860px)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;
// pinned, full-height sections need the height to hold their content: phones, and short landscape screens, scroll them instead
const unpinned = small || matchMedia('(max-height: 560px)').matches;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const range = (p, a, b) => clamp((p - a) / (b - a));
const lerp = (a, b, t) => a + (b - a) * t;
const easeIO = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = t => 1 - Math.pow(1 - t, 3);
const D2R = Math.PI / 180;
const NS = 'http://www.w3.org/2000/svg';

/* ---------- seasons: a solstice sun study ---------- */
const PALETTE = {
  winter: {
    paper: '#e8edf2', ink: '#0f1b26', stone: '#eaeff4', glass: '#b3c6d6', accent: '#2f7ddc',
    sun: '#e4eeff', sky: '#f4f8ff', ground: '#b4c2d0', alt: 24, az: 3.62, sunI: 2.4, hemiI: 2.15, shadow: .24,
    label: '21.12 · 15:00 · 24°',
  },
  summer: {
    paper: '#f3ece2', ink: '#24170f', stone: '#f6ece0', glass: '#d6c0a3', accent: '#d6602a',
    sun: '#fff1dc', sky: '#fffaf2', ground: '#d6c2a8', alt: 60, az: 3.42, sunI: 2.6, hemiI: 2.0, shadow: .17,
    label: '21.06 · 15:00 · 60°',
  },
};
let season = PALETTE[root.dataset.season] ? root.dataset.season : 'winter';

const mouse = { x: 0, y: 0 };
if (!coarse) addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; }, { passive: true });

/* ---------- smooth scroll ---------- */
ScrollTrigger.config({ ignoreMobileResize: true });   // phone bars sliding are not a relayout
let lenis = null;
if (!reduced && window.Lenis) {
  lenis = new window.Lenis({ lerp: .085, smoothWheel: true, wheelMultiplier: .9 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
const buildEl = document.querySelector('.build');
const buildSpan = () => buildEl.offsetHeight - innerHeight;
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const id = a.getAttribute('href');
  if (id === '#') { e.preventDefault(); return; }
  let y = null;
  if (id === '#top') y = 0;
  else if (id === '#practice' || id === '#practice-acts') y = buildEl.offsetTop + buildSpan() * .17;
  else { const t = document.querySelector(id); if (t) y = t.getBoundingClientRect().top + scrollY; }
  if (y === null) return;
  e.preventDefault();
  lenis ? lenis.scrollTo(y, { duration: 1.6 }) : scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
});

/* ---------- title block ---------- */
const tb = {
  sheet: document.querySelector('.tb-sheet b'),
  title: document.querySelector('.tb-title'),
  scale: document.querySelector('.tb-scale'),
  sun: document.querySelector('.tb-sunval'),
};
let tbKey = '';
function setSheet(no, title, scale) {
  const key = no + title;
  if (key === tbKey) return;
  tbKey = key;
  tb.sheet.textContent = no;
  tb.scale.textContent = scale;
  if (reduced) { tb.title.textContent = title; return; }
  gsap.killTweensOf(tb.title);
  gsap.to(tb.title, { opacity: 0, y: -6, duration: .18, ease: 'power2.in', onComplete: () => {
    tb.title.textContent = title;
    gsap.fromTo(tb.title, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: .35, ease: 'power3.out' });
  } });
}
tb.sun.textContent = PALETTE[season].label;

/* =========================================================
   STAGE
   ========================================================= */
let stage = null;
try { stage = buildStage(); } catch (e) { console.warn('stage off', e); }

function buildStage() {
  const pin = document.querySelector('.build-pin');
  const canvas = document.getElementById('gl');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  // phones are 3x screens: draw at their full density (a phone at 3x is fewer pixels than a desktop at 2x)
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 3 : 2));
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.localClippingEnabled = true;
  const DPR = renderer.getPixelRatio();

  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -400, 600);
  const P = () => PALETTE[season];
  const col = k => new THREE.Color(P()[k]);

  /* ---- what is being built: a web page, wireframed on the ground, then constructed ----
     x runs left → right across the page, z runs top → bottom (the header is at -z).
     Two section planes build it: one rises to pour the page slab, one sweeps down the
     page (the way a page renders) to lay the components. Lines lead, mass follows. */
  const lineY = new THREE.Plane(new THREE.Vector3(0, -1, 0), -1);
  const massY = new THREE.Plane(new THREE.Vector3(0, -1, 0), -1);
  const lineZ = new THREE.Plane(new THREE.Vector3(0, 0, -1), -100);
  const massZ = new THREE.Plane(new THREE.Vector3(0, 0, -1), -100);
  const MASS = [], LINES = [];
  /* drafting shade: no clay, no plastic. Tops stay paper, the two side families take two light
     tones of ink (as an axonometric drawing is toned by hand), and cast shadow is hatched. */
  const DU = { uPaper: { value: col('paper') }, uInk: { value: col('ink') }, uLive: { value: 0 }, uDpr: { value: DPR } };
  const HATCH = /* glsl */`
    float hatchAt(float period) {
      vec2 fc = gl_FragCoord.xy / uDpr;
      float d = mod(fc.x - fc.y, period);
      return 1.0 - smoothstep(.55, 1.35, min(d, period - d));
    }`;
  function draftify(m) {
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, DU);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWN;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWN = normalize(mat3(modelMatrix) * objectNormal);');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vWN;\nuniform vec3 uPaper, uInk;\nuniform float uLive, uDpr;\n${HATCH}`)
        .replace('void main() {', '#include <shadowmask_pars_fragment>\nvoid main() {')
        .replace('#include <opaque_fragment>', /* glsl */`
          vec3 N = normalize(vWN);
          float top = smoothstep(.55, .9, abs(N.y));
          float fam = step(abs(N.z), abs(N.x));
          vec3 side = mix(mix(uPaper, uInk, .075), mix(uPaper, uInk, .15), fam);
          vec3 c = mix(mix(uPaper, side, uLive), uPaper, top);
          float sm = 1.0;
          #ifdef USE_SHADOWMAP
          sm = getShadowMask();
          #endif
          float sh = (1.0 - sm) * uLive;
          c = mix(c, mix(c, uInk, .07), sh);
          c = mix(c, uInk, sh * top * hatchAt(5.0) * .34);   // only cast shadow on a surface is hatched
          gl_FragColor = vec4(c, 1.0);`);
    };
    return m;
  }
  const massOf = clip => { const m = draftify(new THREE.MeshLambertMaterial({ color: col('stone'), side: THREE.DoubleSide, clippingPlanes: clip, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })); MASS.push(m); return m; };
  const lineOf = clip => { const m = new THREE.LineBasicMaterial({ color: col('ink'), transparent: true, clippingPlanes: clip }); LINES.push(m); return m; };
  const slabMass = massOf([massY]), slabLine = lineOf([lineY]);
  const compMass = massOf([massZ]), compLine = lineOf([lineZ]);
  const pieceMass = massOf([]), pieceLine = lineOf([]);

  const planMat = new THREE.LineBasicMaterial({ color: col('ink'), transparent: true });
  const dimMat = new THREE.LineBasicMaterial({ color: col('ink'), transparent: true, opacity: .7 });
  const consMat = new THREE.LineDashedMaterial({ color: col('ink'), transparent: true, opacity: .38, dashSize: 1.1, gapSize: .8 });
  const accentMat = new THREE.MeshBasicMaterial({ color: col('accent') });
  const glassMats = [];
  const conduitMat = new THREE.ShaderMaterial({
    uniforms: { uDraw: { value: 0 }, uTime: { value: 0 }, uColor: { value: col('accent') }, uOpacity: { value: 1 }, uHidden: { value: 0 } },
    vertexShader: /* glsl */`
      attribute float aIdx;
      varying float vU; varying float vI; varying vec3 vN;
      void main() {
        vU = uv.x; vI = aIdx; vN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uDraw, uTime, uOpacity, uHidden; uniform vec3 uColor;
      varying float vU; varying float vI; varying vec3 vN;
      void main() {
        float lim = clamp(uDraw - vI, 0.0, 1.0);
        if (vU > lim) discard;
        if (uHidden > .5 && fract(vU * 60.0) > .5) discard;
        float pulse = smoothstep(.86, 1.0, fract(vU * 3.0 - uTime * .35));
        float head = smoothstep(lim - .06, lim, vU) * step(lim, .999);
        vec3 c = uColor * (.78 + .32 * max(vN.z, 0.0));
        c = mix(c, vec3(1.0), clamp(pulse * .55 + head * .8, 0.0, 1.0));
        gl_FragColor = vec4(c, uOpacity);
        #include <colorspace_fragment>
      }`,
  });

  /* ---- lights ---- */
  const hemi = new THREE.HemisphereLight(col('sky'), col('ground'), 0);
  const sun = new THREE.DirectionalLight(col('sun'), 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 400 });
  sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; sun.shadow.radius = 3;
  sun.target.position.set(0, 0, 0);
  scene.add(hemi, sun, sun.target);
  const sunState = { alt: P().alt, az: P().az };
  function placeSun() {
    const a = sunState.alt * D2R, d = 160;
    sun.position.set(Math.cos(a) * Math.sin(sunState.az) * d, Math.sin(a) * d, Math.cos(a) * Math.cos(sunState.az) * d);
    renderer.shadowMap.needsUpdate = true;
  }
  placeSun();

  /* ---- helpers ---- */
  const v2 = pts => pts.map(([x, y]) => new THREE.Vector2(x, y));
  const extrude = (shape, depth, y) => { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1 }); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return g.index ? g.toNonIndexed() : g; };
  const box = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y + h / 2, z); return g.toNonIndexed(); };
  const cyl = (r, h, x, y, z, seg = 18) => { const g = new THREE.CylinderGeometry(r, r, h, seg); g.translate(x, y + h / 2, z); return g.toNonIndexed(); };
  const circlePts = (r, n = 160) => Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2; return [r * Math.cos(t), r * Math.sin(t)]; });
  const rot2 = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  // world rect → box sitting on y0
  const rbox = ([x0, z0, x1, z1, h], y0) => box(x1 - x0, h, z1 - z0, (x0 + x1) / 2, y0, (z0 + z1) / 2);
  // rounded rectangle, world (x, z); shapes live in (x, -z) because extrude turns +y into -z
  function rrPts(x0, z0, x1, z1, r, n = 6) {
    const pts = [];
    [[x1 - r, z0 + r, -90], [x1 - r, z1 - r, 0], [x0 + r, z1 - r, 90], [x0 + r, z0 + r, 180]].forEach(([cx, cz, a0]) => {
      for (let i = 0; i <= n; i++) { const t = (a0 + 90 * i / n) * D2R; pts.push([cx + r * Math.cos(t), cz + r * Math.sin(t)]); }
    });
    return pts;
  }
  const shapeOf = pts => new THREE.Shape(v2(pts.map(([x, z]) => [x, -z])));

  function piece(geos, m, l) {
    const g = new THREE.Group();
    const merged = mergeGeometries(geos);
    const mesh = new THREE.Mesh(merged, m); mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh, new THREE.LineSegments(new THREE.EdgesGeometry(merged, 24), l));
    return g;
  }

  /* ---- the Oblune mark (the hero image of the page being built) ---- */
  const R = 35, RI = 24, EX = 12, EY = 29.5;
  function holePts(a) {
    const pts = [], N = 56;
    const a0 = Math.atan2(22.752, -7.638), a1 = 2 * Math.PI - a0;
    for (let i = 0; i <= N; i++) { const t = a0 + (a1 - a0) * i / N; pts.push(rot2(RI * Math.cos(t), RI * Math.sin(t), a)); }
    const t1 = Math.atan2(22.752 / EY, -7.638 / EX), t0 = 2 * Math.PI - t1;
    for (let i = 1; i < N; i++) { const t = t0 + (t1 - t0) * i / N; pts.push(rot2(EX * Math.cos(t), EY * Math.sin(t), a)); }
    return pts;
  }
  const MARK_A = -24 * D2R;

  /* ---- page layout (world units; the page is 1440 × 1080 at 1 unit ≈ 16 px) ---- */
  const PW = 88, PD = 66, PL = 1.2;
  const X0 = -PW / 2, X1 = PW / 2, Z0 = -PD / 2, Z1 = PD / 2;
  const top = PL;                                   // components stand on the slab
  const HERO = [2, -17.5, 40, 4];                   // hero image
  const MK = { x: 21, z: -6.75, r: 8 };             // the mark inside it
  const TILE = i => { const c = i % 4, r = Math.floor(i / 4), x0 = -40 + c * 20.667, z0 = 10 + r * 11.5; return [x0, z0, x0 + 18, z0 + 9.5]; };

  const page = new THREE.Group(); scene.add(page);

  // the window itself: poured like a slab
  const slab = piece([extrude(shapeOf(rrPts(X0, Z0, X1, Z1, 2.5)), PL, 0)], slabMass, slabLine);
  page.add(slab);

  // everything the sweep lays down, row by row
  const COMP = [
    [-43, -32.4, 43, -27.6, .5],                    // browser chrome
    [-20, -31.3, 20, -28.7, 1.0],                   // address bar
    [10, -22.4, 15, -21.6, .45], [17, -22.4, 22, -21.6, .45], [24, -22.4, 29, -21.6, .45],   // nav links
    [-40, -16.5, -6, -13.5, 1.6], [-40, -12.5, -12, -9.5, 1.6],                               // headline
    [-40, -6.6, -10, -6, .45], [-40, -4.9, -13, -4.3, .45], [-40, -3.2, -18, -2.6, .45],      // paragraph
    [-27, 0, -17, 3, .7],                            // secondary button
    [-40, 6.4, -24, 7.8, .8],                        // section heading
  ];
  const compGeos = COMP.map(r => rbox(r, top));
  [-40.5, -38, -35.5].forEach(x => compGeos.push(cyl(.75, 1.1, x, top, -30)));
  for (let i = 0; i < 8; i++) {
    const [x0, z0, x1, z1] = TILE(i);
    compGeos.push(rbox([x0, z0, x1, z1, .6], top));
    compGeos.push(rbox([x0 + 1, z0 + 1, x1 - 1, z0 + 6, .8], top + .6));         // thumbnail
    compGeos.push(rbox([x0 + 1, z0 + 7, x0 + 10, z0 + 8.2, .35], top + .6));      // caption
  }
  const comps = piece(compGeos, compMass, compLine);
  page.add(comps);

  /* ---- what is printed on the page: real type, buttons, product screens (ui-art.js) ---- */
  const PAINT = [];
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  function canvasTex(w, d, paint, ppu = 44) {
    const c = document.createElement('canvas');
    c.width = Math.min(2048, Math.round(w * ppu)); c.height = Math.max(8, Math.round(d * ppu));
    const g = c.getContext('2d');
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
    const redraw = () => { g.clearRect(0, 0, c.width, c.height); paint(g, c.width, c.height, P()); t.needsUpdate = true; };
    redraw(); PAINT.push(redraw);
    return t;
  }
  // a printed surface on top of a part; it is cut by the same plane that builds the part
  const decalMats = [];
  function decal([x0, z0, x1, z1], y, paint, { clip = [massZ], parent = page, ppu } = {}) {
    const m = new THREE.MeshBasicMaterial({ map: canvasTex(x1 - x0, z1 - z0, paint, ppu), transparent: true, depthWrite: false, clippingPlanes: clip, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    decalMats.push(m);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), m);
    mesh.rotation.x = -Math.PI / 2; mesh.position.set((x0 + x1) / 2, y + .015, (z0 + z1) / 2);
    mesh.renderOrder = 2; parent.add(mesh); return mesh;
  }
  const NAMES = ['Mull', 'Article', 'Alfard', 'Haqdar', 'Power & Policy', 'Bite', 'Stocky', 'Yours next'];
  const yTop = r => top + r[4];
  decal(COMP[1], yTop(COMP[1]), DECALS.address);
  ['Work', 'About', 'Contact'].forEach((s, i) => decal(COMP[2 + i], yTop(COMP[2 + i]), DECALS.nav(s)));
  decal(COMP[5], yTop(COMP[5]), DECALS.head('Drawn, then'));
  decal(COMP[6], yTop(COMP[6]), DECALS.head('built.'));
  ['I design websites, apps and AI', 'features, then build them myself.', 'Every project is drawn first.'].forEach((s, i) => decal(COMP[7 + i], yTop(COMP[7 + i]), DECALS.para(s), { ppu: 70 }));
  decal(COMP[10], yTop(COMP[10]), DECALS.btn2);
  decal(COMP[11], yTop(COMP[11]), DECALS.sechead);
  for (let i = 0; i < 8; i++) {
    const [x0, z0, x1] = TILE(i);
    decal([x0 + 1, z0 + 7, x0 + 10, z0 + 8.2], top + .95, DECALS.caption(String(i + 1).padStart(2, '0'), NAMES[i]), { ppu: 60 });
    decal([x1 - 7, z0 + 7, x1 - 1, z0 + 8.2], top + .6, DECALS.more, { ppu: 60 });
  }

  // screens that switch on when the page goes live: hero image + the product tiles.
  // Each renders top to bottom behind an accent scan line, the way a page paints.
  const screenMat = tex => new THREE.ShaderMaterial({
    uniforms: { map: { value: tex }, uReveal: { value: 0 }, uAccent: { value: col('accent') } },
    vertexShader: /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D map; uniform float uReveal; uniform vec3 uAccent; varying vec2 vUv;
      void main() {
        float y = 1.0 - vUv.y;
        if (y > uReveal) discard;
        vec4 t = texture2D(map, vUv);
        float scan = smoothstep(uReveal - .08, uReveal, y) * step(uReveal, .999);
        gl_FragColor = vec4(mix(t.rgb, uAccent, scan * .8), 1.0);
        #include <colorspace_fragment>
      }`,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const glass = [];
  const pane = (x0, z0, x1, z1, y, paint, parent = page) => {
    const m = screenMat(canvasTex(x1 - x0, z1 - z0, paint, 40));
    glassMats.push(m);
    const g = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), m);
    g.rotation.x = -Math.PI / 2; g.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); g.visible = false;
    parent.add(g); return g;
  };
  for (let i = 0; i < 8; i++) { const [x0, z0, x1] = TILE(i); glass.push(pane(x0 + 1, z0 + 1, x1 - 1, z0 + 6, top + 1.42, SCREENS[i])); }

  // canvases paint with the site's own type once it has loaded
  if (document.fonts) {
    Promise.all(['300 40px Archivo', '400 40px Archivo', '500 40px Archivo', '400 40px "IBM Plex Mono"', '500 40px "IBM Plex Mono"'].map(f => document.fonts.load(f).catch(() => {})))
      .then(() => { PAINT.forEach(f => f()); dirty = true; });
  }

  /* ---- prefabricated parts the crane sets in place ---- */
  const RIG = 3.4, Hc = 15;
  function prefab(w, d, h, extra = []) {
    const g = piece([box(w, h, d, 0, 0, 0), ...extra], pieceMass, pieceLine);
    g.userData.size = [w, d, h];
    page.add(g); return g;
  }
  const logo = prefab(8, 3, 1.6);
  const navCta = prefab(8, 3, 1.6);
  const heroCta = prefab(11, 3, 1.8);
  const aiBar = prefab(28, 2.8, 1.4, [new THREE.OctahedronGeometry(.9, 0).translate(-12, 2.4, 0).toNonIndexed()]);
  const heroImg = prefab(HERO[2] - HERO[0], HERO[3] - HERO[1], 2.4);
  { // the mark in relief on the hero image
    const s = MK.r / R;
    const disc = new THREE.Shape(v2(circlePts(R).map(([x, y]) => [x * s, y * s])));
    disc.holes.push(new THREE.Path(v2(holePts(MARK_A).map(([x, y]) => [x * s, y * s]))));
    const g = extrude(disc, .7, 2.4); g.translate(MK.x - (HERO[0] + HERO[2]) / 2, 0, MK.z - (HERO[1] + HERO[3]) / 2);
    const m = new THREE.Mesh(g, pieceMass); m.castShadow = m.receiveShadow = true;
    heroImg.add(m, new THREE.LineSegments(new THREE.EdgesGeometry(g, 24), pieceLine));
    const hw = (HERO[2] - HERO[0]) / 2 - 1, hd = (HERO[3] - HERO[1]) / 2 - 1;
    glass.unshift(pane(-hw, -hd, hw, hd, 2.41, heroScreen, heroImg));
  }
  // the prefabricated parts arrive printed
  { const [lw, ld, lh] = logo.userData.size; decal([-lw / 2, -ld / 2, lw / 2, ld / 2], lh, DECALS.logo, { clip: [], parent: logo }); }
  { const [w, d, h] = navCta.userData.size; decal([-w / 2, -d / 2, w / 2, d / 2], h, DECALS.navcta, { clip: [], parent: navCta }); }
  { const [w, d, h] = heroCta.userData.size; decal([-w / 2, -d / 2, w / 2, d / 2], h, DECALS.herocta, { clip: [], parent: heroCta }); }
  { const [w, d, h] = aiBar.userData.size; decal([-w / 2, -d / 2, w / 2, d / 2], h, DECALS.aibar, { clip: [], parent: aiBar }); }
  const at = (x, y, z) => new THREE.Vector3(x, y, z);
  const STACK = [-40, -52];
  const LIFTS = [
    { k: logo, from: at(STACK[0], 5.2, STACK[1]), r0: Math.PI / 2, to: at(-36, top, -22), s: .275, e: .318 },
    { k: navCta, from: at(STACK[0], 3.6, STACK[1]), r0: Math.PI / 2, to: at(36, top, -22), s: .318, e: .362 },
    { k: heroImg, from: at(27, .4, -60), r0: 0, to: at((HERO[0] + HERO[2]) / 2, top, (HERO[1] + HERO[3]) / 2), s: .362, e: .418 },
    { k: heroCta, from: at(STACK[0], 1.8, STACK[1]), r0: Math.PI / 2, to: at(-34.5, top, 1.5), s: .418, e: .456 },
    { k: aiBar, from: at(STACK[0], .4, STACK[1]), r0: Math.PI / 2, to: at(-10, top, -22), s: .47, e: .53 },
  ];
  LIFTS.forEach((L, i) => {
    const h = L.k.userData.size[2];
    L.B = L.from.clone().add(at(0, h + RIG, 0));
    L.C = L.to.clone().add(at(0, h + RIG, 0));
    L.A = i ? LIFTS[i - 1].C : at(-18, Hc, -40);
    L.k.position.copy(L.from); L.k.rotation.y = L.r0; L.k.visible = false;
  });
  const prefabs = LIFTS.map(L => L.k);

  /* ---- AI: wiring run through the gutters of the finished page ---- */
  const tubes = [], outlets = [];
  const tagged = (g, idx) => { g.setAttribute('aIdx', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(idx), 1)); return g; };
  const yW = top + .2;
  const run = (x0, z0, x1, z1, idx) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    tubes.push(tagged(new THREE.TubeGeometry(new THREE.LineCurve3(at(x0, yW, z0), at(x1, yW, z1)), Math.max(4, Math.ceil(len * 2)), .16, 6), idx));
  };
  const outlet = (x, z, h, idx) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(.48, .48, .16, 20), accentMat);
    m.position.set(x, top + h + .09, z); m.userData.idx = idx; m.visible = false; page.add(m); outlets.push(m);
  };
  run(-10, -20.6, -10, -19, 0);
  run(-10, -19, -43, -19, 1); run(-10, -19, 43, -19, 1);
  run(-32.9, -19, -32.9, -20.5, 2); outlet(-32.9, -21.4, 1.6, 2.3);   // at the edge, clear of the printed logo
  run(39.1, -19, 39.1, -20.5, 2); outlet(39.1, -21.4, 1.6, 2.3);
  run(-1, -19, -1, 5.1, 2);
  run(-1, -15, -5.5, -15, 3); outlet(-7, -15, 1.6, 3.3);
  run(-1, -6.75, 2, -6.75, 3); outlet(4, -6.75, 2.4, 3.3);
  run(-1, 5.1, -43, 5.1, 3); run(-1, 5.1, 43, 5.1, 3);
  run(-34.5, 5.1, -34.5, 3, 4); outlet(-34.5, 1.5, 1.8, 4.3);
  [-20.667, 0, 20.667].forEach(x => run(x, 5.1, x, 31.5, 4));
  run(0, 20.75, -42, 20.75, 4.6); run(0, 20.75, 42, 20.75, 4.6);
  for (let i = 0; i < 8; i++) {
    const [x0, z0, x1] = TILE(i), c = i % 4, zz = z0 + 3.5, idx = 5 + Math.floor(i / 4) * .5;
    const [dx, ex] = c === 0 ? [-20.667, x1] : c === 1 ? [0, x1] : c === 2 ? [0, x0] : [20.667, x0];
    run(dx, zz, ex, zz, idx);
    outlet(ex + (ex < dx ? -1.6 : 1.6), zz, 1.4, idx + .4);
  }
  const conduitGeo = mergeGeometries(tubes);
  const conduits = new THREE.Mesh(conduitGeo, conduitMat);
  const u = conduitMat.uniforms;
  const hiddenMat = new THREE.ShaderMaterial({
    uniforms: { uDraw: u.uDraw, uTime: u.uTime, uColor: u.uColor, uOpacity: { value: .55 }, uHidden: { value: 1 } },
    vertexShader: conduitMat.vertexShader, fragmentShader: conduitMat.fragmentShader,
    transparent: true, depthWrite: false, depthFunc: THREE.GreaterDepth,
  });
  const conduitsHidden = new THREE.Mesh(conduitGeo, hiddenMat);
  conduitsHidden.renderOrder = 10;
  conduits.visible = conduitsHidden.visible = false;
  page.add(conduits, conduitsHidden);
  const WIRE_END = 6.2;

  /* ---- site works ---- */
  const stakeMat = new THREE.LineBasicMaterial({ color: col('ink'), transparent: true, opacity: 0 });
  const stringMat = new THREE.LineDashedMaterial({ color: col('accent'), transparent: true, opacity: 0, dashSize: .9, gapSize: .6 });
  const subMat = new THREE.LineDashedMaterial({ color: col('ink'), transparent: true, opacity: 0, dashSize: .55, gapSize: .45 });
  const craneMat = new THREE.LineBasicMaterial({ color: col('ink'), transparent: true, opacity: 0 });
  const hookMat = new THREE.LineBasicMaterial({ color: col('accent'), transparent: true, opacity: 0 });
  const segLines = (arr, mat, dashed) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    const l = new THREE.LineSegments(g, mat); if (dashed) l.computeLineDistances(); l.userData.n = arr.length / 3; return l;
  };

  // setting out: pegs on the page corners and on every column of the 12-column grid, strings between
  const COLX = []; for (let i = 0; i < 12; i++) { const xl = -40 + i * 6.8; COLX.push(xl, xl + 5.2); }
  const pegs = [[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1], ...COLX.flatMap(x => [[x, Z0 - 2.4], [x, Z1 + 2.4]])];
  const stk = [], str = [];
  pegs.forEach(([x, z]) => stk.push(x, 0, z, x, 2, z, x - .6, 1.6, z, x + .6, 1.6, z));
  for (let i = 0; i < 4; i++) { const a = pegs[i], b = pegs[(i + 1) % 4]; str.push(a[0], 1.6, a[1], b[0], 1.6, b[1]); }
  COLX.forEach(x => str.push(x, 1.6, Z0 - 2.4, x, 1.6, Z1 + 2.4));
  const stakesL = segLines(stk, stakeMat), stringsL = segLines(str, stringMat, true);
  scene.add(stakesL, stringsL);

  // footings under the slab, drawn dashed as hidden work is
  const subArr = [];
  const footPts = [];
  for (let x = X0 + 4; x <= X1 - 4 + .01; x += (PW - 8) / 6) for (let z = Z0 + 4; z <= Z1 - 4 + .01; z += (PD - 8) / 4) footPts.push([x, z]);
  const footG = mergeGeometries(footPts.map(([x, z]) => box(2.4, 1, 2.4, x, -2, z)));
  subArr.push(...new THREE.EdgesGeometry(footG, 30).attributes.position.array);
  footPts.forEach(([x, z]) => subArr.push(x, -2, z, x, -9, z));
  const subL = segLines(subArr, subMat, true);
  scene.add(subL);

  // the tower crane behind the page
  const CX = 0, CZ = -46;
  const crane = new THREE.Group(); crane.position.set(CX, 0, CZ); scene.add(crane);
  const BAY = 2.4, NB = 11, MW = 1.2, JIBY = NB * BAY;
  const mastArr = [];
  for (let k = 0; k < NB; k++) {
    const y0 = k * BAY, y1 = y0 + BAY, c = [[-MW, -MW], [MW, -MW], [MW, MW], [-MW, MW]];
    c.forEach(([x, z]) => mastArr.push(x, y0, z, x, y1, z));
    c.forEach(([x, z], i) => { const [x2, z2] = c[(i + 1) % 4]; mastArr.push(x, y1, z, x2, y1, z2); });
    c.forEach(([x, z], i) => { const [x2, z2] = c[(i + 1) % 4]; if (k % 2) mastArr.push(x, y0, z, x2, y1, z2); else mastArr.push(x2, y0, z2, x, y1, z); });
  }
  const mast = segLines(mastArr, craneMat); crane.add(mast);
  crane.add(segLines(new THREE.EdgesGeometry(new THREE.BoxGeometry(6, 1.2, 6).translate(0, .6, 0)).attributes.position.array, craneMat));
  const jib = new THREE.Group(); crane.add(jib);
  const JL = 64, CJ = 16, jibArr = [];
  jibArr.push(-CJ, 0, -1, JL, 0, -1, -CJ, 0, 1, JL, 0, 1, -CJ, 2.2, 0, JL - 2.5, 2.2, 0);
  for (let x = -CJ; x < JL - 2.4; x += 2.5) {
    jibArr.push(x, 0, -1, x, 0, 1, x, 0, -1, x + 1.25, 2.2, 0, x, 0, 1, x + 1.25, 2.2, 0, x + 1.25, 2.2, 0, x + 2.5, 0, -1, x + 1.25, 2.2, 0, x + 2.5, 0, 1);
  }
  jibArr.push(-MW, 0, -MW, 0, 9, 0, MW, 0, MW, 0, 9, 0, -MW, 0, MW, 0, 9, 0, MW, 0, -MW, 0, 9, 0, 0, 9, 0, JL * .72, 2.2, 0, 0, 9, 0, -CJ, 2.2, 0);
  jib.add(segLines(jibArr, craneMat));
  jib.add(segLines(new THREE.EdgesGeometry(new THREE.BoxGeometry(3.4, 2.6, 2.6).translate(-CJ + 2, -1.3, 0)).attributes.position.array, craneMat));
  jib.add(segLines(new THREE.EdgesGeometry(new THREE.BoxGeometry(2.2, 2.2, 2.2).translate(2.4, -1.1, 1.6)).attributes.position.array, craneMat));
  const trolley = segLines(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.6, .6, 2.2).translate(0, -.3, 0)).attributes.position.array, craneMat);
  jib.add(trolley);
  // cable + slings live in world space: 1 cable + 4 slings
  const rigGeo = new THREE.BufferGeometry(); rigGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(30), 3));
  const rig = new THREE.LineSegments(rigGeo, hookMat); rig.frustumCulled = false; scene.add(rig);
  const hookBlock = segLines(new THREE.EdgesGeometry(new THREE.BoxGeometry(.9, 1.1, .9).translate(0, .55, 0)).attributes.position.array, hookMat);
  scene.add(hookBlock);

  // the gantry: rides rails down both sides of the page, laying each row as it passes
  const site = new THREE.Group(); scene.add(site);
  const siteMass = draftify(new THREE.MeshLambertMaterial({ color: col('stone'), polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
  const siteLine = new THREE.LineBasicMaterial({ color: col('ink'), transparent: true });
  const helmetMat = new THREE.MeshBasicMaterial({ color: col('accent') });
  const solid = geos => {
    const g = new THREE.Group(), merged = mergeGeometries(geos);
    const m = new THREE.Mesh(merged, siteMass); m.castShadow = m.receiveShadow = true;
    g.add(m, new THREE.LineSegments(new THREE.EdgesGeometry(merged, 24), siteLine));
    return g;
  };
  const GX = PW / 2 + 3.5, GH = 8;
  const rails = solid([box(.5, .3, PD + 8, -GX, 0, 0), box(.5, .3, PD + 8, GX, 0, 0)]);
  site.add(rails); rails.visible = false;
  const gantry = new THREE.Group(); site.add(gantry);
  gantry.add(solid([-GX, GX].flatMap(x => [box(1.2, .8, 5.6, x, 0, 0), box(.6, GH, .6, x, .8, -2), box(.6, GH, .6, x, .8, 2), box(.6, .6, 4.6, x, GH * .55, 0)]).concat([box(GX * 2 + 1, .8, .8, 0, GH + .8, -.9), box(GX * 2 + 1, .8, .8, 0, GH + .8, .9)])));
  const carriage = solid([box(3.2, 1.6, 2.8, 0, GH - .4, 0), box(.55, GH - PL - 3, .55, 0, PL + 2.6, 0), box(1.4, .5, 1.4, 0, PL + 2.1, 0)]);
  gantry.add(carriage);
  const headMat = new THREE.MeshBasicMaterial({ color: col('accent') });
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.5, .2, 1.5), headMat); head.position.y = PL + 2; carriage.add(head);
  gantry.visible = false;

  /* ---- plant, vehicles, people ---- */
  const cylX = (r1, r2, h, x, y, z, seg = 14) => { const g = new THREE.CylinderGeometry(r1, r2, h, seg); g.rotateZ(Math.PI / 2); g.translate(x, y, z); return g.toNonIndexed(); };
  const wheel = (x, z) => { const g = new THREE.CylinderGeometry(.55, .55, .45, 14); g.rotateX(Math.PI / 2); g.translate(x, .55, z); return g.toNonIndexed(); };
  const place = (obj, x, z, ry = 0) => { obj.position.set(x, 0, z); obj.rotation.y = ry; obj.visible = false; site.add(obj); return obj; };
  const faceAt = (x, z, tx = 0, tz = 0) => Math.atan2(-(tz - z), tx - x);   // +x of a model looks at (tx, tz)
  const chassis = () => [box(10, .5, 2.4, 0, .75, 0), box(2.3, 2.4, 2.5, 3.75, 1.25, 0), box(.5, .9, 2.5, 5.1, .75, 0),
    ...[-3.6, -2.4, 3.7].flatMap(x => [wheel(x, 1.2), wheel(x, -1.2)])];
  function mixerTruck() {
    const t = solid([...chassis(), box(1, 1.4, 1.6, -4.4, 1.25, 0)]);
    const pivot = new THREE.Group(); pivot.position.set(-1.2, 3.05, 0); pivot.rotation.z = -.2;
    const drumG = new THREE.CylinderGeometry(1.4, .85, 5.4, 16).toNonIndexed(); drumG.rotateZ(Math.PI / 2);
    const drum = solid([drumG, box(5.2, .14, .14, 0, 1.1, 0), box(5.2, .14, .14, 0, -1.24, 0)]);
    pivot.add(drum); t.add(pivot); t.userData.drum = drum;
    return t;
  }
  function flatbed() {
    // brings the prefabricated parts: slabs of UI stacked on the bed
    return solid([...chassis(), box(7.4, .3, 2.5, -1.3, 1.25, 0), box(6.4, .7, 2.2, -1.3, 1.55, 0), box(5.2, .6, 2, -1.3, 2.25, 0), box(3.6, .5, 1.8, -1.6, 2.85, 0)]);
  }
  function pumpTruck() {
    const t = solid([...chassis(), box(1.8, 1.1, 1.8, -1.4, 1.25, 0), box(2.6, .3, .5, -1.4, .75, 2), box(2.6, .3, .5, -1.4, .75, -2)]);
    const yaw = new THREE.Group(); yaw.position.set(-1.4, 2.35, 0); t.add(yaw);
    const seg = (L, w) => { const g = new THREE.Group(); g.add(solid([box(L, w, w, L / 2, -w / 2, 0)])); return g; };
    const s1 = seg(20, .55), s2 = seg(18, .45), s3 = seg(5, .25);
    s2.position.x = 20; s3.position.x = 18;
    yaw.add(s1); s1.add(s2); s2.add(s3);
    t.userData = { yaw, s1, s2, s3 };
    return t;
  }
  function excavator() {
    const t = solid([box(4.8, .9, .9, 0, 0, 1.2), box(4.8, .9, .9, 0, 0, -1.2)]);
    const house = new THREE.Group(); house.position.y = .9; t.add(house);
    house.add(solid([box(3.2, 1.5, 2.5, -.4, 0, 0), box(1.3, 1.4, 1.1, .8, 1.5, .6)]));
    const boom = new THREE.Group(); boom.position.set(1.1, 1.2, -.45); house.add(boom);
    boom.add(solid([box(4.6, .5, .5, 2.3, -.25, 0)]));
    const stick = new THREE.Group(); stick.position.x = 4.6; boom.add(stick);
    stick.add(solid([box(3.2, .38, .38, 1.6, -.19, 0)]));
    const bucket = new THREE.Group(); bucket.position.x = 3.2; stick.add(bucket);
    bucket.add(solid([box(1, .9, 1.1, .3, -.7, 0)]));
    t.userData = { house, boom, stick, bucket };
    return t;
  }
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const cabins = place(solid([box(9, 2.8, 3.2, 0, 0, 0), box(9, 2.8, 3.2, 0, 2.8, 0), box(.2, 2.8, 1.2, 4.6, 0, 2.2)]), -60, 34, .35);
  const pallets = place(solid([[-1.5, 0], [0, 0], [1.5, 0], [-.75, 1.4], [.75, 1.4]].map(([x, z]) => box(1.3, 1.1, 1.3, x, 0, z)).concat([box(1.3, 1.1, 1.3, -.75, 1.1, 0), box(1.3, 1.1, 1.3, .75, 1.1, 0)])), -28, 46, .4);
  const dunnage = place(solid([box(1, .4, 30, STACK[0] - 2, 0, STACK[1]), box(1, .4, 30, STACK[0] + 2, 0, STACK[1]), box(40, .4, 1, 27, 0, -54), box(40, .4, 1, 27, 0, -66)]), 0, 0);
  const cones = place(solid([-4, 4].flatMap(x => [58, 62, 66].map(z => { const g = new THREE.ConeGeometry(.35, .95, 8).toNonIndexed(); g.translate(x, .48, z); return g; }))), 0, 0);
  const hoardG = [];
  for (let a = 14; a <= 166; a += 4) {
    if (Math.abs(a - 90) < 6.5) continue;
    const t = a * D2R, g = new THREE.BoxGeometry(4.8, 2.4, .2); g.rotateY(-t + Math.PI / 2); g.translate(68 * Math.cos(t), 1.2, 68 * Math.sin(t)); hoardG.push(g.toNonIndexed());
  }
  const hoarding = place(solid(hoardG), 0, 0);
  const exc = place(excavator(), 54, 18, faceAt(54, 18, 30, 26));
  const mixer = place(mixerTruck(), 0, 0, Math.PI / 2);
  const pump = place(pumpTruck(), 0, 0, Math.PI / 2);
  const bed = place(flatbed(), 0, 0, Math.PI / 2);
  const workers = Array.from({ length: 16 }, (_, i) => {
    const w = new THREE.Group();
    w.add(solid([box(.55, 1.6, .38, 0, 0, 0)]));
    const hat = new THREE.Mesh(new THREE.BoxGeometry(.5, .32, .5), helmetMat); hat.position.y = 1.78; w.add(hat);
    const onSlab = i % 2 === 1;
    // on the slab they stand in the gutters; off it, along the front of the site
    const x = onSlab ? [-20.667, 0, 20.667, -1, -43, 43, -30, 30][i >> 1] : -50 + rnd() * 100;
    const z = onSlab ? [-8, 14, 26, -10, 18, 0, 5.1, 20.75][i >> 1] : 38 + rnd() * 14;
    w.userData = { x, z, y: onSlab ? PL : 0, onSlab, ph: rnd() * 6.28, sp: 30 + rnd() * 50 };
    return place(w, x, z);
  });
  const VISITS = {
    mixer: [[.13, .155, .2, .225, 6, 50], [.2, .215, .235, .25, 6, 50]],
    pump: [[.135, .16, .23, .25, -9, 50]],
    bed: [[.235, .26, .44, .46, 14, 52]],
  };
  function drive(obj, list, p) {
    const v = list.find(([a, , , d]) => p >= a && p <= d);
    obj.visible = !!v;
    if (!v) return 0;
    const [a, b, c, d, px, pz] = v, tin = easeIO(range(p, a, b)), tout = easeIO(range(p, c, d));
    const z0 = 150;
    obj.position.set(lerp(lerp(0, px, range(tin, .7, 1)), 0, range(tout, 0, .3)), 0, lerp(lerp(z0, pz, tin), z0, tout));
    return range(p, b, b + .01) * (1 - range(p, c - .01, c));
  }
  // no trees: this is a page being built, not a building in a landscape
  const flora = [];
  for (let i = 0; i < 0; i++) {
    let x, z; do { const a = rnd() * Math.PI * 2, r = 74 + rnd() * 12; x = r * Math.cos(a); z = r * .8 * Math.sin(a); } while (z < -40 || Math.abs(x) < 10);
    const g = piece([box(.35, 3.2, .35, 0, 0, 0), new THREE.IcosahedronGeometry(2.4, 0).translate(0, 5, 0)], siteMass, siteLine);
    g.position.set(x, 0, z); g.userData.s = .8 + rnd() * .5; g.scale.setScalar(.001); scene.add(g); flora.push(g);
  }

  /* shadow catcher */
  // cast shadow on the ground is hatched, as it would be on a drawing
  const shadowMat = new THREE.ShadowMaterial({ color: col('ink'), transparent: true, opacity: 0 });
  shadowMat.onBeforeCompile = sh => {
    sh.uniforms.uDpr = DU.uDpr;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uDpr;\n${HATCH}`)
      .replace('gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );', 'float s = 1.0 - getShadowMask(); gl_FragColor = vec4( color, opacity * s * (.12 + .5 * hatchAt(5.0)) );');
  };
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), shadowMat);
  catcher.rotation.x = -Math.PI / 2; catcher.position.y = -.01; catcher.receiveShadow = true;
  scene.add(catcher);

  /* ---- the wireframe, drawn on the ground ---- */
  const lineSet = () => { const s = []; return { s, L: (a, b) => s.push(a[0], .04, a[1], b[0], .04, b[1]) }; };
  const loop = (L, pts) => pts.forEach((p, i) => L(p, pts[(i + 1) % pts.length]));
  const rect = (L, x0, z0, x1, z1) => loop(L, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);

  const plan = lineSet();
  const tags = [];   // named runs of the plan, so the intro can draw it part by part
  const tag = n => tags.push({ n, i: plan.s.length / 6 });
  const markW = ([x, y]) => [MK.x + x * MK.r / R, MK.z - y * MK.r / R];
  tag('mark');
  loop(plan.L, circlePts(R, 120).map(markW));
  loop(plan.L, holePts(MARK_A).map(markW));
  const markSegs = plan.s.length / 6;
  tag('page'); loop(plan.L, rrPts(X0, Z0, X1, Z1, 2.5));
  tag('chrome'); plan.L([X0, -27.6], [X1, -27.6]);
  tag('dots'); [-40.5, -38, -35.5].forEach(x => loop(plan.L, circlePts(.75, 14).map(([a, b]) => [a + x, b - 30])));
  const COMP_N = ['address', 'nav1', 'nav2', 'nav3', 'head1', 'head2', 'para1', 'para2', 'para3', 'btn2', 'sechead'];
  COMP.slice(1).forEach(([x0, z0, x1, z1], i) => { tag(COMP_N[i]); rect(plan.L, x0, z0, x1, z1); });
  const LIFT_N = ['logo', 'navcta', 'heroimg', 'herocta', 'aibar'];
  LIFTS.forEach((L, i) => { tag(LIFT_N[i]); const [w, d] = L.k.userData.size; rect(plan.L, L.to.x - w / 2, L.to.z - d / 2, L.to.x + w / 2, L.to.z + d / 2); });
  for (let i = 0; i < 8; i++) {
    const [x0, z0, x1, z1] = TILE(i);
    tag(`tile${i}`);
    rect(plan.L, x0, z0, x1, z1);
    rect(plan.L, x0 + 1, z0 + 1, x1 - 1, z0 + 6);
    plan.L([x0 + 1, z0 + 1], [x1 - 1, z0 + 6]); plan.L([x0 + 1, z0 + 6], [x1 - 1, z0 + 1]);   // image placeholder
    rect(plan.L, x0 + 1, z0 + 7, x0 + 10, z0 + 8.2);
  }
  tag('end');
  const cons = lineSet();
  COLX.forEach(x => cons.L([x, Z0 - 4], [x, Z1 + 4]));
  [-27.6, -19, 5.1, 20.75].forEach(z => cons.L([X0 - 4, z], [X1 + 4, z]));
  const dim = lineSet();
  const zT = Z0 - 5.5, xL = X0 - 5.5;
  dim.L([X0, Z0 - 1], [X0, zT - 2]); dim.L([X1, Z0 - 1], [X1, zT - 2]);
  dim.L([X0 - 2, zT], [X1 + 2, zT]);
  [X0, X1].forEach(x => dim.L([x - 1.1, zT + 1.1], [x + 1.1, zT - 1.1]));
  dim.L([X0 - 1, Z0], [xL - 2, Z0]); dim.L([X0 - 1, Z1], [xL - 2, Z1]);
  dim.L([xL, Z0 - 2], [xL, Z1 + 2]);
  [Z0, Z1].forEach(z => dim.L([xL - 1.1, z + 1.1], [xL + 1.1, z - 1.1]));

  function lines(set, mat, dashed) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(set.s, 3));
    const l = new THREE.LineSegments(g, mat); if (dashed) l.computeLineDistances();
    l.userData.n = set.s.length / 3; g.setDrawRange(0, 0); scene.add(l); return l;
  }
  const consL = lines(cons, consMat, true), planL = lines(plan, planMat), dimL = lines(dim, dimMat);
  const MARK_F = markSegs / (plan.s.length / 6);
  const drawLines = (l, t) => l.geometry.setDrawRange(0, Math.floor(l.userData.n * t / 2) * 2);

  /* ---- DOM links ---- */
  const annoEls = Object.fromEntries([...pin.querySelectorAll('.anno')].map(el => [el.dataset.a, el]));
  const annoAt = { w: at(0, .04, zT), h: at(xL, .04, 0), col: at(COLX[0] + 2.6, .04, Z1 + 8.6) };
  const acts = [...pin.querySelectorAll('.act')];
  const steps = pin.querySelector('.steps'), stepLis = [...steps.children];
  const heroEl = pin.querySelector('.hero');
  const coEls = [...pin.querySelectorAll('.co')];
  const leaders = pin.querySelector('.leaders');
  leaders.replaceChildren();
  leaders.style.display = 'none';   // each tile now carries its own number and name
  // each lit tile carries its number; the list on the right says what it is
  const leadEls = coEls.map((_, i) => {
    const g = document.createElementNS(NS, 'g'), c = document.createElementNS(NS, 'circle'), t = document.createElementNS(NS, 'text');
    c.setAttribute('r', '10'); t.setAttribute('text-anchor', 'middle'); t.setAttribute('dy', '3.6'); t.setAttribute('class', 'tag-n');
    t.textContent = String(i + 1).padStart(2, '0'); g.append(c, t); leaders.append(g); return { g };
  });
  const v3 = new THREE.Vector3();
  const toScreen = vec => { vec.project(cam); return [(vec.x * .5 + .5) * Wd, (-vec.y * .5 + .5) * Hd]; };

  let Wd = 1, Hd = 1;
  /* phones and tablets: the drawing is fitted into the free band between the words, measured
     from the real layout (nav above / the hero's word block below, then the big word above /
     the act panel below), so nothing is ever drawn under text. Wide screens keep the composed framing. */
  let FIT = false, PORT = false, coW = 0, padX = 20;
  const BAND = { hero: [0, 0, 1, 1], acts: [0, 0, 1, 1] };   // [left, top, right, bottom] in pin px
  const giantEl = pin.querySelector('.giant'), actsEl = pin.querySelector('.acts');
  const heroSide = pin.querySelector('.hero-side'), heroTitle = pin.querySelector('.hero-title');
  function measure() {
    FIT = Wd < 1180 || Wd / Hd < 1;
    PORT = Wd / Hd < 1 && Wd <= 1100;
    pin.classList.toggle('is-fit', FIT);
    const pad = padX = parseFloat(getComputedStyle(giantEl).left) || 20;
    const navB = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 76;
    // the pin is as tall as the screen with the browser bars hidden; the words stand on the part that shows
    const vis = Math.min(Hd, innerHeight);
    const gB = giantEl.offsetTop + Math.max(...[...giantEl.children].map(e => e.offsetHeight));
    const aT = actsEl.offsetTop - Math.max(...acts.map(e => e.offsetHeight));
    const aR = actsEl.offsetLeft + actsEl.offsetWidth;
    const hT = Math.min(heroSide.offsetTop, heroTitle.offsetTop);        // top of the hero's word block
    const sR = heroSide.offsetLeft + heroSide.offsetWidth;
    coW = Math.max(...coEls.map(e => e.offsetWidth));
    if (PORT) {
      // room above the page for its "1 440 px" dimension
      BAND.hero = [14, navB + 34, Wd - 14, hT - 20];
      BAND.acts = [14, gB + 18, Wd - 14, aT - 18];
    } else {
      // landscape: the words hold the left column; the drawing takes the right, and only drops
      // below the big word / stops above the headline where those actually reach across
      const gR = giantEl.offsetLeft + Math.max(...[...giantEl.children].map(e => e.offsetWidth));
      const tR = heroTitle.offsetLeft + heroTitle.offsetWidth;
      const hl = sR + 28, al = aR + 28;
      BAND.hero = [hl, navB + 24, Wd - pad, tR > hl ? heroTitle.offsetTop - 12 : vis - 20];
      BAND.acts = [al, gR > al ? gB + 14 : navB, Wd - pad, vis - 20];
    }
  }
  function resize() { Wd = pin.clientWidth; Hd = pin.clientHeight; renderer.setSize(Wd, Hd, false); measure(); dirty = true; }
  // the words around the drawing settle late (web fonts, traced type sizing itself): re-measure whenever any of them changes size
  if (window.ResizeObserver) { const ro = new ResizeObserver(() => { measure(); dirty = true; }); [heroSide, heroTitle, ...giantEl.children, ...acts].forEach(e => ro.observe(e)); }
  document.fonts?.ready.then(() => { measure(); dirty = true; });
  // what the fitted framing keeps in view: the page itself, from its footings to the parts set on it,
  // and (while it stands) the crane's mast head, so the crane never climbs into the big word
  const FITPTS = [];
  for (const x of [X0 - 3, X1 + 3]) for (const z of [Z0 - 3, Z1 + 3]) for (const y of [0, top + 7]) FITPTS.push(new THREE.Vector3(x, y, z));
  const EXTRA = [], exA = new THREE.Vector3(), exB = new THREE.Vector3();
  const camR = new THREE.Vector3(), camU = new THREE.Vector3(), dv = new THREE.Vector3();
  function fitCam(band) {
    cam.updateMatrixWorld();
    camR.setFromMatrixColumn(cam.matrixWorld, 0); camU.setFromMatrixColumn(cam.matrixWorld, 1);
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const P of FITPTS.concat(EXTRA)) {
      dv.subVectors(P, cam.position);
      const u = dv.dot(camR), w = dv.dot(camU);
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, w); v1 = Math.max(v1, w);
    }
    const [l, t, r, b] = band;
    const k = Math.min(Math.max(40, r - l) / (u1 - u0), Math.max(40, b - t) / (v1 - v0));   // px per world unit
    const left = (u0 + u1) / 2 - (l + r) / 2 / k, topW = (v0 + v1) / 2 + (t + b) / 2 / k;
    cam.left = left; cam.right = left + Wd / k; cam.top = topW; cam.bottom = topW - Hd / k;
  }

  /* ---- state ---- */
  const intro = { cons: reduced ? 1 : 0, plan: reduced ? 1 : 0, dim: reduced ? 1 : 0, anno: reduced ? 1 : 0 };
  let q = 0, qs = 0, mx = 0, my = 0, act = -2, dirty = true, visible = true, lastShadow = -1, onGiant = null, hold = false;
  const v = new THREE.Vector3();
  const SHEETS = [['01', 'Wireframe', '1 : 16'], ['02', 'Ground work', 'Axonometric'], ['03', 'The build', 'Axonometric'], ['04', 'Wiring in AI', 'Axonometric'], ['05', 'Live', 'Axonometric']];

  function setAct(a) {
    if (a === act) return;
    acts.forEach((el, i) => el.classList.toggle('is-on', i === a));
    stepLis.forEach((el, i) => { el.classList.toggle('is-on', i === a); el.classList.toggle('is-done', i < a); });
    steps.classList.toggle('is-on', a >= 0);
    act = a;
  }
  const regEl = document.querySelector('#work');
  const inBuild = () => { const r = buildEl.getBoundingClientRect(); return r.top < innerHeight * .5 && regEl.getBoundingClientRect().top > innerHeight * .5; };

  // hook path for one lift: travel empty → pick up → slew with the load → set it down
  const polar = (A, B, t, out) => {
    const ax = A.x - CX, az = A.z - CZ, bx = B.x - CX, bz = B.z - CZ;
    let a0 = Math.atan2(az, ax), a1 = Math.atan2(bz, bx);
    if (a1 - a0 > Math.PI) a1 -= Math.PI * 2; if (a0 - a1 > Math.PI) a1 += Math.PI * 2;
    const a = lerp(a0, a1, t), r = lerp(Math.hypot(ax, az), Math.hypot(bx, bz), t);
    return out.set(CX + r * Math.cos(a), lerp(A.y, B.y, t), CZ + r * Math.sin(a));
  };
  const PARK = new THREE.Vector3(CX + 40, Hc, CZ - 22);
  const hookP = new THREE.Vector3(), tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
  function liftState(p) {
    let L = null;
    for (const l of LIFTS) if (p >= l.s) L = l;
    let carry = null, k = 0;
    if (!L) hookP.copy(LIFTS[0].A);
    else if (p >= L.e && L === LIFTS[LIFTS.length - 1]) {
      // job done: hook up, then the jib swings round to park, clear of the page
      const t = range(p, L.e, L.e + .03);
      if (t < .35) hookP.lerpVectors(L.C, tmpA.set(L.C.x, Hc, L.C.z), easeIO(t / .35));
      else polar(tmpA.set(L.C.x, Hc, L.C.z), PARK, easeIO(range(t, .35, 1)), hookP);
    }
    else if (p >= L.e) hookP.copy(L.C);
    else {
      const t = range(p, L.s, L.e);
      const up = (V, y) => tmpA.set(V.x, y, V.z);
      if (t < .08) hookP.lerpVectors(L.A, up(L.A, Hc), easeIO(t / .08));
      else if (t < .24) polar(up(L.A, Hc), tmpB.set(L.B.x, Hc, L.B.z), easeIO(range(t, .08, .24)), hookP);
      else if (t < .32) hookP.lerpVectors(tmpB.set(L.B.x, Hc, L.B.z), L.B, easeIO(range(t, .24, .32)));
      else if (t < .42) { hookP.lerpVectors(L.B, tmpB.set(L.B.x, Hc, L.B.z), easeIO(range(t, .32, .42))); carry = L; k = 0; }
      else if (t < .8) { polar(tmpB.set(L.B.x, Hc, L.B.z), up(L.C, Hc), easeIO(range(t, .42, .8)), hookP); carry = L; k = easeIO(range(t, .42, .8)); }
      else { hookP.lerpVectors(up(L.C, Hc), L.C, easeIO(range(t, .8, 1))); carry = L; k = 1; }
    }
    return { carry, k };
  }

  /* camera framing per stage: [progress, look-at x, look-at z, zoom (−: closer)] */
  const CAMK = [
    [0, 0, 0, 0], [.07, 0, 0, 0], [.2, 0, 0, -2],
    [.27, 0, -6, -8], [.44, 0, 6, -8],              // follow the gantry down the page
    [.5, -4, -10, -14], [.56, -2, -6, -10],         // in on the assistant being set
    [.66, 0, 0, -2],                                // the wiring, whole page
    [.8, 0, 0, -5], [1, 0, 2, -8],                  // live: a little closer, onto the work
  ];
  const camOut = [0, 0, 0];
  function camKey(p) {
    let i = 0; while (i < CAMK.length - 2 && p > CAMK[i + 1][0]) i++;
    const a = CAMK[i], b = CAMK[i + 1], t = easeIO(range(p, a[0], b[0]));
    for (let k = 0; k < 3; k++) camOut[k] = lerp(a[k + 1], b[k + 1], t);
    return camOut;
  }

  function apply(p, time) {
    const a = p < .07 ? -1 : p < .25 ? 0 : p < .465 ? 1 : p < .665 ? 2 : 3;
    setAct(a);
    if (inBuild()) setSheet(...SHEETS[a + 1]);

    /* hero */
    const heroOut = range(p, .012, .055);
    heroEl.style.opacity = (1 - heroOut).toFixed(3);
    heroEl.style.transform = heroOut ? `translateY(${(-24 * heroOut).toFixed(1)}px)` : '';
    heroEl.style.visibility = heroOut >= 1 ? 'hidden' : '';

    /* the wireframe: drawn on load, fades back as the page is built over it */
    drawLines(consL, intro.cons); drawLines(planL, intro.plan); drawLines(dimL, intro.dim);
    const planFade = range(p, .1, .24);
    consMat.opacity = .38 * (1 - .75 * planFade);
    planMat.opacity = 1 - .7 * planFade;
    dimMat.opacity = .7 * (1 - range(p, .03, .09));
    dimL.visible = dimMat.opacity > .01;

    /* 01 ground work: the slab is poured under a rising plane */
    const Y = lerp(-.4, PL + 2.8, easeIO(range(p, .14, .22)));
    lineY.constant = Y; massY.constant = Y - 2.4;
    slab.visible = Y > -.4;

    /* 02 the build: a plane sweeps down the page, the gantry rides on it */
    const Zs = lerp(Z0 - 1.5, Z1 + 6, range(p, .27, .44));
    lineZ.constant = Zs; massZ.constant = Zs - 5;
    comps.visible = Zs > Z0 - 1.4;
    const gIn = easeOut(range(p, .245, .27)) * (1 - easeIO(range(p, .445, .47)));
    const pop = (g, k) => { g.visible = k > .002; g.scale.setScalar(Math.max(.002, k)); };
    pop(gantry, gIn); rails.visible = gIn > 0; rails.scale.set(1, 1, Math.max(.002, gIn));
    gantry.position.z = clamp(Zs, Z0 - 1.5, Z1 + 1.5);
    carriage.position.x = (PW / 2 - 4) * Math.sin(p * 210);
    if (onGiant) onGiant(p);

    /* setting out + footings */
    const so = range(p, .075, .09) * (1 - range(p, .19, .23));
    stakeMat.opacity = .9 * so; stringMat.opacity = .9 * so;
    stakesL.geometry.setDrawRange(0, Math.floor(stakesL.userData.n * range(p, .075, .11) / 2) * 2);
    stringsL.geometry.setDrawRange(0, Math.floor(stringsL.userData.n * range(p, .085, .125) / 2) * 2);
    stakesL.visible = stringsL.visible = so > 0;
    subMat.opacity = .55 * range(p, .1, .11) * (1 - .6 * range(p, .66, .72));
    subL.geometry.setDrawRange(0, Math.floor(subL.userData.n * range(p, .1, .15) / 2) * 2);
    subL.visible = subMat.opacity > 0;

    /* the crane: climbs in, sets five parts, leaves */
    const craneIn = range(p, .15, .23), craneOut = range(p, .56, .64);
    const Hcr = JIBY * easeOut(craneIn) * (1 - easeIO(craneOut));
    const bays = Math.max(0, Math.ceil(Hcr / BAY));
    crane.visible = Hcr > .5;
    craneMat.opacity = .85 * range(p, .15, .17) * (1 - range(p, .6, .64));
    hookMat.opacity = craneMat.opacity;
    mast.geometry.setDrawRange(0, bays * 24);
    jib.position.y = bays * BAY;
    const jibOn = craneIn > .6 && craneOut < .5;
    jib.visible = rig.visible = hookBlock.visible = jibOn;
    const { carry, k: ck } = liftState(p);
    const dx = hookP.x - CX, dz = hookP.z - CZ;
    jib.rotation.y = Math.atan2(-dz, dx);
    const reach = Math.hypot(dx, dz);
    trolley.position.x = reach;
    hookBlock.position.copy(hookP);
    const ra = rigGeo.attributes.position.array;
    ra[0] = hookP.x; ra[1] = jib.position.y - .6; ra[2] = hookP.z; ra[3] = hookP.x; ra[4] = hookP.y + 1.1; ra[5] = hookP.z;
    for (let i = 6; i < 30; i++) ra[i] = ra[i % 3 + 3];   // slings collapse onto the hook when empty

    /* prefabricated parts: wait in the yard, ride the hook, sit where they belong */
    const yard = easeOut(range(p, .2, .23));
    LIFTS.forEach(L => {
      const g = L.k, [w, d, h] = g.userData.size;
      g.visible = yard > .002;
      if (!g.visible) return;
      g.scale.setScalar(Math.max(.002, p >= L.s ? 1 : yard));
      if (carry === L) {
        g.position.set(hookP.x, hookP.y - RIG - h, hookP.z);
        g.rotation.y = lerp(L.r0, 0, ck);
        // four slings from the hook to the top corners
        const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y);
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sz], i) => {
          const lx = sx * (w / 2 - .3), lz = sz * (d / 2 - .3), o = 6 + i * 6;
          ra[o] = hookP.x; ra[o + 1] = hookP.y; ra[o + 2] = hookP.z;
          ra[o + 3] = g.position.x + lx * c + lz * s; ra[o + 4] = g.position.y + h; ra[o + 5] = g.position.z - lx * s + lz * c;
        });
      } else if (p >= L.e) { g.position.copy(L.to); g.rotation.y = 0; }
      else { g.position.copy(L.from); g.rotation.y = L.r0; }
    });
    rigGeo.attributes.position.needsUpdate = true;

    /* the site at work */
    const solidT = easeIO(range(p, .67, .75));
    siteMass.emissive.copy(col('paper')).multiplyScalar(1 - solidT);
    siteLine.opacity = .92 * (1 - .78 * solidT);
    const siteO = range(p, .075, .09) * (1 - range(p, .64, .69));
    hoarding.visible = siteO > 0; hoarding.scale.set(1, Math.max(.002, easeOut(range(p, .08, .11)) * (1 - easeIO(range(p, .63, .68)))), 1);
    pop(cabins, easeOut(range(p, .085, .1)) * (1 - easeIO(range(p, .62, .66))));
    pop(cones, easeOut(range(p, .09, .105)) * (1 - easeIO(range(p, .62, .66))));
    pop(pallets, easeOut(range(p, .11, .125)) * (1 - easeIO(range(p, .44, .47))));
    dunnage.visible = yard > 0 && p < .6;
    pop(exc, easeOut(range(p, .095, .105)) * (1 - easeIO(range(p, .152, .165))));
    if (exc.visible) {
      const eu = exc.userData, w = p * 170;
      eu.house.rotation.y = .55 * Math.sin(p * 70);
      eu.boom.rotation.z = .3 + .28 * Math.sin(w);
      eu.stick.rotation.z = -1.15 + .35 * Math.sin(w + 1.1);
      eu.bucket.rotation.z = -.5 + .5 * Math.sin(w + 2);
    }
    drive(mixer, VISITS.mixer, p);
    if (mixer.visible) mixer.userData.drum.rotation.x = p * 420;
    drive(bed, VISITS.bed, p);
    const pour = drive(pump, VISITS.pump, p);
    if (pump.visible) {
      const pu = pump.userData;
      // two-bone reach for the pour point, sweeping across the slab
      const T = v3.set(-9 + 14 * Math.sin(p * 90), PL + 4, 22 + 8 * Math.cos(p * 70));
      const bx = pump.position.x, by = 2.35;
      const ddx = T.x - bx, ddz = T.z - (pump.position.z + 1.4), dy = T.y - by;
      const lx = -ddz, lz = ddx;
      const hh = Math.hypot(lx, lz), D = clamp(Math.hypot(hh, dy), 2, 37.5);
      const ce = clamp((D * D - 20 * 20 - 18 * 18) / (2 * 20 * 18), -1, 1), e = Math.acos(ce);
      const sh = Math.atan2(dy, hh) + Math.atan2(18 * Math.sin(e), 20 + 18 * Math.cos(e));
      const f = easeIO(pour);
      pu.yaw.rotation.y = lerp(0, Math.atan2(-lz, lx), f);
      pu.s1.rotation.z = lerp(.06, sh, f);
      pu.s2.rotation.z = lerp(-Math.PI + .08, -e, f);
      pu.s3.rotation.z = lerp(-Math.PI + .1, -Math.PI / 2 - (pu.s1.rotation.z + pu.s2.rotation.z) + Math.PI / 2 - Math.PI / 2, f);
    }
    workers.forEach((w, i) => {
      const wu = w.userData;
      const k = (wu.onSlab ? range(p, .23 + i * .002, .24 + i * .002) : range(p, .09 + i * .002, .1 + i * .002)) * (1 - range(p, .64, .66));
      pop(w, k);
      if (k > 0) {
        const r = wu.onSlab ? .8 : 2.2;
        w.position.set(wu.x + r * Math.sin(p * wu.sp + wu.ph), wu.y, wu.z + r * .6 * Math.cos(p * wu.sp * .7 + wu.ph));
        w.rotation.y = p * wu.sp * .5 + wu.ph;
      }
    });

    /* 03 AI: the wiring runs out from the assistant to every part it helps */
    const cd = range(p, .525, .645) * WIRE_END;
    u.uDraw.value = cd; u.uTime.value = time;
    conduits.visible = conduitsHidden.visible = cd > 0;
    outlets.forEach(o => { const k = easeOut(clamp((cd - o.userData.idx) * 3)); o.visible = k > 0; o.scale.setScalar(Math.max(.002, k)); });
    const sys = range(p, .5, .53) * (1 - range(p, .66, .7));

    /* 04 live: mass, light, screens on */
    MASS.forEach(m => m.emissive.copy(col('paper')).multiplyScalar(1 - solidT));
    hemi.intensity = P().hemiI * solidT;
    sun.intensity = P().sunI * solidT;
    catcher.material.opacity = .55 * solidT;
    const lo = (1 - .18 * solidT) * (1 - .3 * sys);
    DU.uLive.value = solidT;
    LINES.forEach(m => { m.opacity = lo; });
    hiddenMat.uniforms.uOpacity.value = .5 * (1 - solidT);
    conduitsHidden.visible = conduitsHidden.visible && solidT < 1;
    if (solidT > 0 && lastShadow !== Math.round(p * 600)) { renderer.shadowMap.needsUpdate = true; lastShadow = Math.round(p * 600); }
    flora.forEach((g, i) => { const k = easeOut(range(p, .76 + i * .005, .8 + i * .005)); g.scale.setScalar(Math.max(.001, k * g.userData.s)); g.visible = k > 0; });
    const gl = range(p, .74, .8);
    const lit = [];
    glass.forEach((g, i) => {
      // the hero image first, then the tiles in reading order, each painting top to bottom
      const k = i ? range(p, .78 + i * .016, .82 + i * .016) : range(p, .745, .8);
      if (i > 0) lit.push(easeOut(range(k, .2, 1)));
      g.visible = k > 0;
      g.material.uniforms.uReveal.value = easeIO(k) * 1.08;
    });

    /* camera: straight down on the wireframe, then a turning axonometric */
    const tilt = easeIO(range(p, .035, .2));
    const live = easeIO(range(p, .7, 1));
    const pol = lerp(.002 + .07 * (my * .5 + .5) * (1 - tilt), .98, tilt) - .2 * live;
    const az = lerp(0, -.62, tilt) + .5 * easeIO(range(p, .22, 1)) + mx * .07 * tilt;
    const ty = lerp(0, 4, tilt);
    const r = 220;
    // the camera works like an operator: it follows whatever is being built
    const [fx0, fz0, dH] = camKey(p);
    cam.position.set(fx0 + r * Math.sin(pol) * Math.sin(az), ty + r * Math.cos(pol), fz0 + r * Math.sin(pol) * Math.cos(az));
    cam.up.set(0, 1, 0);
    cam.lookAt(fx0, ty, fz0);
    const aspect = Wd / Hd;
    let H = lerp(112, 142, tilt);
    H = lerp(H, 120, live) + (small ? 0 : dH);
    if (aspect < 1) H = Math.max(H, (small ? lerp(110, 150, tilt) : 100) / aspect);
    const fx = small ? lerp(.5, .45, tilt) : lerp(lerp(.64, .6, tilt), .54, live), fy = small ? lerp(.5, .42, tilt) : lerp(lerp(.46, .62, tilt), .56, live);
    const Wv = H * aspect;
    cam.left = -fx * Wv; cam.right = (1 - fx) * Wv; cam.top = fy * H; cam.bottom = -(1 - fy) * H;
    if (FIT) {
      // the band slides from the hero's gap to the acts' gap as the camera tilts
      const hb = BAND.hero, ab = BAND.acts, room = 0;
      EXTRA.length = 0;
      if (crane.visible) {
        EXTRA.push(exA.set(CX, Hcr + 3.4, CZ));
        if (jib.visible) { crane.updateMatrixWorld(true); EXTRA.push(jib.localToWorld(exB.set(-CJ, 2.6, 0))); }
      }
      fitCam([lerp(hb[0], ab[0], tilt), lerp(hb[1], ab[1], tilt), lerp(hb[2], ab[2], tilt) - room, lerp(hb[3], ab[3], tilt)]);
    }
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();

    /* dimension labels */
    const ao = intro.anno * (1 - range(p, .02, .07));
    for (const key in annoEls) {
      const el = annoEls[key];
      el.style.opacity = ao.toFixed(3);
      if (ao <= 0 || !annoAt[key]) continue;
      v.copy(annoAt[key]).project(cam);
      const hw = (el._hw ||= el.offsetWidth / 2) + 6;   // keep the label on screen (narrow phones)
      el.style.transform = `translate(${clamp((v.x * .5 + .5) * Wd, hw, Wd - hw).toFixed(1)}px, ${((-v.y * .5 + .5) * Hd).toFixed(1)}px) translate(-50%, -50%)`;
    }

    /* product labels: a numbered tag on each tile, the names listed to the right of the page */
    const pts = coEls.map((_, i) => { const [x0, z0, x1] = TILE(i); return toScreen(v3.set((x0 + x1) / 2, top + 1.45, z0 + 3.5)); });
    const edge = Math.max(toScreen(v3.set(X1, top, Z1))[0], toScreen(v3.set(X1, top, Z0))[0]);
    const lx = FIT ? Wd - coW - padX : Math.min(Wd - 300, Math.max(edge, ...pts.map(q2 => q2[0])) + (small ? 18 : 48));
    const gap = small ? 34 : 46, block = gap * coEls.length;
    const y0 = clamp((pts[0][1] + pts[pts.length - 1][1]) / 2 - block / 2, 70, Hd - block - 40);
    coEls.forEach((el, i) => {
      const k = lit[i] ?? 0, [sx, sy] = pts[i], { g } = leadEls[i];
      el.style.opacity = k.toFixed(3);
      g.style.opacity = k.toFixed(3);
      if (k <= 0) return;
      g.setAttribute('transform', `translate(${sx.toFixed(1)} ${sy.toFixed(1)}) scale(${(.6 + .4 * easeOut(k)).toFixed(3)})`);
      el.style.transform = `translate(${lx.toFixed(1)}px, ${(y0 + i * gap).toFixed(1)}px)`;
    });
  }

  function setSeason(name, animate) {
    const pal = PALETTE[name];
    MASS.forEach(m => m.color.set(pal.stone));
    LINES.forEach(m => m.color.set(pal.ink));
    [planMat, dimMat, consMat, stakeMat, subMat, craneMat].forEach(m => m.color.set(pal.ink));
    [stringMat, hookMat].forEach(m => m.color.set(pal.accent));
    accentMat.color.set(pal.accent); headMat.color.set(pal.accent);
    siteMass.color.set(pal.stone); siteLine.color.set(pal.ink); helmetMat.color.set(pal.accent);
    catcher.material.color.set(pal.ink);
    conduitMat.uniforms.uColor.value.set(pal.accent);
    glassMats.forEach(m => m.uniforms.uAccent.value.set(pal.accent));
    DU.uPaper.value.set(pal.paper); DU.uInk.value.set(pal.ink);
    PAINT.forEach(f => f());
    hemi.color.set(pal.sky); hemi.groundColor.set(pal.ground); sun.color.set(pal.sun);
    if (animate && !reduced) {
      gsap.to(sunState, { alt: pal.alt, az: pal.az, duration: 2.2, ease: 'power3.inOut', onUpdate: () => { placeSun(); dirty = true; } });
    } else { sunState.alt = pal.alt; sunState.az = pal.az; placeSun(); }
    dirty = true;
    apply(qs, performance.now() / 1000);
    renderer.render(scene, cam);
  }

  resize();
  addEventListener('resize', resize);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { rootMargin: '80px' }).observe(buildEl);

  /* sound: whatever moves on the stage makes the sound; nothing moving, nothing heard */
  const sHook = new THREE.Vector3(), wp = new THREE.Vector3();
  let sT = 0, sHookOK = false;
  const inR = (p, a, b) => (p > a && p < b ? 1 : 0);
  const panOf = vec => toScreen(v3.copy(vec))[0] / Wd * 2 - 1;
  function stageSound(p0, p1, t) {
    if (!snd.isOn()) return;
    const dt = Math.max(1 / 240, t - sT); sT = t;
    const v = Math.abs(p1 - p0) / dt;               // build progress per second
    if (v < 2e-4) { snd.quiet('pencil', 'ink', 'winch', 'gantry'); sHookOK = false; return; }
    const s = clamp(v / .05), sp = Math.pow(s, .6);
    // lines being drawn: setting-out pegs and strings, the page revealed by the rising plane
    const lines = Math.max(inR(p1, .075, .125), inR(p1, .1, .15), inR(p1, .14, .22));
    snd.drive('pencil', lines * sp * .6, { rate: .9 + .25 * s });
    // the AI wiring, inked through the gutters
    snd.drive('ink', inR(p1, .525, .645) * sp * .5, { rate: .9 + .25 * s });
    // the gantry rolling down the page
    snd.drive('gantry', inR(p1, .27, .44) * Math.pow(s, .7) * .75, { rate: .85 + .3 * s });
    // the hook: its own speed, wherever it is
    let hv = 0; if (sHookOK) hv = sHook.distanceTo(hookP) / dt; sHook.copy(hookP); sHookOK = true;
    const hs = clamp(hv / 18);
    snd.drive('winch', crane.visible ? Math.pow(hs, .7) * .7 : 0, { rate: .8 + .4 * hs, pan: panOf(hookP) });
    // one-shots fire going forward only, and not on a jump (a nav click flies past them)
    if (p1 > p0 && v < 1.2) {
      LIFTS.forEach(L => { if (p0 < L.e && p1 >= L.e) snd.setdown(panOf(L.to)); });
      glass.forEach((g, i) => {
        const th = i ? .78 + i * .016 : .745;
        if (p0 < th && p1 >= th) { g.getWorldPosition(wp); snd.relay(panOf(wp)); if (i) snd.tileNote(i - 1); }
      });
    }
  }

  let pmx = 0, pmy = 0;
  gsap.ticker.add(t => {
    if (!visible) { if (sHookOK) { snd.quiet('pencil', 'ink', 'winch', 'gantry'); sHookOK = false; } return; }
    const pq = qs;
    qs += (q - qs) * (reduced ? 1 : .1);
    if (Math.abs(q - qs) < 1e-5) qs = q;
    if (!hold) { mx += (mouse.x - mx) * .05; my += (mouse.y - my) * .05; }
    const moving = Math.abs(q - qs) > 1e-5 || Math.abs(mx - pmx) > 1e-4 || Math.abs(my - pmy) > 1e-4;
    const animated = qs > .52 && qs < 1;          // the wiring pulses
    if (!(moving || animated || dirty)) { stageSound(qs, qs, t); return; }
    pmx = mx; pmy = my; dirty = false;
    apply(qs, t);
    if (!hold) stageSound(pq, qs, t);
    renderer.render(scene, cam);
  });

  return {
    set(p) { q = p; },
    intro, setSeason, markFrac: MARK_F,
    touch() { dirty = true; },
    onGiant(fn) { onGiant = fn; dirty = true; },
    // hold the camera still (no cursor parallax) while the intro hands over to the stage
    hold(on) { hold = on; if (on) { mx = my = 0; } dirty = true; },
    // the hero's wireframe as it sits on screen at the top of the page, in viewport px:
    // the intro's tablet draws exactly these lines, then grows until they coincide
    flat() {
      mx = my = 0;
      measure();                                      // the words have just been traced: fit the drawing to their final size
      const a0 = intro.anno; intro.anno = 1;          // places the dimension labels too
      apply(0, performance.now() / 1000);
      intro.anno = a0;
      const pr = pin.getBoundingClientRect();
      const sp = (x, y, z) => { const s = toScreen(v3.set(x, y, z)); return [s[0] + pr.left, s[1] + pr.top]; };
      const segs = (arr, a = 0, b = arr.length / 6) => {
        const out = [];
        for (let k = a; k < b; k++) { const o = k * 6; out.push([...sp(arr[o], arr[o + 1], arr[o + 2]), ...sp(arr[o + 3], arr[o + 4], arr[o + 5])]); }
        return out;
      };
      const o0 = sp(0, .04, 0), o1 = sp(1, .04, 0);
      return {
        groups: tags.slice(0, -1).map((t, j) => ({ name: t.n, segs: segs(plan.s, t.i, tags[j + 1].i) })),
        cons: segs(cons.s), dim: segs(dim.s),
        ppu: Math.hypot(o1[0] - o0[0], o1[1] - o0[1]),
        markPt: (x, y) => { const [wx, wz] = markW([x, y]); return sp(wx, .04, wz); },
      };
    },
    debug: { renderer, scene, cam },
  };
}

/* =========================================================
   SCROLL → STAGE, SECTIONS
   ========================================================= */
if (stage) {
  ScrollTrigger.create({ trigger: buildEl, start: 'top top', end: () => `+=${buildSpan()}`, onUpdate: s => stage.set(s.progress) });
}
document.querySelectorAll('.sec').forEach(sec => {
  ScrollTrigger.create({
    trigger: sec, start: 'top 55%', end: 'bottom 55%',
    onToggle: s => { if (s.isActive) setSheet(sec.dataset.sheet, sec.dataset.sheetTitle, sec.dataset.scale); },
  });
});
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { threshold: .18 });
document.querySelectorAll('.sec, .fact').forEach(el => io.observe(el));
document.querySelectorAll('.reg li').forEach((li, i) => li.style.setProperty('--i', i));
document.querySelectorAll('.row').forEach((r, i) => r.style.setProperty('--i', i));

const tblockEl = document.querySelector('.tblock');
new IntersectionObserver(([e]) => tblockEl.classList.toggle('is-away', e.isIntersecting)).observe(document.querySelector('.foot'));

/* ---------- live dimension lines ---------- */
document.querySelectorAll('.row, .mail').forEach(el => {
  const target = el.querySelector('.nm') || el;
  const label = el.querySelector('.dimline b');
  let raf = 0, until = 0;
  const tick = () => { label.textContent = String(Math.round(target.getBoundingClientRect().width)); if (performance.now() < until) raf = requestAnimationFrame(tick); };
  const run = () => { cancelAnimationFrame(raf); until = performance.now() + 900; tick(); };
  el.addEventListener('mouseenter', run);
  el.addEventListener('mouseleave', run);
});

/* ---------- stamps, drawn ---------- */
document.querySelectorAll('.stamp svg').forEach((svg, i) => {
  const id = `ring${i}`, fig = svg.closest('.stamp');
  const ring = fig.dataset.ring || 'Certification · Issuer · Year ·', ctr = fig.dataset.ctr || `0${i + 1}`;
  const ticks = Array.from({ length: 60 }, (_, k) => {
    const a = k / 60 * Math.PI * 2, r0 = k % 5 ? 89 : 86;
    return `M${(100 + r0 * Math.cos(a)).toFixed(2)} ${(100 + r0 * Math.sin(a)).toFixed(2)}L${(100 + 92 * Math.cos(a)).toFixed(2)} ${(100 + 92 * Math.sin(a)).toFixed(2)}`;
  }).join('');
  svg.innerHTML = `
    <defs><path id="${id}" d="M100 100 m-76 0 a76 76 0 1 1 152 0 a76 76 0 1 1 -152 0"/></defs>
    <circle class="draw c0" cx="100" cy="100" r="96" pathLength="1"/>
    <path class="draw tk" d="${ticks}" pathLength="1"/>
    <circle class="draw draw-a" cx="100" cy="100" r="64" pathLength="1"/>
    <circle class="draw c1" cx="100" cy="100" r="58" pathLength="1"/>
    <circle class="seal" cx="100" cy="100" r="57.5"/>
    <g class="compass"><line class="arm" x1="100" y1="100" x2="196" y2="100"/><circle class="pivot" cx="100" cy="100" r="3"/><circle class="pivot" cx="196" cy="100" r="2"/></g>
    <g class="fade">
      <text style="font-size:${Math.min(11, 470 / (ring.length * .86)).toFixed(2)}px"><textPath href="#${id}" startOffset="0" textLength="470" lengthAdjust="spacing">${ring}</textPath></text>
      <text class="ctr" x="100" y="111" text-anchor="middle">${ctr}</text>
    </g>`;
});

/* ---------- sound switch: the line is the real output, drawn live ---------- */
{
  // ships hidden; shown only when sound is available (it is off for now: no control either)
  if (!snd.available) document.querySelector('.snd')?.remove(); else document.querySelector('.snd')?.removeAttribute('hidden');
  const sb = document.querySelector('.snd'), line = sb?.querySelector('polyline');
  let raf = 0;
  const N = 16, pts = new Array(N + 1).fill(0);
  const draw = () => {
    raf = 0;
    const l = snd.level();
    pts.shift(); pts.push(l);
    line.setAttribute('points', pts.map((v, i) => `${(i * 32 / N).toFixed(1)},${(6 + (i % 2 ? 1 : -1) * Math.min(5.5, v * 22)).toFixed(2)}`).join(' '));
    if (snd.isOn()) raf = requestAnimationFrame(draw);
  };
  if (sb) snd.onChange(isOn => {
    sb.setAttribute('aria-pressed', String(isOn));
    if (isOn && !raf) raf = requestAnimationFrame(draw);
    if (!isOn) line.setAttribute('points', '0,6 32,6');
  });
  sb?.addEventListener('click', () => snd.toggle());
}

/* ---------- season switch ---------- */
const seasonBtn = document.querySelector('.season');
seasonBtn.setAttribute('aria-pressed', String(season === 'summer'));
seasonBtn.addEventListener('click', () => {
  const next = season === 'winter' ? 'summer' : 'winter';
  snd.ruler(); setTimeout(() => snd.rule(.4), reduced ? 0 : 620);
  const go = () => {
    season = next;
    root.dataset.season = next;
    try { localStorage.setItem('oblune:season', next); } catch (e) {}
    seasonBtn.setAttribute('aria-pressed', String(next === 'summer'));
    tb.sun.textContent = PALETTE[next].label;
    stage?.setSeason(next, true);
    snd.setSeason(next);
  };
  if (document.startViewTransition && !reduced) document.startViewTransition(go);
  else go();
});

/* =========================================================
   INTRO: the plan draws itself, then the words arrive
   ========================================================= */
const heroTitle = document.querySelector('.hero');
function ready() {
  root.classList.add('is-ready');
  heroTitle.classList.add('is-in');
}

/* =========================================================
   CONSTRUCTION LAYER
   Type is traced (glyph outlines drawn, then filled), rules
   are ruled, stamps are drawn by a compass: all scrubbed.
   ========================================================= */
let traceN = 0;
const traces = new Map();
function makeTrace(el) {
  const lines = ((small && el.dataset.linesSm) || el.dataset.lines).split('|').map(t => t.toUpperCase());
  const svg = document.createElementNS(NS, 'svg');
  svg.classList.add('trace'); svg.setAttribute('aria-hidden', 'true');
  const FS = 100, D = 1500;
  const items = lines.map(txt => {
    const id = `tg${++traceN}`;
    const g = document.createElementNS(NS, 'linearGradient'); g.id = id;
    g.innerHTML = '<stop class="s1" offset="0"/><stop class="s2" offset="0"/>';
    const t = document.createElementNS(NS, 'text');
    t.textContent = txt; t.setAttribute('x', '0'); t.setAttribute('fill', `url(#${id})`);
    t.style.strokeDasharray = `${D} ${D}`; t.style.strokeDashoffset = D;
    svg.append(g, t);
    return { t, stops: [...g.children] };
  });
  el.textContent = ''; el.append(svg);
  const api = {
    el, svg, last: -1, k: 1, y0: 0, bases: [],
    layout() {
      const cs = getComputedStyle(el);
      const px = parseFloat(cs.fontSize);
      const lh = (parseFloat(cs.lineHeight) || px * .9) / px;
      const ls = parseFloat(cs.letterSpacing);
      svg.style.fontSize = FS + 'px';
      svg.style.letterSpacing = Number.isFinite(ls) ? `${ls / px}em` : 'normal';
      api.bases = items.map((it, i) => { const y = (i * lh + .8) * FS; it.t.setAttribute('y', y.toFixed(2)); return y; });
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      items.forEach(({ t }) => { const b = t.getBBox(); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height); });
      svg.setAttribute('viewBox', `${x0} ${y0} ${x1 - x0} ${y1 - y0}`);
      api.k = px / FS; api.y0 = y0;
      svg.style.width = `${(x1 - x0) * api.k}px`; svg.style.height = `${(y1 - y0) * api.k}px`;
      items.forEach(({ t }) => { t.style.strokeWidth = (1.05 / api.k).toFixed(3); });
      const l = api.last; api.last = -1; api.set(Math.max(l, 0));
    },
    set(t) {
      if (t === api.last) return;
      api.last = t;
      if (!api.silent && t > 0 && t < 1) snd.follow(api, 'ink', t, { gain: .4, ref: 1.4 });
      const n = items.length, st = n > 1 ? .34 / (n - 1) : 0, w = 1 - st * (n - 1);
      items.forEach(({ t: tx, stops }, i) => {
        const l = range(t, i * st, i * st + w);
        const tr = easeIO(range(l, 0, .62)), f = easeIO(range(l, .36, 1));
        tx.style.strokeDashoffset = (D * (1 - tr)).toFixed(1);
        tx.style.strokeOpacity = tr > 0 ? 1 : 0;
        stops[0].setAttribute('offset', f.toFixed(4));
        stops[1].setAttribute('offset', Math.min(1, f + .002).toFixed(4));
      });
    },
    // baseline of line i in page pixels, relative to an element
    baseline(i, rel) {
      const r = svg.getBoundingClientRect(), o = rel.getBoundingClientRect();
      return r.top - o.top + (api.bases[i] - api.y0) * api.k;
    },
  };
  traces.set(el, api);
  return api;
}

const DWELL = .45;   // screens a finished sheet holds before the next one slides over
const absTop = el => el.getBoundingClientRect().top + scrollY;   // measured while sheets are unstuck (see refreshInit)
/* build `el` from when it enters (top at `from`) until it reaches `to`, but never later than the moment
   its sheet settles plus half the dwell: a sheet is always finished before anything covers it */
function scrubIn(el, fn, { from = .92, to = .4 } = {}) {
  if (reduced) { fn(1); return; }
  fn(0);
  const sec = el.closest('.sheet');
  const pinned = false;   // sheets no longer stack; kept for reference
  ScrollTrigger.create({
    trigger: el, start: `top ${from * 100}%`,
    end: () => {
      const natural = absTop(el) - innerHeight * to;
      if (!pinned) return natural;
      const settle = absTop(sec) + sec.offsetHeight - innerHeight;
      return Math.max(absTop(el) - innerHeight * from + 40, Math.min(natural, settle + innerHeight * DWELL * .5));
    },
    onUpdate: st => fn(st.progress), onRefresh: st => fn(st.progress),
  });
}
function scrub(trigger, start, end, fn) {
  if (reduced) { fn(1); return; }
  fn(0);
  ScrollTrigger.create({ trigger, start, end, onUpdate: s => fn(s.progress), onRefresh: s => fn(s.progress) });
}

/* =========================================================
   THE BRIEF: a real form. Posts JSON to /api/contact (v2/api/contact.js),
   which mails it to the studio inbox. No address is ever shown on the page.
   ========================================================= */
function setupBrief(form) {
  if (!form) return () => {};
  const status = form.querySelector('.bf-status'), send = form.querySelector('.bf-send');
  /* the form sketches itself: frame ruled edge by edge, then each field's line, label, options, the button */
  const edges = [1, 2, 3, 4].map(k => { const e = document.createElement('i'); e.className = `bf-e bf-e${k}`; e.setAttribute('aria-hidden', 'true'); form.append(e); return e; });
  form.querySelectorAll('.bf input:not([type="checkbox"]):not([type="radio"]), .bf textarea').forEach(inp => {
    if (inp.closest('.bf-hp')) return;
    const l = document.createElement('i'); l.className = 'bf-line'; l.setAttribute('aria-hidden', 'true'); inp.after(l);
  });
  const steps = [...form.querySelectorAll('.brief-h, .brief-sub, .bf:not(.bf-hp), .bf-foot')];
  const sketch = t => {
    if (reduced) t = 1;
    edges.forEach((e, k) => e.style.setProperty('--u', easeIO(range(t, k * .07, k * .07 + .12)).toFixed(4)));
    form.style.setProperty('--c', range(t, .9, 1).toFixed(3));
    steps.forEach((el, j) => {
      const a = .16 + j * (.7 / steps.length), u = range(t, a, a + .16);
      el.style.setProperty('--u', easeIO(u).toFixed(4));
      if (el.matches('.brief-h, .brief-sub')) { el.style.clipPath = u < 1 ? `inset(-10% ${((1 - easeIO(u)) * 100).toFixed(2)}% -10% 0)` : ''; return; }
      const lab = el.querySelector('.bf-l'); if (lab) lab.style.opacity = range(u, 0, .4).toFixed(3);
      el.querySelectorAll('input:not([type="checkbox"]):not([type="radio"]), textarea').forEach(i => { i.style.opacity = range(u, .5, 1).toFixed(3); });
      el.querySelectorAll('.chip').forEach((c, k, all) => { const cu = range(u, .2 + k / all.length * .5, .45 + k / all.length * .5); c.style.clipPath = cu < 1 ? `inset(-4px ${((1 - easeIO(cu)) * 100).toFixed(2)}% -4px -4px)` : ''; });
      if (el.matches('.bf-foot')) el.style.clipPath = u < 1 ? `inset(-20% ${((1 - easeIO(u)) * 100).toFixed(2)}% -20% -4px)` : '';
    });
  };
  sketch(0);
  const field = n => form.elements[n];
  const msgs = {
    name: () => (field('name').value.trim() ? '' : 'Your name, so I know who to reply to.'),
    email: () => { const v = field('email').value.trim(); return !v ? 'An email to reply to.' : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'That email looks incomplete: check for a typo.'; },
    message: () => (field('message').value.trim().length >= 10 ? '' : 'A line or two about the project, please.'),
  };
  const check = n => {
    const m = msgs[n](), wrap = field(n).closest('.bf');
    wrap.classList.toggle('is-bad', !!m);
    wrap.querySelector('.bf-err').textContent = m;
    field(n).setAttribute('aria-invalid', m ? 'true' : 'false');
    return !m;
  };
  Object.keys(msgs).forEach(n => {
    field(n).addEventListener('blur', () => { if (field(n).value) check(n); });
    field(n).addEventListener('input', () => { if (field(n).closest('.bf').classList.contains('is-bad')) check(n); });
  });
  const say = (msg, cls = '') => { status.className = `bf-status ${cls}`; status.textContent = msg; };
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const bad = Object.keys(msgs).filter(n => !check(n));
    if (bad.length) { field(bad[0]).focus(); say('A couple of things to fix above.', 'is-bad'); return; }
    if (field('website').value) return;   // a bot filled the honeypot
    snd.stamp(); setTimeout(() => snd.resolve(), 260);   // "Yours next" resolves: the brief is in
    const data = {
      name: field('name').value.trim(), email: field('email').value.trim(), company: field('company').value.trim(),
      needs: [...form.querySelectorAll('input[name="need"]:checked')].map(i => i.value),
      when: form.querySelector('input[name="when"]:checked')?.value || '',
      message: field('message').value.trim(),
    };
    const first = data.name.split(' ')[0];
    const endpoint = form.dataset.endpoint || '/api/contact';
    send.disabled = true; send.querySelector('span').textContent = 'Sending…'; say('');
    try {
      const r = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) });
      if (!r.ok) throw new Error(r.status);
      form.classList.add('is-sent');
      send.querySelector('span').textContent = 'Sent';
      say(`Thanks, ${first}. The brief is with me, and I’ll reply to ${data.email}.`, 'is-ok');
    } catch (err) {
      send.disabled = false; send.querySelector('span').textContent = 'Send the brief';
      say('That didn’t go through. Give it a moment and try again; your brief is still filled in.', 'is-bad');
    }
  });
  return sketch;
}

function construct() {
  document.querySelectorAll('.tx').forEach(makeTrace);
  traces.forEach(t => t.layout());

  /* section heads: rule → construction guides → traced title */
  document.querySelectorAll('.sec-head').forEach(head => {
    const rule = head.querySelector('.rule');
    const tx = head.querySelector('.tx'), tr = tx && traces.get(tx);
    const guides = [...head.querySelectorAll('.guide')];
    const small = [...head.querySelectorAll('.sec-no, .sec-meta')];
    const placeGuides = () => {
      if (!tr) return;
      const b = tr.baseline(0, head), cap = .7 * 100 * tr.k;
      guides[0] && (guides[0].style.top = `${(b - cap).toFixed(1)}px`);
      guides[1] && (guides[1].style.top = `${b.toFixed(1)}px`);
    };
    placeGuides(); head._place = placeGuides;
    scrubIn(head, t => {
      rule.style.transform = `scaleX(${easeIO(range(t, 0, .42)).toFixed(4)})`;
      guides.forEach((g, i) => {
        g.style.transform = `scaleX(${easeIO(range(t, .04 + i * .06, .36 + i * .06)).toFixed(4)})`;
        g.style.opacity = (.8 * (1 - range(t, .82, 1))).toFixed(3);
      });
      tr && tr.set(range(t, .16, 1));
      small.forEach(e => { e.style.opacity = range(t, .25, .55).toFixed(3); });
    });
  });

  /* stamps: a compass arm draws each ring */
  const stamps = [...document.querySelectorAll('.stamp')].map(st => ({
    c0: st.querySelector('.c0'), tk: st.querySelector('.tk'), ca: st.querySelector('.draw-a'), c1: st.querySelector('.c1'),
    compass: st.querySelector('.compass'), fade: st.querySelector('.fade'), cap: st.querySelector('figcaption'),
    seal: st.querySelector('.seal'), svg: st.querySelector('svg'),
  }));
  scrubIn(document.querySelector('.stamps'), t => {
    stamps.forEach((s, i) => {
      const l = range(t, i * .12, i * .12 + .64);
      const a = easeIO(range(l, 0, .46));
      if (a > 0 && a < 1) snd.follow(s, 'compass', a, { gain: .5, ref: 1.1 });
      if ((s.pl ?? l) < .9 && l >= .9) { const r = s.svg.getBoundingClientRect(); snd.stamp((r.left + r.width / 2) / innerWidth * 2 - 1); }
      s.pl = l;
      s.c0.style.strokeDashoffset = (1 - a).toFixed(4);
      s.compass.setAttribute('transform', `rotate(${(a * 360).toFixed(2)} 100 100)`);
      s.compass.style.opacity = (range(l, 0, .03) * (1 - range(l, .46, .56))).toFixed(3);
      s.tk.style.strokeDashoffset = (1 - easeIO(range(l, .3, .56))).toFixed(4);
      s.ca.style.opacity = range(l, .44, .62).toFixed(3);
      s.c1.style.strokeDashoffset = (1 - easeIO(range(l, .48, .74))).toFixed(4);
      s.fade.style.opacity = range(l, .64, .88).toFixed(3);
      s.cap.style.opacity = range(l, .76, 1).toFixed(3);
      // the press: the drawn stamp lands on the sheet
      const press = range(l, .84, .97);
      s.svg.style.transform = press > 0 && press < 1 ? `scale(${(1 + .06 * Math.sin(Math.PI * press)).toFixed(4)})` : '';
      s.seal.style.opacity = (.13 * easeOut(range(l, .88, .97))).toFixed(3);
    });
  }, { from: .9, to: .3 });

  /* studio: the statement is traced line by line; facts are ruled */
  const stTr = traces.get(document.querySelector('.statement .tx'));
  scrubIn(document.querySelector('.statement'), t => stTr.set(t), { to: .25 });
  buildStudio({ ScrollTrigger, reduced, small: unpinned });

  /* contact: the last drawing */
  const ctTr = traces.get(document.querySelector('.contact-title .tx'));
  scrubIn(document.querySelector('.contact-title'), t => ctTr.set(t), { to: .3 });
  const crow = document.querySelector('.brief');
  const sketch = setupBrief(crow.querySelector('.brief-form'));
  const side = [...crow.querySelectorAll('.bs-k, .brief-side .mail, .bs-steps li')];
  scrubIn(crow, t => {
    sketch(t);
    side.forEach((e, j) => { e.style.opacity = range(t, .2 + j * .08, .35 + j * .08).toFixed(3); });
  }, { from: .95, to: .1 });
  const foot = document.querySelector('.foot');
  const footRule = foot.querySelector('.rule'), footCells = [...foot.querySelectorAll('.foot-tb > div')];
  scrubIn(foot, t => {
    footRule.style.transform = `scaleX(${easeIO(range(t, 0, .5)).toFixed(4)})`;
    footCells.forEach((c, i) => { c.style.opacity = range(t, .3 + i * .1, .6 + i * .1).toFixed(3); });
  }, { from: 1, to: .8 });

  /* the work: eight projects, each drawn as what it actually is (a phone, a terminal, a newspaper…).
     Hover (or wait) and one lifts, its parts get numbered notes, and its spec fills the card */
  const mk = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent && parent.append(e); return e; };
  const P2 = p3 => isoProj(p3);
  // name, brief, kind, what the three notes point at, platform, stack, role, status, model, when
  const WORK = [
    ['Mull', 'Split costs with flatmates, friends and travel groups, then settle up over UPI. I took it from an idea to the App Store on my own.', 'iOS app · Fintech', ['Who owes what', 'Your share, worked out', 'Settled over UPI'], 'iOS · mullapp.in', 'Flutter · Supabase', 'Founder: design and development', 'Completed', 'mull', '2026'],
    ['Forbaxy', 'The website and outpatient queue system for Forbaxy, a hospital in Jaipur: QR check-in, doctors calling patients from their phones, and a waiting-room screen.', 'Client · Healthcare', ['Patients check in by QR', 'The live queue screen', 'The hospital’s website'], 'Web · Phone · Waiting-room TV', 'Next.js · PostgreSQL · Node', 'Design and development', 'In progress', 'forbaxy', '2026'],
    ['Article', 'A news site that runs itself. Every day it pulls stories from dozens of trusted sources and rewrites them in plain English, with no editor. Live at articlenews.co.', 'Website · AI', ['Today’s edition', 'Headlines in plain English', 'Written with no editor'], 'Web · Daily newsletter', 'Next.js · Supabase · Resend', 'Founder: built end to end', 'Completed', 'article', '2026'],
    ['OSSE', 'Men’s skincare for the hard water and polluted air of Indian cities. I built their custom Shopify storefront, with a live AQI and water-hardness ticker.', 'Client · E-commerce', ['Skincare for city water and air', 'The AQI and water ticker', 'The custom storefront'], 'Shopify', 'Shopify theme · Liquid · JS', 'Design and development', 'In progress', 'osse', '2026'],
    ['Haqdar', 'Send it one voice note and it tells an Indian family which welfare schemes they qualify for. It runs on Telegram. Finalist at the USAII Global AI Hackathon 2026.', 'Telegram · AI', ['One voice note in', 'Transcribed and understood', 'The schemes they are owed'], 'Telegram', 'Python · Whisper · FastAPI · Supabase', 'Own product', 'In progress', 'haqdar', '2026'],
    ['Viraj Mahajan', 'A luxury menswear label made in India. I ran their Shopify storefront from the first plan to launch: structure, user flows, custom components and the visual design.', 'Client · E-commerce', ['The Shopify storefront', 'Luxury menswear, made in India', 'Custom shopping flows'], 'Shopify', 'Shopify · Liquid · custom components', 'UX, design and development', 'Completed', 'viraj', 'Dec 2025 – Apr 2026'],
    ['Power & Policy', 'A daily briefing on the world economy and geopolitics, written with an IB Economics and History lens. Its tagline is “the world economy, explained before breakfast”. I built it with a friend.', 'Website · Newsletter', ['Today’s briefing, story by story', 'The global economy', 'Explained before breakfast'], 'Web · Email · powerpolicy.in', 'Front end and back end, built by me', 'Co-founder: front end and back end', 'Live', 'powerpolicy', '2026'],
    ['Mahatta Home Stay', 'The website for a family homestay in Raj Bagh, Srinagar, whose story began with a photography shop in 1915.', 'Client · Hospitality', ['The homestay in Srinagar', 'Rooms, booked online', 'A family story since 1915'], 'Web', 'Framer', 'Design and build', 'In progress', 'mahatta', '2026'],
    ['Alfard', 'An open-source AI agent that runs on your own computer. Before it does anything it can’t undo, it stops and asks you.', 'CLI · AI agents', ['The agent at work', 'It stops here for your yes', 'Runs on your own machine'], 'CLI · Telegram · Discord · Slack', 'Python · PyPI', 'Own product', 'Completed', 'alfard', '2026'],
    ['Bite', 'A news reader you swipe through. The feed learns what you like from every swipe.', 'iOS app · News', ['Swipe a story away', 'The feed', 'Learns what you like'], 'iOS', 'Flutter · Supabase · pgvector', 'Own product', 'In progress', 'bite', '2026'],
    ['Stocky', 'Learn investing through short lessons, minigames and quizzes, all based on one real stock, live.', 'Web app · Education', ['A real stock, live', 'Bite-size lessons', 'Quizzes and minigames'], 'Web', 'Next.js · FastAPI · yfinance', 'Own product', 'In progress', 'stocky', '2026'],
    ['Vortex RP', 'I was one of the developers on Vortex RP, a GTA V roleplay server on FiveM, writing server scripts and game systems.', 'Game dev · GTA V', ['The game, in roleplay', 'Server scripts and systems', 'The live server'], 'GTA V · FiveM', 'FiveM server scripts', 'Developer', 'Completed', 'vortex', '2024 – 25'],
  ];
  const siteEl = document.querySelector('.site'), siteSvg = document.querySelector('.site-svg');
  const card = document.querySelector('.site-card');
  const scNo = card.querySelector('.sc-no b'), scLot = card.querySelector('.sc-lot'), scName = card.querySelector('.sc-name .cons');
  const scBrief = card.querySelector('.sc-brief'), scNotes = card.querySelector('.sc-notes');
  const scCta = card.querySelector('.sc-cta');
  // where each project lives: the first link is the card's button, the rest are text links
  const LINKS = {"Mull": [["Visit mullapp.in", "https://mullapp.in"], ["Source on GitHub", "https://github.com/waterduckpani/Mull"]], "Article": [["Read articlenews.co", "https://www.articlenews.co"], ["Source on GitHub", "https://github.com/waterduckpani/Article"]], "Viraj Mahajan": [["Visit virajmahajan.co", "https://virajmahajan.co"]], "Power & Policy": [["Read powerpolicy.in", "https://powerpolicy.in"]], "Alfard": [["Source on GitHub", "https://github.com/waterduckpani/alfard"], ["Install from PyPI", "https://pypi.org/project/alfard/"]], "Haqdar": [["Source on GitHub", "https://github.com/waterduckpani/haqdar"]], "Bite": [["Source on GitHub", "https://github.com/waterduckpani/Bite"]], "Stocky": [["Source on GitHub", "https://github.com/waterduckpani/stocky"]]};

  const spec = { plat: card.querySelector('.sp-plat'), stack: card.querySelector('.sp-stack'), role: card.querySelector('.sp-role'), h: card.querySelector('.sp-h') };
  const hint = document.querySelector('.site-hint');
  // three to a row, laid on the iso diagonals so the rows sit square on screen
  const A = 10.7, B = 17.5;
  // narrow phones: two to a row, so each drawing is big enough to read
  const PER = matchMedia('(max-width: 560px)').matches ? 2 : 3;
  const lots = WORK.map((w, i) => ({ w, i, col: i % PER, row: Math.floor(i / PER) }));
  lots.forEach(l => { l.ox = l.col * A + l.row * B; l.oy = -l.col * A + l.row * B; });
  const ground = [];
  // each project on its plinth, painted far to near; the notes go on a layer above them all
  const anns = [];
  [...lots].sort((a, b) => (a.ox + a.oy) - (b.ox + b.oy)).forEach(l => {
    const off = P2([l.ox, l.oy, 0]);
    const items = MODELS[l.w[8]]();
    const { els, box } = isoDraw(items);
    const g = mk('g', { class: 'bld', tabindex: 0, role: 'button', 'aria-label': `${l.w[0]}: ${l.w[1]}`, transform: `translate(${off[0].toFixed(2)} ${off[1].toFixed(2)})` }, siteSvg);
    const lift = mk('g', { class: 'lift' }, g);
    const inner = mk('g', {}, lift);
    const paths = els.map(e => mk('path', { d: e.d, class: e.cls, pathLength: 1 }, inner));
    // numbered dots on the parts; the words live in the card, so nothing lands on a neighbour
    const ann = mk('g', { class: 'ann', transform: `translate(${off[0].toFixed(2)} ${off[1].toFixed(2)})` });
    anns.push(ann);
    WNOTES[l.w[8]].map(p => P2(p)).forEach((q, k) => {
      const m = mk('g', { class: 'an-m', style: `--d:${(.1 + k * .12).toFixed(2)}s` }, ann);
      mk('circle', { cx: q[0].toFixed(3), cy: q[1].toFixed(3), r: .78, class: 'an-dot' }, m);
      const t = mk('text', { x: q[0].toFixed(3), y: (q[1] + .33).toFixed(3), class: 'an-n', 'text-anchor': 'middle' }, m); t.textContent = k + 1;
    });
    // its name, always on: leader up from the model, number and name
    const tx = box[0] + box[2] * .42, ty = box[1];
    const tag = mk('g', { class: 'tag' }, lift);
    mk('path', { d: `M${tx} ${ty - .5}L${tx} ${ty - 2.6}L${tx + 1} ${ty - 2.6}` }, tag);
    const n = mk('text', { x: tx + 1.4, y: ty - 2.25, class: 'tn' }, tag); n.textContent = String(l.i + 1).padStart(2, '0');
    const t = mk('text', { x: tx + 3.4, y: ty - 2.25, class: 'tt' }, tag);
    const nm = l.w[0], cut = nm.lastIndexOf(' ', Math.ceil(nm.length / 2) + 2);
    if (PER === 2 && nm.length > 9 && cut > 0) {
      // narrow: long names take two lines, so they don't run past the drawing
      const a = mk('tspan', { x: tx + 3.4, dy: '-1.2em' }, t); a.textContent = nm.slice(0, cut);
      const b2 = mk('tspan', { x: tx + 3.4, dy: '1.2em' }, t); b2.textContent = nm.slice(cut + 1);
    } else t.textContent = nm;
    const st = mk('text', { x: tx + 3.4, y: ty - .95, class: `ts ${l.w[7] === 'In progress' ? 'is-wip' : 'is-done'}` }, tag); st.textContent = l.w[7];
    Object.assign(l, { g, paths, box, off, tag, ann });
  });
  const annLayer = mk('g', { class: 'ann-layer' }, siteSvg); anns.forEach(a => annLayer.append(a));
  // viewBox from everything placed, with room on the right for the notes
  {
    const x0 = Math.min(...lots.map(l => l.off[0] + l.box[0])), x1 = Math.max(...lots.map(l => l.off[0] + l.box[0] + l.box[2])) + 1;
    const y0 = Math.min(...lots.map(l => l.off[1] + l.box[1])) - 3.6, y1 = Math.max(...lots.map(l => l.off[1] + l.box[1] + l.box[3])) + .6;
    siteSvg.setAttribute('viewBox', `${(x0 - .6).toFixed(1)} ${y0.toFixed(1)} ${(x1 - x0 + 1.2).toFixed(1)} ${(y1 - y0).toFixed(1)}`);
  }
  const sizeSite = () => {
    const vb = siteSvg.viewBox.baseVal, k = siteSvg.getBoundingClientRect().width / vb.width || 10;
    siteSvg.style.setProperty('--sw', (1.05 / k).toFixed(4));
    siteSvg.style.strokeWidth = (1.05 / k).toFixed(4);
    siteSvg.style.fontSize = ((PER === 2 ? 10 : 11) / k).toFixed(3) + 'px';
  };
  // the names are type at a fixed screen size, so their extent depends on the scale: frame the
  // drawing round the models and their labels together (twice, as the scale settles)
  const fitSite = () => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    lots.forEach(l => { const b = l.g.getBBox(); x0 = Math.min(x0, b.x + l.off[0]); y0 = Math.min(y0, b.y + l.off[1]); x1 = Math.max(x1, b.x + b.width + l.off[0]); y1 = Math.max(y1, b.y + b.height + l.off[1]); });
    if (!Number.isFinite(x0) || x1 - x0 < 1) return;
    siteSvg.setAttribute('viewBox', `${(x0 - .4).toFixed(2)} ${(y0 - .4).toFixed(2)} ${(x1 - x0 + .8).toFixed(2)} ${(y1 - y0 + .8).toFixed(2)}`);
  };
  const layoutSite = () => { sizeSite(); fitSite(); sizeSite(); fitSite(); sizeSite(); };
  layoutSite(); addEventListener('resize', layoutSite); document.fonts?.ready.then(layoutSite);
  let activeW = -1, built = 0, touched = false;
  function showWork(i) {
    if (i === activeW) return;
    activeW = i;
    const w = WORK[i];
    lots.forEach((o, k) => { o.g.classList.toggle('is-on', k === i); o.ann.classList.toggle('is-on', k === i); o.g.classList.toggle('is-dim', touched && k !== i); });
    scNo.textContent = String(i + 1).padStart(2, '0');
    scLot.innerHTML = `${w[2]} <i class="sc-st ${w[7] === 'In progress' ? 'is-wip' : 'is-done'}">${w[7]}</i> <span class="sc-when">${w[9]}</span>`;
    scName.textContent = w[0]; scBrief.textContent = w[1];
    const links = LINKS[w[0]] || [];
    scCta.hidden = !links.length;
    scCta.innerHTML = links.map(([t, u], k) => `<a class="${k ? 'link' : 'btn sc-go'}" href="${u}" target="_blank" rel="noopener" aria-label="${w[0]}: ${t} (opens in a new tab)"><span>${t}</span><i aria-hidden="true">↗</i></a>`).join('');
    scNotes.innerHTML = w[3].map((t, k) => `<li><b>${k + 1}</b>${t}</li>`).join('');
    spec.plat.textContent = w[4]; spec.stack.textContent = w[5]; spec.role.textContent = w[6]; spec.h.textContent = w[2].split(' · ')[0];
    gsap.fromTo(scName, { '--s': 0, '--f': 0 }, { '--s': 1, '--f': 1, duration: .9, ease: 'power2.inOut', overwrite: true });
    gsap.fromTo([scBrief, scCta, ...scNotes.children, ...card.querySelectorAll('.sc-spec > div')], { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: .5, delay: .15, stagger: .04, ease: 'power3.out', overwrite: true });
  }
  lots.forEach((l, i) => {
    const pick = () => { if (!touched) { touched = true; activeW = -1; } showWork(i); };
    l.g.addEventListener('pointerenter', pick);
    l.g.addEventListener('focus', pick);
    const choose = () => { const r = l.g.getBoundingClientRect(); snd.tap((r.left + r.width / 2) / innerWidth * 2 - 1); snd.tileNote(i % 7); };
    l.g.addEventListener('click', () => {
      pick(); choose();
      // one column: the card sits under the drawings, so bring its first lines into view
      if (matchMedia('(max-width: 860px)').matches) {
        const r = card.getBoundingClientRect();
        if (r.top > innerHeight * .72) { const y = scrollY + r.top - innerHeight * .4; lenis ? lenis.scrollTo(y, { duration: 1 }) : scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' }); }
      }
    });
    l.g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showWork(i); choose(); } });
  });
  card.querySelector('.sc-prev').addEventListener('click', () => { touched = true; showWork((activeW + lots.length - 1) % lots.length); snd.tap(.3); snd.tileNote(activeW % 7); });
  card.querySelector('.sc-next').addEventListener('click', () => { touched = true; showWork((activeW + 1) % lots.length); snd.tap(.3); snd.tileNote(activeW % 7); });
  // each drawing builds as it comes into view: line first, then its fills, then its name
  const drawn = lots.map(() => 0);
  lots.forEach((l, i) => {
    const n = l.paths.length;
    scrubIn(l.g, t => {
      l.paths.forEach((p, j) => {
        const b = j / n * .6;
        p.style.strokeDasharray = '1 1';
        p.style.strokeDashoffset = (1 - easeIO(range(t, b, b + .4))).toFixed(4);
        if (!p.classList.contains('ln') || p.classList.contains('ln-d') || p.classList.contains('ln-a')) p.style.fillOpacity = range(t, b + .3, b + .5).toFixed(3);
      });
      l.tag.style.opacity = range(t, .6, .95).toFixed(3);
      drawn[i] = t;
      built = Math.min(...drawn);
      siteEl.classList.toggle('is-built', built >= 1);
      hint.classList.toggle('is-on', built >= 1);
    }, { from: 1.02, to: .62 });
  });
  showWork(0);

  /* match lines: the drawing continues on the next sheet */
  document.querySelectorAll('.match').forEach(m => {
    m.innerHTML = `<i class="ml"></i><span class="ml-l">Match line</span><span class="ml-r">Continued on sheet <b>${m.dataset.to}</b> · ${m.dataset.title}</span>
      <svg class="mk" viewBox="-23 -23 46 46"><circle class="mk-c" r="20" pathLength="1"/><path d="M-20 0H20"/><text x="0" y="-6" text-anchor="middle">${m.dataset.to}</text><text x="0" y="13" text-anchor="middle">A</text><path class="mk-arrow" d="M20 -6L27 0L20 6Z"/></svg>`;
    const c = m.querySelector('.mk-c'); c.style.strokeDasharray = '1 1';
    let mt = 0;
    scrubIn(m, t => {
      const ml = range(t, 0, .7);
      if (ml > 0 && ml < 1) snd.follow(m, 'pencil', ml, { gain: .35, ref: 1.2 });
      if (mt < .8 && t >= .8) snd.slide();
      mt = t;
      m.style.setProperty('--m', easeIO(range(t, 0, .7)).toFixed(4));
      m.style.setProperty('--t', range(t, .5, .8).toFixed(3));
      c.style.strokeDashoffset = (1 - easeIO(range(t, .55, .95))).toFixed(4);
      m.querySelector('.mk').style.opacity = range(t, .5, .6).toFixed(3);
    }, { from: .95, to: .45 });
  });

  /* the founder: a portrait surveyed in contours, then lifted into a stacked model */
  const fSec = document.querySelector('.founder'), fSvg = fSec.querySelector('.f-svg');
  const fNameTr = traces.get(fSec.querySelector('.f-name .tx'));
  const fRule = fSec.querySelector('.f-kicker .rule'), fKick = fSec.querySelector('.f-kicker span:last-child');
  const fRole = fSec.querySelector('.f-role'), fBio = fSec.querySelector('.f-bio'), fCap = fSec.querySelector('.f-cap');
  const fFacts = [...fSec.querySelectorAll('.f-facts div')], fLink = fSec.querySelector('.f-text .link');
  let fU = 0;
  /* the drawing desk: floor, desk, then the things on it, then what they stand for */
  const deskSvg = fSec.querySelector('.f-desk');
  const desk = (() => {
    const { els, box } = isoDraw(DESK.items());
    const fg = mk('g', {}, deskSvg), floor = [];
    for (let x = -16; x <= 16; x += 2) floor.push(mk('path', { d: `M${P2([x, -12, 0]).join(' ')}L${P2([x, 12, 0]).join(' ')}`, class: 'gr', pathLength: 1 }, fg));
    for (let y = -12; y <= 12; y += 2) floor.push(mk('path', { d: `M${P2([-16, y, 0]).join(' ')}L${P2([16, y, 0]).join(' ')}`, class: 'gr', pathLength: 1 }, fg));
    const paths = els.map(e => mk('path', { d: e.d, class: e.cls, pathLength: 1 }, deskSvg));
    // the desk speaks for itself: no notes, the text beside it says who I am
    const corners = [[-16, -12, 0], [16, -12, 0], [16, 12, 0], [-16, 12, 0]].map(P2);
    const x0 = Math.min(...corners.map(p => p[0])) - .5, x1 = Math.max(...corners.map(p => p[0])) + .5;
    const y0 = Math.min(box[1], ...corners.map(p => p[1])) - 1, y1 = Math.max(...corners.map(p => p[1])) + .5;
    deskSvg.setAttribute('viewBox', `${x0.toFixed(1)} ${y0.toFixed(1)} ${(x1 - x0).toFixed(1)} ${(y1 - y0).toFixed(1)}`);
    deskSvg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    return { floor, paths, notes: [] };
  })();
  const sizeDesk = () => {
    const vb = deskSvg.viewBox.baseVal, r = deskSvg.getBoundingClientRect();
    const k = Math.min(r.width / vb.width, r.height / vb.height) || 10;
    deskSvg.style.strokeWidth = (1.05 / k).toFixed(4);
    deskSvg.style.setProperty('--sw', (1.05 / k).toFixed(4));
    deskSvg.style.fontSize = (11 / k).toFixed(3) + 'px';
  };
  sizeDesk(); addEventListener('resize', sizeDesk);
  function paintDesk(u) {
    const ft = range(u, .02, .2);
    desk.floor.forEach((p, j) => { p.style.strokeDasharray = '1 1'; p.style.strokeDashoffset = (1 - easeIO(range(ft, j / desk.floor.length * .5, j / desk.floor.length * .5 + .5))).toFixed(4); });
    const bt = range(u, .06, .7), n = desk.paths.length;
    desk.paths.forEach((p, j) => {
      const a = j / n * .7;
      p.style.strokeDasharray = '1 1';
      p.style.strokeDashoffset = (1 - easeIO(range(bt, a, a + .3))).toFixed(4);
      if (!p.classList.contains('ln') || p.classList.contains('ln-d') || p.classList.contains('ln-a')) p.style.fillOpacity = range(bt, a + .22, a + .36).toFixed(3);
    });
    desk.notes.forEach(({ ld, bits }, j) => {
      const k = range(u, .5 + j * .03, .6 + j * .03);
      ld.style.strokeDasharray = '1 1'; ld.style.strokeDashoffset = (1 - easeIO(range(k, 0, .6))).toFixed(4);
      bits.forEach(b => { b.style.opacity = range(k, .4, 1).toFixed(3); });
    });
  }
  function paintFounder(u) {
    fU = u;
    fRule.style.transform = `scaleX(${easeIO(range(u, 0, .12)).toFixed(4)})`;
    fKick.style.opacity = range(u, .04, .12).toFixed(3);
    fNameTr && fNameTr.set(range(u, .05, .36));
    fRole.style.opacity = range(u, .3, .4).toFixed(3);
    fBio.style.opacity = range(u, .36, .48).toFixed(3);
    fBio.style.transform = `translateY(${((1 - easeOut(range(u, .36, .48))) * 10).toFixed(2)}px)`;
    fFacts.forEach((f, i) => { f.style.opacity = range(u, .46 + i * .04, .56 + i * .04).toFixed(3); });
    fCap.style.opacity = range(u, .7, .8).toFixed(3);
    if (fLink) fLink.style.opacity = range(u, .62, .72).toFixed(3);
    paintDesk(u);
    if (u > 0 && u < .7) snd.follow(paintDesk, 'pencil', u, { gain: .35, ref: .5 });
  }
  if (!unpinned) {
    ScrollTrigger.create({ trigger: fSec, start: 'top 45%', end: 'bottom bottom', onUpdate: st => paintFounder(st.progress), onRefresh: st => paintFounder(st.progress) });
    paintFounder(0);
  } else {
    scrubIn(fSec.querySelector('.f-portrait'), paintFounder, { from: .95, to: .05 });
  }

  /* contact: a drawing board. The cursor drafts grid-snapped lines on the sheet */
  const boardSec = document.querySelector('[data-board]');
  const board = boardSec.querySelector('.board'), bctx = board.getContext('2d'), xyEl = boardSec.querySelector('.board-xy');
  let bw = 0, bh = 0, bdpr = 1, hover = null, lastPt = null, braf = 0, inkC = '#000', accC = '#000';
  const segs = [], G = 24, LIFE = 2800;
  const sizeBoard = () => { bdpr = Math.min(devicePixelRatio, 2); bw = boardSec.clientWidth; bh = boardSec.clientHeight; board.width = bw * bdpr; board.height = bh * bdpr; };
  sizeBoard();
  addEventListener('resize', sizeBoard);
  const kick = () => { if (!braf) braf = requestAnimationFrame(boardLoop); };
  function boardLoop(now) {
    braf = 0;
    const cs = getComputedStyle(root); inkC = cs.getPropertyValue('--ink').trim(); accC = cs.getPropertyValue('--accent').trim();
    bctx.setTransform(bdpr, 0, 0, bdpr, 0, 0);
    bctx.clearRect(0, 0, bw, bh);
    for (let i = segs.length - 1; i >= 0; i--) if (now - segs[i].t > LIFE) segs.splice(i, 1);
    bctx.lineWidth = 1.2; bctx.strokeStyle = inkC; bctx.fillStyle = inkC;
    segs.forEach(sg => {
      const age = (now - sg.t) / LIFE, grow = Math.min(1, (now - sg.g) / 140);
      bctx.globalAlpha = Math.max(0, 1 - age * age);
      bctx.beginPath(); bctx.moveTo(sg.a.x, sg.a.y);
      bctx.lineTo(sg.a.x + (sg.b.x - sg.a.x) * grow, sg.a.y + (sg.b.y - sg.a.y) * grow); bctx.stroke();
      bctx.fillRect(sg.a.x - 2, sg.a.y - 2, 4, 4);
    });
    if (hover) {
      bctx.globalAlpha = .45; bctx.strokeStyle = accC; bctx.lineWidth = 1;
      bctx.setLineDash([4, 4]);
      bctx.beginPath(); bctx.moveTo(0, hover.sy); bctx.lineTo(bw, hover.sy); bctx.moveTo(hover.sx, 0); bctx.lineTo(hover.sx, bh); bctx.stroke();
      bctx.setLineDash([]);
      bctx.globalAlpha = 1; bctx.strokeRect(hover.sx - 4, hover.sy - 4, 8, 8);
    }
    bctx.globalAlpha = 1;
    if (segs.length || hover) braf = requestAnimationFrame(boardLoop);
  }
  if (!coarse) {
    boardSec.addEventListener('pointermove', e => {
      if (e.target.closest('.brief')) { if (hover) { hover = null; lastPt = null; kick(); } return; }
      const r = boardSec.getBoundingClientRect();
      const sx = Math.round((e.clientX + 1) / G) * G - 1 - r.left + .5, sy = Math.round((e.clientY + 1) / G) * G - 1 - r.top + .5;
      hover = { sx, sy };
      const now = performance.now();
      if (lastPt && (sx !== lastPt.x || sy !== lastPt.y)) {
        const mid = { x: sx, y: lastPt.y };
        // collinear moves extend the current stroke; a turn starts a new one (and gets a node)
        const add = (A, B, t) => {
          const L = segs[segs.length - 1], hz = A.y === B.y;
          const pan = B.x / bw * 2 - 1;
          snd.drive('pencil', Math.min(.45, .12 + Math.hypot(B.x - A.x, B.y - A.y) / 160), { rate: 1.05, pan });
          if (L && L.b.x === A.x && L.b.y === A.y && (L.a.y === L.b.y) === hz && now - L.t < 900) { L.b = B; L.t = t; return; }
          snd.tick(pan);
          segs.push({ a: A, b: B, t, g: t });
        };
        if (mid.x !== lastPt.x) add(lastPt, mid, now);
        if (sy !== lastPt.y) add(mid, { x: sx, y: sy }, now);
      }
      lastPt = { x: sx, y: sy };
      xyEl.textContent = `x ${String(Math.round(sx)).padStart(4, '0')} · y ${String(Math.round(sy)).padStart(4, '0')}`;
      kick();
    });
    boardSec.addEventListener('pointerleave', () => { hover = null; lastPt = null; kick(); });
  }

  /* the giant words of the build, traced against the build's own progress */
  const giants = [...document.querySelectorAll('.giant .tx')];
  const S = [.07, .25, .465, .665], E = [.25, .465, .665, 9];
  stage?.onGiant(p => {
    giants.forEach((el, i) => {
      const tr = traces.get(el); tr.silent = true;
      const inn = range(p, S[i] + .004, S[i] + .07), out = range(p, E[i] - .018, E[i]);
      tr.set(inn);
      el.style.opacity = (1 - out).toFixed(3);
      el.style.transform = out ? `translateY(${(-18 * easeIO(out)).toFixed(2)}px)` : '';
      el.style.setProperty('--u', (easeIO(range(p, S[i] - .004, S[i] + .035)) * (1 - out)).toFixed(4));
    });
  });

  /* datum rail: the page's elevations */
  const datum = document.querySelector('.datum');
  const marks = [];
  const addMark = (label, yFn) => { const m = document.createElement('i'); m.className = 'datum-mark'; m.innerHTML = `<span>${label}</span>`; datum.append(m); marks.push({ m, yFn }); };
  const span = buildSpan;
  [0, .07, .25, .465, .665].forEach((f, i) => addMark(`0${i + 1}`, () => buildEl.offsetTop + span() * f));
  document.querySelectorAll('.sec').forEach(sec => addMark(sec.dataset.sheet, () => sec.offsetTop - innerHeight * .45));
  let maxY = 1;
  const placeMarks = () => { maxY = Math.max(1, document.documentElement.scrollHeight - innerHeight); marks.forEach(k => { k.pos = clamp(k.yFn() / maxY); k.m.style.top = `${(k.pos * 100).toFixed(3)}%`; }); };
  placeMarks();
  const onScroll = () => {
    const d = clamp(scrollY / maxY);
    datum.style.setProperty('--d', d.toFixed(4));
    let cur = null;
    marks.forEach(k => { const on = d >= k.pos - .0005; k.m.classList.toggle('is-on', on); if (on) cur = k; });
    marks.forEach(k => k.m.classList.toggle('is-cur', k === cur));
  };
  lenis ? lenis.on('scroll', onScroll) : addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  let rt = 0, lastW = innerWidth, lastH = innerHeight;
  addEventListener('resize', () => {
    // a phone's browser bars sliding in or out only changes the height a little: the stage
    // re-measures itself; a full relayout here would make the page jump under the thumb
    const barsOnly = coarse && innerWidth === lastW && Math.abs(innerHeight - lastH) < 160;
    lastW = innerWidth; lastH = innerHeight;
    if (barsOnly) { stage?.touch(); return; }
    clearTimeout(rt);
    rt = setTimeout(() => {
      traces.forEach(t => t.layout());
      document.querySelectorAll('.sec-head').forEach(h => h._place && h._place());
      ScrollTrigger.refresh(); placeMarks(); onScroll(); stage?.touch();
    }, 150);
  });
  ScrollTrigger.refresh();
}

(async () => {
  try { await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]); } catch (e) {}
  construct();
  const heroTr = traces.get(document.querySelector('.hero-title .tx'));
  const introEl = document.querySelector('.intro');
  if (!stage || reduced) { introEl?.remove(); heroTr.set(1); if (stage) stage.touch(); ready(); return; }
  const I = stage.intro;
  // the plan picks up where the tablet left off: disc and crescent are already drawn
  const heroIn = (fromPlan = 0, delay = .15) => {
    const h = { t: 0 };
    I.plan = fromPlan; stage.touch();
    const tl = gsap.timeline({ delay, onUpdate: stage.touch });
    tl.to(I, { cons: 1, duration: 1.5, ease: 'power2.inOut' }, 0)
      .to(I, { plan: 1, duration: fromPlan ? 1.2 : 1.7, ease: 'power2.inOut' }, fromPlan ? .1 : .55)
      .to(I, { dim: 1, duration: 1.1, ease: 'power2.out' }, fromPlan ? .7 : 1.6)
      .to(I, { anno: 1, duration: .6, ease: 'power1.out' }, fromPlan ? 1.3 : 2.3)
      .add(ready, fromPlan ? .4 : 1.1)
      .to(h, { t: 1, duration: 2.6, ease: 'none', onUpdate: () => heroTr.set(h.t) }, fromPlan ? .4 : 1.1);
  };
  snd.setSeason(season);
  if (introEl && scrollY < 40) {
    try { history.scrollRestoration = 'manual'; } catch (e) {}
    lenis?.stop();
    stage.hold(true);
    // the tablet has drawn the whole hero: underneath it, the page is put in exactly that state
    const land = () => {
      Object.assign(I, { cons: 1, plan: 1, dim: 1, anno: 1 });
      heroTr.set(1); ready(); stage.touch();
    };
    try {
      await runIntro({ gsap, flat: () => stage.flat(), onEnter: land });
    } catch (e) { console.warn('intro off', e); document.querySelector('.intro')?.remove(); document.documentElement.classList.remove('is-intro'); heroIn(); }
    stage.hold(false);
    lenis?.start();
    ScrollTrigger.refresh();
  } else {
    introEl?.remove();
    heroIn();
  }
})();

window.__oblune = { stage, lenis, traces };
