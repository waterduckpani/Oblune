import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* =========================================================
   The founder, sculpted in code.
   Proportions measured from a photograph (face units: brow y .12,
   eyes .01, nose base −.29, mouth −.45, chin −.82; eyes ±.28).
   Drawn like the building: a rising plane reveals the line
   drawing, the mass follows, features are inked, then light.
   ========================================================= */

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const range = (p, a, b) => clamp((p - a) / (b - a));
const lerp = (a, b, t) => a + (b - a) * t;
const easeIO = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = t => 1 - Math.pow(1 - t, 3);
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const G = (x, cx, sx, y, cy, sy) => Math.exp(-(((x - cx) / sx) ** 2) - (((y - cy) / sy) ** 2));

/* ---------- the sculpt ---------- */
function sculptPoint(d) {
  // base: an egg, wider at the temples, narrowing to the jaw
  let x = d.x * .6, y = d.y * .9 + .08, z = d.z * .7 - .06;
  const kj = sstep(-.02, -.82, y);
  x *= 1 - .34 * kj;
  if (z < 0) z *= 1 - .42 * kj;
  z += .05 * kj * sstep(.2, .6, d.z);                       // chin carries forward
  x *= 1 - .05 * sstep(.2, .7, y) * sstep(.3, .7, d.z);      // temples step in

  // features on the front of the face
  const f = sstep(.25, .62, d.z);
  if (f > 0) {
    let dz = 0;
    dz += .03 * G(x, 0, .32, y, .24, .14);                                     // forehead
    for (const s of [-1, 1]) {
      dz += .036 * G(x, s * .27, .14, y, .095, .045);                          // brow ridge
      dz -= .078 * G(x, s * .28, .11, y, .012, .062);                          // eye socket
      dz += .034 * G(x, s * .28, .055, y, .012, .032);                         // eyeball
      dz += .05 * G(x, s * .31, .11, y, -.19, .085);                           // smiling cheek
      dz += .038 * G(x, s * .105, .045, y, -.268, .035);                       // nostril wing
      const t = clamp((x * s - .15) / .14);                                    // smile fold
      dz -= .012 * Math.exp(-(((y - lerp(-.27, -.47, t)) / .03) ** 2)) * sstep(.12, .17, x * s) * (1 - sstep(.28, .33, x * s));
    }
    // nose: a ridge that widens and lifts toward the tip, then tucks under
    if (y < .08 && y > -.34) {
      const t = (.08 - y) / .37, w = .042 + .06 * t;
      const h = (.03 + .19 * Math.pow(t, 1.5)) * sstep(-.335, -.25, y);
      dz += h * Math.exp(-((x / w) ** 2));
    }
    // the smile: lips, an open mouth crease, corners lifted
    const ax = clamp(Math.abs(x) / .25);
    dz += .03 * G(x, 0, .19, y, -.405, .03);                                   // upper lip
    dz += .034 * G(x, 0, .16, y, -.505, .038);                                 // lower lip
    const ym = -.452 + .07 * ax * ax;
    dz -= .03 * Math.exp(-(((y - ym) / .028) ** 2)) * (1 - sstep(.92, 1.05, Math.abs(x) / .25));
    dz += .045 * G(x, 0, .13, y, -.72, .07);                                   // chin
    z += dz * f;
  }

  // hair: a dark mass with a fringe over the forehead and volume on top
  const ax = Math.abs(x);
  const front = .3 - .05 * clamp(-x / .5) + .035 * Math.abs(Math.sin(x * 23)) + .015 * Math.sin(x * 51);   // a jagged fringe, lower to one side
  let yT = lerp(front, .0, sstep(.36, .56, ax));                               // down over the tops of the ears
  if (z < 0) yT = lerp(yT, -.36, sstep(0, -.42, z));                           // to the nape at the back
  const hair = y > yT ? 1 : 0;
  if (hair) {
    const n = Math.sin(x * 21 + y * 9) * Math.sin(z * 17 - x * 6) * .55 + Math.sin(y * 29 + z * 13 + x * 4) * .3 + Math.sin(x * 41 - z * 23) * .15;
    const top = sstep(.15, 1, y);
    const th = .09 + .2 * top + .045 * n + .05 * sstep(-.1, .45, -x) * top;      // fuller on top, swept to one side
    const len = Math.hypot(x, y - .1, z + .05) || 1;
    x += x / len * th; y += (y - .1) / len * th * 1.15; z += (z + .05) / len * th;
    // the fringe juts forward and droops over the forehead
    const fr = sstep(.35, .7, d.z) * (1 - sstep(.45, .8, y));
    z += .09 * fr; y -= .05 * fr;
  }
  return [x, y, z, hair];
}

