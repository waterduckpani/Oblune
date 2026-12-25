/* The person's bones. Loads the body (one skinned mesh, made in Blender: see tools/person) and turns a pose into joint matrices.
   Everything here is geometry: what they do and when is decided in body.js.
   World: x right, y up, the glass is z = 0 and they stand behind it. One unit is half the height of a wide screen; U units = 1 metre. */
export const U = 2.85;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
/* ---- vectors and turns ---- */
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(a[0], a[1], a[2]);
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const Q = { // quaternions, x y z w
  id: [0, 0, 0, 1], mul: (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]],
  inv: a => [-a[0], -a[1], -a[2], a[3]], axis: (v, t) => { const s = Math.sin(t / 2); return [v[0] * s, v[1] * s, v[2] * s, Math.cos(t / 2)]; },
  rot: (q, v) => { const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; },
  norm: q => { const l = Math.hypot(...q) || 1; return q.map(v => v / l); },
  slerp: (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1; if (d < 0) { d = -d; s = -1; } if (d > .9995) return Q.norm(a.map((v, i) => v + (b[i] * s - v) * t)); const o = Math.acos(d), k = Math.sin(o), p = Math.sin((1 - t) * o) / k, r = Math.sin(t * o) / k * s; return a.map((v, i) => v * p + b[i] * r); },
  // from three axes (columns)
  from: (x, y, z) => { const t = x[0] + y[1] + z[2]; if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; } if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; return [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; } if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; return [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; } const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; return [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s]; },
  // a frame that points y along `u` and keeps x as near as it can to `h`
  frame: (u, h) => { const y = norm(u), x = norm(sub(h, mul(y, dot(h, y)))), z = cross(x, y); return Q.from(x, y, z); },
  euler: (yaw, pitch, roll) => Q.mul(Q.mul(Q.axis([0, 1, 0], yaw), Q.axis([1, 0, 0], pitch)), Q.axis([0, 0, 1], roll)),
};
export const FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky'];

/* the person arrives packed (tools/person/pack.mjs): the triangles first, then every column of the vertices as differences from a guess
   made out of neighbours that are already there. a browser that cannot unzip by itself takes the plain file */