export function buildHead() {
  const base = new THREE.IcosahedronGeometry(1, 30);
  const pos = base.attributes.position, n = pos.count;
  const out = new Float32Array(n * 3), hairV = new Float32Array(n);
  const v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    const [x, y, z, h] = sculptPoint(v);
    out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = z; hairV[i] = h;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(out, 3));
  // a face is hair if most of its corners are: a crisp hairline, facet by facet
  const hairF = new Float32Array(n);
  for (let i = 0; i < n; i += 3) { const h = hairV[i] + hairV[i + 1] + hairV[i + 2] >= 2 ? 1 : 0; hairF[i] = hairF[i + 1] = hairF[i + 2] = h; }
  g.setAttribute('aHair', new THREE.BufferAttribute(hairF, 1));
  g.computeVertexNormals();

  // ears and neck, in the same paper
  const ear = s => {
    const e = new THREE.SphereGeometry(1, 14, 10).toNonIndexed();
    e.scale(.055, .165, .115); e.rotateY(s * .35); e.rotateZ(s * -.08); e.translate(s * .565, -.1, -.03);
    e.setAttribute('aHair', new THREE.BufferAttribute(new Float32Array(e.attributes.position.count), 1));
    return e;
  };
  const neck = new THREE.CylinderGeometry(.27, .33, .66, 28, 3).toNonIndexed();
  neck.rotateX(.16); neck.translate(0, -.86, -.15);
  neck.setAttribute('aHair', new THREE.BufferAttribute(new Float32Array(neck.attributes.position.count), 1));
  const parts = [ear(-1), ear(1), neck];
  parts.forEach(e => e.deleteAttribute('uv'));
  const all = mergeGeometries([g, ...parts]);
  all.computeVertexNormals();
  return all;
}

/* ---------- the stage ---------- */
export function mountHead(canvas, colors) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0, 0);
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(20, 1, .1, 50);
  cam.position.set(0, .05, 9); cam.lookAt(0, -.16, 0);

  const C = k => new THREE.Color(colors()[k]);
  const lineClip = new THREE.Plane(new THREE.Vector3(0, -1, 0), -2);
  const massClip = new THREE.Plane(new THREE.Vector3(0, -1, 0), -2);
  const bandLow = new THREE.Plane(new THREE.Vector3(0, 1, 0), 2);

  // the sculpt, then a fringe of tapered strands swept across the forehead
  const headGeo = buildHead();
  const probe = new THREE.Mesh(headGeo); probe.updateMatrixWorld();
  const rc = new THREE.Raycaster();
  let sd = 3; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const strands = [];
  const strand = (from, dirV, len, w) => {
    const c = new THREE.ConeGeometry(w, len, 5, 1).toNonIndexed();
    c.translate(0, -len / 2, 0); c.scale(1, 1, .3);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dirV.clone().normalize());
    c.applyQuaternion(q); c.translate(from.x, from.y, from.z);
    c.deleteAttribute('uv');
    c.setAttribute('aHair', new THREE.BufferAttribute(new Float32Array(c.attributes.position.count).fill(1), 1));
    strands.push(c);
  };
  for (let k = 0; k < 17; k++) {
    const x = lerp(-.46, .44, k / 16) + (rnd() - .5) * .04, y = .4 + .05 * Math.cos(x * 3) + rnd() * .03;
    rc.set(new THREE.Vector3(x, y, 3), new THREE.Vector3(0, 0, -1));
    const h = rc.intersectObject(probe, false)[0]; if (!h) continue;
    const from = h.point.clone().addScaledVector(h.face.normal, -.015);
    const sweep = -.55 - .25 * rnd() - .3 * clamp((x + .1) / .5);        // swept across to one side
    strand(from, new THREE.Vector3(sweep, -1, .12 + .06 * rnd()), .24 + .1 * rnd(), .034 + .016 * rnd());
  }
  for (let k = 0; k < 0; k++) {                                          // (crown clumps: off, they read as scales)
    const a = rnd() * Math.PI * 2, el = .35 + rnd() * .55;
    const dirO = new THREE.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el));
    rc.set(dirO.clone().multiplyScalar(3), dirO.clone().negate());
    const h = rc.intersectObject(probe, false)[0]; if (!h || h.point.y < .25) continue;
    const from = h.point.clone().addScaledVector(h.face.normal, -.02);
    strand(from, new THREE.Vector3(-.6 + h.point.x * -.3, -.35, h.point.z < 0 ? -.8 : .2).add(h.face.normal.clone().multiplyScalar(.5)), .16 + .1 * rnd(), .07 + .03 * rnd());
  }
  const geo = mergeGeometries([headGeo, ...strands]);
  geo.computeVertexNormals();
  const skin = new THREE.Color(), hairC = new THREE.Color();
  const mass = new THREE.MeshStandardMaterial({ roughness: .86, metalness: 0, flatShading: true, clippingPlanes: [massClip], polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const uni = { uSkin: { value: skin }, uHair: { value: hairC }, uFlat: { value: 1 }, uPaper: { value: C('paper') } };
  mass.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aHair; varying float vHair;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHair = aHair;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSkin; uniform vec3 uHair; uniform vec3 uPaper; uniform float uFlat; varying float vHair;')
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( mix(uSkin, uHair, vHair), opacity );')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, uPaper, uFlat);');
  };
  const head = new THREE.Group(); scene.add(head);
  const mesh = new THREE.Mesh(geo, mass); mesh.castShadow = mesh.receiveShadow = true; head.add(mesh);

  // ink: an outline hull, crease lines, and the triangulation shown where the plane passes
  const inkMat = new THREE.LineBasicMaterial({ color: C('ink'), transparent: true, clippingPlanes: [lineClip] });
  const creases = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 21), inkMat); head.add(creases);
  const wireMat = new THREE.LineBasicMaterial({ color: C('ink'), transparent: true, opacity: .22, clippingPlanes: [lineClip, bandLow] });
  const wire = new THREE.LineSegments(new THREE.WireframeGeometry(geo), wireMat); head.add(wire);
  const hullMat = new THREE.MeshBasicMaterial({ color: C('ink'), side: THREE.BackSide, clippingPlanes: [massClip], transparent: true, opacity: 0 });
  hullMat.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normal * .012;'); };
  const hull = new THREE.Mesh(geo, hullMat); head.add(hull);

  // the inked features, projected onto the sculpt
  const ray = new THREE.Raycaster(), o = new THREE.Vector3(), dir = new THREE.Vector3(0, 0, -1);
  mesh.updateMatrixWorld();
  const onFace = (x, y, lift = .006) => {
    ray.set(o.set(x, y, 3), dir);
    const h = ray.intersectObject(mesh, false)[0];
    if (!h) return null;
    const nrm = h.face.normal.clone();
    return { p: h.point.clone().addScaledVector(nrm, lift), n: nrm };
  };
  const featMat = new THREE.MeshBasicMaterial({ color: C('ink') });
  const feats = [];
  const stroke = (pts2, r, seg = 40) => {
    const pts = pts2.map(([x, y]) => onFace(x, y)).filter(Boolean).map(h => h.p);
    if (pts.length < 2) return;
    const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, 6);
    const m = new THREE.Mesh(tg, featMat); m.geometry.setDrawRange(0, 0); head.add(m);
    feats.push({ m, n: tg.index.count });
  };
  const curve = (f, a, b, k = 9) => Array.from({ length: k }, (_, i) => { const x = lerp(a, b, i / (k - 1)); return [x, f(x)]; });
  for (const s of [-1, 1]) {
    // brows: three strokes make a brush-thick line
    for (const dy of [-.012, 0, .012]) stroke([[s * .43, .128 + dy], [s * .36, .158 + dy], [s * .27, .17 + dy], [s * .15, .148 + dy]], .009);
    stroke(curve(x => .012 + .046 * (1 - ((x - s * .28) / .115) ** 2), s * .395, s * .165), .0075);   // upper lid, a smiling squint
    stroke(curve(x => -.004 + .012 * (1 - ((x - s * .28) / .1) ** 2), s * .37, s * .19, 7), .0042); // lower lid
    stroke(curve(x => lerp(-.29, -.44, clamp((x * s - .16) / .12)) , s * .16, s * .27, 7), .003);    // smile fold, a light touch
    stroke([[s * .045, -.292], [s * .085, -.3], [s * .115, -.283]], .0055);                          // nostril
    stroke([[s * .56, .0], [s * .6, -.08], [s * .585, -.2]], .006);                                 // ear
  }
  const up = x => -.428 + .03 * (x / .25) ** 2, lo = x => -.5 + .1 * (x / .25) ** 2;
  stroke(curve(up, -.25, .25, 13), .0065);
  stroke(curve(lo, -.25, .25, 13), .0065);
  stroke(curve(x => lerp(up(x), lo(x), .3), -.2, .2, 11), .003);                                     // where the teeth meet
  // irises, dark discs
  const irisMat = new THREE.MeshBasicMaterial({ color: C('ink'), transparent: true, opacity: 0 });
  const irises = [-1, 1].map(s => {
    const h = onFace(s * .275, .022, .009); const d = new THREE.Mesh(new THREE.CircleGeometry(.03, 20), irisMat);
    d.position.copy(h.p); d.lookAt(h.p.clone().add(h.n)); head.add(d); return d;
  });
  // teeth: a paper-white crescent
  const tv = [];
  const NX = 18, NY = 3;
  const grid = [];
  for (let i = 0; i <= NX; i++) { const x = lerp(-.235, .235, i / NX); const row = []; for (let j = 0; j <= NY; j++) row.push(onFace(x, lerp(up(x), lo(x), j / NY) - .004, .004)?.p); grid.push(row); }
  for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) {
    const a = grid[i][j], b = grid[i + 1][j], c = grid[i + 1][j + 1], d = grid[i][j + 1];
    if (a && b && c && d) tv.push(...a.toArray(), ...b.toArray(), ...c.toArray(), ...a.toArray(), ...c.toArray(), ...d.toArray());
  }
  const teethG = new THREE.BufferGeometry(); teethG.setAttribute('position', new THREE.Float32BufferAttribute(tv, 3));
  const teethMat = new THREE.MeshBasicMaterial({ color: '#fbfaf6', transparent: true, opacity: 0, side: THREE.DoubleSide });
  head.add(new THREE.Mesh(teethG, teethMat));

  // construction guides: the classic head construction, in 3D
  const guideMat = new THREE.LineDashedMaterial({ color: C('accent'), transparent: true, opacity: 0, dashSize: .045, gapSize: .03 });
  const guides = new THREE.Group(); head.add(guides);
  const ring = (r, y, rx = r, rz = r, seg = 96) => { const p = []; for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; p.push(new THREE.Vector3(Math.cos(a) * rx, y, Math.sin(a) * rz)); } return p; };
  const gLines = [];
  const addG = pts => { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), guideMat); l.computeLineDistances(); l.userData.n = pts.length; l.geometry.setDrawRange(0, 0); guides.add(l); gLines.push(l); };
  const cran = []; for (let i = 0; i <= 96; i++) { const a = i / 96 * Math.PI * 2; cran.push(new THREE.Vector3(0, .3 + Math.sin(a) * .74, Math.cos(a) * .74 - .1)); }
  addG(cran);                                                                                // side circle of the cranium
  addG(ring(.7, .3, .66, .76));                                                              // its equator
  addG([new THREE.Vector3(0, 1.25, .2), new THREE.Vector3(0, -1.05, .2)]);                   // centre axis
  const arc = (y, rx, rz) => Array.from({ length: 49 }, (_, i) => { const a = -.15 + (Math.PI + .3) * i / 48; return new THREE.Vector3(Math.cos(a) * rx, y, Math.sin(a) * rz); });
  [.12, .012, -.29, -.45, -.82].forEach(y => addG(arc(y, .66, .76)));   // brow, eyes, nose, mouth, chin

  // floating: a soft shadow below, and the neck's cut drawn as a section
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(.9, 48), new THREE.MeshBasicMaterial({ color: C('ink'), transparent: true, opacity: 0 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = -1.72; shadow.scale.set(1, .55, 1); scene.add(shadow);
  const cutMat = new THREE.LineBasicMaterial({ color: C('accent'), transparent: true, opacity: 0 });
  const cutRing = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(ring(1, 0, .29, .29, 48)), cutMat);
  cutRing.position.set(0, -1.2, -.09); cutRing.scale.setScalar(1.17); head.add(cutRing);

  const hemi = new THREE.HemisphereLight('#ffffff', '#9aa4ae', 0);
  const sun = new THREE.DirectionalLight('#ffffff', 0);
  sun.position.set(-2.6, 3.2, 4.2); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: .5, far: 12 }); sun.shadow.bias = -.0015; sun.shadow.normalBias = .02;
  scene.add(hemi, sun);

  function setColors() {
    const c = colors();
    skin.set(c.stone); hairC.set(c.stone).lerp(new THREE.Color(c.ink), .62);
    uni.uPaper.value.set(c.paper);
    [inkMat, wireMat, featMat, irisMat].forEach(m => m.color.set(c.ink));
    hullMat.color.set(c.ink); shadow.material.color.set(c.ink);
    guideMat.color.set(c.accent); cutMat.color.set(c.accent);
  }
  setColors();

  let W = 1, H = 1, u = 0, mx = 0, my = 0, mxs = 0, mys = 0, visible = false, dirty = true;
  function resize() {
    const r = canvas.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height);
    renderer.setSize(W, H, false); cam.aspect = W / H;
    cam.fov = W / H < .75 ? 26 : 20; cam.updateProjectionMatrix(); dirty = true;
  }
  resize(); addEventListener('resize', resize);

  function apply(t) {
    const g = range(u, .02, .22), gFade = 1 - range(u, .56, .72);
    guideMat.opacity = .85 * range(u, .02, .04) * gFade;
    gLines.forEach((l, i) => l.geometry.setDrawRange(0, Math.floor(l.userData.n * easeIO(range(g, i * .09, i * .09 + .42)))));
    // the plane rises through the head: lines first, the mass a little behind, the mesh shown in between
    const Y = lerp(-1.45, 1.95, easeIO(range(u, .14, .52)));
    lineClip.constant = Y; massClip.constant = Y - .3; bandLow.constant = -(Y - .32);
    mesh.visible = creases.visible = Y > -1.42;
    wire.visible = range(u, .14, .52) > 0 && range(u, .14, .52) < 1;
    // features inked
    feats.forEach((f, i) => f.m.geometry.setDrawRange(0, Math.floor(f.n * easeIO(range(u, .5 + i * .004, .58 + i * .004)) / 3) * 3));
    irisMat.opacity = range(u, .58, .64);
    teethMat.opacity = range(u, .6, .66);
    // light
    const solid = easeIO(range(u, .6, .76));
    uni.uFlat.value = 1 - solid;
    hemi.intensity = 1.9 * solid; sun.intensity = 2.3 * solid;
    hullMat.opacity = solid;
    inkMat.opacity = 1 - .55 * solid;
    shadow.material.opacity = .1 * solid;
    cutMat.opacity = .9 * range(u, .5, .56);
    // float and turn
    const fl = easeOut(range(u, .6, .85));
    mxs += (mx - mxs) * .06; mys += (my - mys) * .06;
    head.position.y = Math.sin(t * .9) * .06 * fl;
    head.rotation.y = lerp(.0, .28 * Math.sin(t * .32) + mxs * .5, fl) + lerp(-.5, 0, easeOut(range(u, .1, .55)));
    head.rotation.x = lerp(0, -.05 + mys * .14, fl);
    shadow.scale.set(1 - .06 * head.position.y, .55, 1);
  }

  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { rootMargin: '100px' });
  io.observe(canvas);
  function frame(t) {
    if (!visible) return;
    const moving = Math.abs(mx - mxs) > 1e-3 || Math.abs(my - mys) > 1e-3;
    if (!(dirty || moving || u > .6)) return;
    dirty = false;
    apply(t);
    renderer.render(scene, cam);
  }
  return {
    set(v) { if (v !== u) { u = v; dirty = true; } },
    mouse(x, y) { mx = x; my = y; },
    setColors() { setColors(); dirty = true; },
    frame, resize,
    facets: geo.attributes.position.count / 3,
  };
}