const zipped = typeof DecompressionStream === 'function';
export async function loadPerson(base) {
  const [J, raw] = await Promise.all([fetch(base + 'person.json').then(r => r.json()), fetch(base + (zipped ? 'person.pack' : 'person.bin')).then(r => { if (!r.ok) throw r.status; return zipped ? new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : r.arrayBuffer(); })]);
  return zipped ? { ...J, bin: unpack(J, new Uint8Array(raw)), indexOffset: J.verts * J.stride } : { ...J, bin: raw };
}
export function unpack(J, z) {
  const n = J.verts, s = J.stride, m = J.indices, A = J.attributes, buf = new ArrayBuffer(n * s + m * 2), V = new Uint8Array(buf, 0, n * s), W = new Int16Array(buf, 0, n * s / 2), I = new Uint16Array(buf, n * s, m), pa = new Int32Array(n).fill(-1), pb = new Int32Array(n).fill(-1), pc = new Int32Array(n).fill(-1), seen = new Uint8Array(n), edge = new Map(); let top = 0;
  for (let i = 0; i < m; i++) { const v = (top - (z[i] | z[m + i] << 8)) & 65535; I[i] = v; if (v >= top) top = v + 1; }
  for (let i = 0; i < m; i += 3) { for (let j = 0; j < 3; j++) { const v = I[i + j]; if (seen[v]) continue; seen[v] = 1; const a = I[i + (j + 1) % 3], b = I[i + (j + 2) % 3], x = seen[a] && a < v ? a : -1, y = seen[b] && b < v ? b : -1; if (x >= 0 && y >= 0) { const o = edge.get(x < y ? x * 65536 + y : y * 65536 + x); pa[v] = x; pb[v] = y; if (o !== undefined && o < v) pc[v] = o; } else pa[v] = x >= 0 ? x : y >= 0 ? y : v - 1; } for (let j = 0; j < 3; j++) { const a = I[i + j], b = I[i + (j + 1) % 3]; edge.set(a < b ? a * 65536 + b : b * 65536 + a, I[i + (j + 2) % 3]); } }
  let o = m * 2; const two = [0, 1, 2].map(i => [A.position.offset + i * 2, 2]).concat([0, 1].map(i => [A.uv.offset + i * 2, 1])), wide = new Set(two.flatMap(([c]) => [c, c + 1])), g = new Int32Array(n);
  for (const [c, sh] of two) { const w = s >> 1, k = c >> 1; for (let v = 0; v < n; v++) { const e = z[o + v] | z[o + n + v] << 8, a = pa[v], b = pb[v], q = a < 0 ? 0 : b < 0 ? g[a] : pc[v] >= 0 ? g[a] + g[b] - g[pc[v]] : (g[a] + g[b]) >> 1; g[v] = (q + ((e >> 1) ^ -(e & 1))) << 16 >> 16; W[v * w + k] = g[v] << sh; } o += n * 2; }
  for (let c = 0; c < s; c++) { if (wide.has(c)) continue; const joint = c >= A.joints.offset && c < A.joints.offset + 4, sign = c >= A.normal.offset && c < A.normal.offset + 3; for (let v = 0; v < n; v++) { const a = pa[v], b = pb[v], q = a < 0 ? 0 : joint || b < 0 ? g[a] : (g[a] + g[b]) >> 1, x = (q + z[o + v]) & 255; g[v] = sign ? x << 24 >> 24 : x; V[v * s + c] = x; } o += n; }
  return buf;
}
export function makeBones(data) {
  const J = data.joints, n = J.length, id = Object.fromEntries(J.map((j, i) => [j.name, i])), up = J.map(j => (j.parent == null || j.parent === '' ? -1 : typeof j.parent === 'number' ? j.parent : id[j.parent]));
  const P0 = J.map(j => j.pos), Q0 = J.map(j => { const r = j.rot; return Q.norm(Q.from([r[0], r[1], r[2]], [r[3], r[4], r[5]], [r[6], r[7], r[8]])); });
  const qL = J.map((j, i) => (up[i] < 0 ? Q0[i] : Q.mul(Q.inv(Q0[up[i]]), Q0[i]))), pL = J.map((j, i) => (up[i] < 0 ? mul(P0[i], U) : mul(Q.rot(Q.inv(Q0[up[i]]), sub(P0[i], P0[up[i]])), U)));
  const pos = P0.map(p => mul(p, U)), rot = Q0.map(q => q.slice()), out = new Float32Array(n * 12);
  const side = s => { const g = k => id[k + s], sh = P0[g('armU')], el = P0[g('armF')], wr = P0[g('hand')], u0 = norm(sub(el, sh)), f0 = norm(sub(wr, el)), h0 = norm(cross(u0, norm(add(f0, [0, 0, .35]))));
    return { s, k: s === 'L' ? -1 : 1, clav: g('clav'), armU: g('armU'), armF: g('armF'), armT: g('armT'), hand: g('hand'), f: FINGERS.map(n => [1, 2, 3].map(i => id[n + i + s])), u0, f0, h0, a: len(sub(el, sh)) * U, b: len(sub(wr, el)) * U, B0: Q.inv(Q.frame(u0, h0)), F0: Q.inv(Q.frame(f0, h0)) }; };
  const A = [side('L'), side('R')];
  const world = (i, q) => { rot[i] = q; }, place = i => { const p = up[i]; pos[i] = add(pos[p], Q.rot(rot[p], pL[i])); };
  /* where a fingertip is, from the wrist, for a hand held at turn q with these fingers */
  const TIP = [.024, .022, .023, .022, .020];
  function fingers(a, q, wrist, F, write) { const tips = []; for (let f = 0; f < 5; f++) { let p = wrist, r = q; for (let k = 0; k < 3; k++) { const i = a.f[f][k]; p = add(p, Q.rot(r, pL[i])); r = Q.mul(r, qL[i]); if (k === 0) { r = Q.mul(r, Q.axis([0, 0, 1], F[f][3] * a.k)); if (f === 0 && F[f][4]) r = Q.mul(r, Q.axis([0, 1, 0], F[f][4] * a.k)); } r = Q.mul(r, Q.axis([1, 0, 0], F[f][k])); if (write) { pos[i] = p; rot[i] = r; } } tips.push(add(p, Q.rot(r, [0, TIP[f] * U, 0]))); } return tips; }
  const B = { J, id, A, pos, rot, out, n, fingers, U };
  /* body: { at: middle of the shoulders, turn, head } ; arms: [{ wrist, q, F, pole, shrug }] */
  B.solve = (body, arms) => {
    const C = body.turn, hp = Q.slerp(Q.id, C, .35), sp = Q.slerp(Q.id, C, .7), put = (n, d) => world(id[n], Q.mul(d, Q0[id[n]]));
    put('hips', hp); put('spine', sp); put('chest', C); put('neck', Q.slerp(C, body.head, .45)); put('head', body.head);
    pos[id.hips] = [0, 0, 0]; for (const k of ['spine', 'chest', 'neck', 'head']) if (up[id[k]] >= 0) place(id[k]);
    // the middle of the shoulders goes where it is asked to be, the rest hangs from that
    for (const a of A) { rot[a.clav] = Q.mul(rot[id.chest], qL[a.clav]); place(a.clav); pos[a.armU] = add(pos[a.clav], Q.rot(rot[a.clav], pL[a.armU])); }
    const m = mul(add(pos[A[0].armU], pos[A[1].armU]), .5), d = sub(body.at, m); for (const k of ['hips', 'spine', 'chest', 'neck', 'head']) pos[id[k]] = add(pos[id[k]], d);
    const br = body.breath || 0; pos[id.chest] = add(pos[id.chest], [0, br, br * .6]);
    A.forEach((a, i) => { const g = arms[i];
      rot[a.clav] = Q.mul(Q.mul(C, Q.axis([0, 0, 1], a.k * (g.shrug || 0))), Q0[a.clav]); place(a.clav); pos[a.armU] = add(pos[a.clav], Q.rot(rot[a.clav], pL[a.armU]));
      const S = pos[a.armU]; let W = g.wrist, v = sub(W, S), L = len(v); const M = (a.a + a.b) * .997, m = Math.abs(a.a - a.b) + .12; g.over = Math.max(0, L - M); if (L > M || L < m) { v = mul(v, clamp(L, m, M) / (L || 1)); W = add(S, v); L = len(v); }
      const n = mul(v, 1 / L), c = (a.a * a.a - a.b * a.b + L * L) / (2 * L), h = Math.sqrt(Math.max(a.a * a.a - c * c, 1e-6)); let p = g.pole; p = sub(p, mul(n, dot(p, n))); p = norm(p); const E = add(add(S, mul(n, c)), mul(p, h)), u = norm(sub(E, S)), f = norm(sub(W, E)); let hx = cross(u, f); if (len(hx) < .02) hx = cross(p, n); hx = norm(hx);
      const Du = Q.mul(Q.frame(u, hx), a.B0), Df = Q.mul(Q.frame(f, hx), a.F0), Dh = Q.mul(g.q, Q.inv(Q0[a.hand])); rot[a.armU] = Q.mul(Du, Q0[a.armU]); pos[a.armF] = E; rot[a.armF] = Q.mul(Df, Q0[a.armF]);
      // the forearm turns with the hand, half of it by half way
      const r = Q.mul(Q.inv(Df), Dh), tw = 2 * Math.atan2(dot([r[0], r[1], r[2]], a.f0), r[3]), t = tw > Math.PI ? tw - 2 * Math.PI : tw < -Math.PI ? tw + 2 * Math.PI : tw; g.twist = t; rot[a.armF] = Q.mul(Q.mul(Df, Q.axis(a.f0, t * .12)), Q0[a.armF]); const Dt = Q.mul(Df, Q.axis(a.f0, t * .62)); rot[a.armT] = Q.mul(Dt, Q0[a.armT]); pos[a.armT] = mixv(E, W, len(sub(P0[a.armT], P0[a.armF])) * U / a.b);
      pos[a.hand] = W; rot[a.hand] = g.q; g.tips = fingers(a, g.q, W, g.F, true); g.S = S; g.E = E; g.W = W; });
    for (let i = 0; i < n; i++) { const D = Q.mul(rot[i], Q.inv(Q0[i])), [x, y, z, w] = D, p = pos[i], c = P0[i], o = i * 12, m = [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
      for (let r = 0; r < 3; r++) { const a = m[r * 3] * U, b = m[r * 3 + 1] * U, e = m[r * 3 + 2] * U; out[o + r * 4] = a; out[o + r * 4 + 1] = b; out[o + r * 4 + 2] = e; out[o + r * 4 + 3] = p[r] - a * c[0] - b * c[1] - e * c[2]; } }
    return out; };
  return B;
}
const mixv = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export { mixv };
