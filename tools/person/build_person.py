"""Builds the person who stands behind the glass, from Blender Studio's CC0 human base meshes. See README.md.
   Blender -b --python build_person.py -- <human_base_meshes_bundle.blend> <out folder> [cache folder]
   Works in Blender's axes (z up, the body faces -y) and turns everything to the site's (y up, facing +z) when it writes."""
import bpy, os, sys, json, math, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
A = sys.argv[sys.argv.index('--') + 1:]; SRC, OUT = A[0], A[1]; CACHE = A[2] if len(A) > 2 else OUT
QUICK = os.environ.get('QUICK'); rng = np.random.default_rng(7); HIP = .93
nrm = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def ss(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# ---------------------------------------------------------------- the source, once, as arrays
def source():
    f = os.path.join(CACHE, 'body.npz')
    if os.path.exists(f): return dict(np.load(f))
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(SRC)); b = bpy.data.objects['GEO-body_male_realistic']; out = {}
    for o in bpy.data.objects:
        if o.type == 'MESH' and not o.name.startswith('GEO-body_male_realistic'): o.hide_viewport = True
    for L in (0, 1, 3):
        b.modifiers[0].levels = L; bpy.context.view_layer.update(); e = b.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = e.to_mesh(); n, k, l = len(m.vertices), len(m.polygons), len(m.loops)
        co = np.empty(n * 3, 'f'); m.vertices.foreach_get('co', co); lt = np.empty(k, 'i'); m.polygons.foreach_get('loop_total', lt); lv = np.empty(l, 'i'); m.loops.foreach_get('vertex_index', lv)
        uv = np.empty(l * 2, 'f'); m.uv_layers.active.data.foreach_get('uv', uv); fs = np.empty(k, 'i'); m.attributes['.sculpt_face_set'].data.foreach_get('value', fs); nr = np.empty(n * 3, 'f'); m.vertex_normals.foreach_get('vector', nr)
        out.update({f'co{L}': co.reshape(-1, 3), f'lt{L}': lt, f'lv{L}': lv, f'uv{L}': uv.reshape(-1, 2), f'fs{L}': fs, f'n{L}': nr.reshape(-1, 3)}); e.to_mesh_clear()
    for s in 'LR':
        e = bpy.data.objects['GEO-body_male_realistic.eye.' + s]; M = np.array(b.matrix_world.inverted() @ e.matrix_world); co = np.array([v.co[:] for v in e.data.vertices]); out['eye' + s] = co @ M[:3, :3].T + M[:3, 3]
        out['eyef' + s] = np.array([list(p.vertices) + [p.vertices[0]] * (4 - len(p.vertices)) for p in e.data.polygons])
    np.savez(f, **out); return out
S = source()
def level(L):
    lt, lv, uv = S[f'lt{L}'], S[f'lv{L}'], S[f'uv{L}']; st = np.r_[0, np.cumsum(lt)[:-1]]; idx = np.stack([st, st + 1, st + 2, np.where(lt == 4, st + 3, st + 2)], 1); return S[f'co{L}'].astype(float), lv[idx], uv[idx], S[f'fs{L}'], S[f'n{L}'].astype(float)
P1, Q1, UV1, FS1, N1 = level(1); P0, Q0, UV0, FS0, N0 = level(0)
def slim(P):  # an ordinary build under the jumper, not the sculpt's
    P = P.copy()
    for k in (-1, 1):
        a, b, c = np.array([.172 * k, .004, 1.345]), np.array([.2941 * k, .003, 1.0905]), np.array([.3758 * k, -.0635, .8816]); m = P[:, 0] * k > .12
        for o, e, amt, f in ((a, b, .15, lambda t: ss(-.12, .20, t) * ss(1.25, .95, t)), (b, c, .13, lambda t: ss(-.10, .10, t) * ss(.92, .55, t))):
            d = e - o; t = (P - o) @ d / (d @ d); ax = o + t[:, None] * d; r = P - ax; near = ss(.11, .075, np.linalg.norm(r, axis=1)); P = np.where(m[:, None], ax + r * (1 - amt * f(t) * near)[:, None], P)
    ch = ss(1.12, 1.20, P[:, 2]) * ss(1.38, 1.30, P[:, 2]) * ss(.20, .14, np.abs(P[:, 0])); P[:, 1] *= 1 - .10 * ch * (P[:, 1] < 0); return P
P1, P0 = slim(P1), slim(P0)

# ---------------------------------------------------------------- the skeleton
v3 = lambda *a: np.array(a, float)
J = {'hips': (None, v3(0, .0, .93)), 'spine': ('hips', v3(0, -.004, 1.05)), 'chest': ('spine', v3(0, .004, 1.20)), 'neck': ('chest', v3(0, .004, 1.425)), 'head': ('neck', v3(0, -.028, 1.515))}
EL, WR = v3(.2941, .003, 1.0905), v3(.3795, -.0675, .8740)
def side(s, k):  # k = +1 for the viewer's right
    j = {'clav': ('chest', v3(.022, -.03, 1.405)), 'armU': ('clav', v3(.172, .004, 1.345)), 'armF': ('armU', EL), 'armT': ('armF', (EL + WR) / 2), 'hand': ('armT', WR)}
    F = {'index': [(.4194, -.1476, .7833), (.4200, -.1605, .7598), (.4177, -.1688, .7411), (.4104, -.1300, .8050), .0455], 'middle': [(.4296, -.1235, .7688), (.4322, -.1362, .7394), (.4318, -.1459, .7178), (.4192, -.1106, .7956), .050],
         'ring': [(.4302, -.0983, .7593), (.4279, -.1063, .7332), (.4251, -.1149, .7128), (.4188, -.0884, .7885), .0455], 'pinky': [(.4213, -.0631, .7579), (.4236, -.0626, .7395), (.4246, -.0630, .7206), (.4107, -.0661, .7858), .036]}
    j['thumb1'] = ('hand', v3(.3735, -.0945, .8640)); j['thumb2'] = ('thumb1', v3(.3673, -.1341, .8413)); j['thumb3'] = ('thumb2', v3(.3697, -.1581, .8175)); tips = {'thumb': v3(.3692, -.1787, .8062)}
    for f, (pip, dip, tip, web, l) in F.items():
        pip, dip, tip, web = map(np.array, (pip, dip, tip, web)); j[f + '1'] = ('hand', pip + nrm(web - pip) * l); j[f + '2'] = (f + '1', pip); j[f + '3'] = (f + '2', dip); tips[f] = tip
    m = v3(k, 1, 1); return {n + s: ((p + s if p != 'chest' else p), q * m) for n, (p, q) in j.items()}, {n + s: q * m for n, q in tips.items()}
TIP = {}
for s, k in (('L', -1), ('R', 1)): a, t = side(s, k); J.update(a); TIP.update(t)
NAMES = list(J); ID = {n: i for i, n in enumerate(NAMES)}; POS = np.array([J[n][1] for n in NAMES]); KID = {'hips': 'spine', 'spine': 'chest', 'chest': 'neck', 'neck': 'head'}
FRAME = {}
def frame(y, z): y = nrm(y); z = nrm(z - y * (z @ y)); return np.stack([np.cross(y, z), y, z], 1)  # columns
END = {}
for n in NAMES:
    if n == 'head': FRAME[n] = frame(v3(0, 0, 1), v3(0, -1, 0)); END[n] = J[n][1] + v3(0, 0, .16); continue
    if n in KID: FRAME[n] = frame(J[KID[n]][1] - J[n][1], v3(0, -1, 0)); END[n] = J[KID[n]][1]; continue
    s, b = n[-1], n[:-1]; k = 1 if s == 'R' else -1; at = lambda q: J[q + s][1]
    palm = np.cross(at('middle1') - at('hand'), at('pinky1') - at('index1')); palm = nrm(palm * -np.sign(palm[0] * k)); 
    if b in ('clav', 'armU', 'armF', 'armT'): e = at({'clav': 'armU', 'armU': 'armF', 'armF': 'hand', 'armT': 'hand'}[b]); END[n] = e; FRAME[n] = frame(e - at(b), v3(0, -1, 0)); continue
    if b == 'hand': END[n] = at('middle1'); FRAME[n] = frame(at('middle1') - at('hand'), palm); continue
    f, i = b[:-1], int(b[-1]); e = at(f + str(i + 1)) if i < 3 else TIP[f + s]; END[n] = e; y = e - at(b)
    if f == 'thumb':  # the thumb closes across the palm, not into it
        across = nrm(at('pinky1') - at('index1')); FRAME[n] = frame(y, palm * .80 + across * .60)
    else: FRAME[n] = frame(y, palm)
print('palm z', FRAME['handR'][:, 2].round(2), 'index x', FRAME['index1R'][:, 0].round(2))

# ---------------------------------------------------------------- weights on the bare body: heat from the bones, then tidied
def heat():
    f = os.path.join(CACHE, 'heat.npy')
    if os.path.exists(f) and not os.environ.get('REHEAT'): return np.load(f)
    bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new('b'); me.from_pydata(P1.tolist(), [], Q1.tolist()); o = bpy.data.objects.new('b', me); bpy.context.collection.objects.link(o)
    ar = bpy.data.armatures.new('a'); ao = bpy.data.objects.new('a', ar); bpy.context.collection.objects.link(ao); bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode='EDIT')
    for n in NAMES: e = ar.edit_bones.new(n); e.head = Vector(J[n][1]); e.tail = Vector(END[n] if n != 'armF' + n[-1] else (EL + WR) / 2 * v3(1 if n[-1] == 'R' else -1, 1, 1)); 
    leg = {}
    for k in (-1, 1): e = ar.edit_bones.new(f'leg{k}'); e.head = (k * .10, .0, .90); e.tail = (k * .13, 0, .1)
    bpy.ops.object.mode_set(mode='OBJECT'); o.select_set(True); ao.select_set(True); bpy.context.view_layer.objects.active = ao; print('heat', bpy.ops.object.parent_set(type='ARMATURE_AUTO'))
    W = np.zeros((len(P1), len(NAMES))); g = {x.index: ID.get(x.name, 0) for x in o.vertex_groups}
    for v in me.vertices:
        for q in v.groups: W[v.index, g[q.group]] += q.weight
    np.save(f, W); return W
W1 = heat(); print('unweighted', int((W1.sum(1) < .01).sum()))
edges = lambda Q: np.unique(np.sort(np.concatenate([Q[:, [i, (i + 1) % 4]] for i in range(4)]), 1), axis=0)
def smooth(x, E, n, it, k=.5, mask=None):
    d = np.bincount(E.ravel(), minlength=n).astype(float); d[d == 0] = 1; sh = (-1,) + (1,) * (x.ndim - 1)
    for _ in range(it):
        a = np.zeros_like(x); np.add.at(a, E[:, 0], x[E[:, 1]]); np.add.at(a, E[:, 1], x[E[:, 0]]); y = x + (a / d.reshape(sh) - x) * k; x = y if mask is None else x + (y - x) * mask.reshape(sh)
    return x
E1 = edges(Q1)
def along(p, a, b): d = b - a; return (p - a) @ d / (d @ d)
def tidy():
    W = W1.copy(); 
    for s, k in (('L', -1), ('R', 1)):
        i = lambda n: ID[n + s]; at = lambda n: J[n + s][1]; m = P1[:, 0] * k > .05
        # elbow and forearm: how far down the arm, and nothing else
        fore = W[:, [i('armF'), i('armT')]].sum(1); t = along(P1, at('armF'), at('hand')); tw = ss(.22, .80, t); W[:, i('armT')] = fore * tw; W[:, i('armF')] = fore * (1 - tw)
        # fingers: down the chain by distance, with a joint-wide blend, so knuckles keep their size
        hb = [n for n in NAMES if n.endswith(s) and n[:-2] in ('thumb', 'index', 'middle', 'ring', 'pinky')]; hidx = [ID[n] for n in hb]; tot = W[:, hidx].sum(1)
        for f, r in (('thumb', .011), ('index', .0085), ('middle', .0088), ('ring', .008), ('pinky', .007)):
            ids = [i(f + c) for c in '123']; own = W[:, ids].sum(1); w = np.zeros((len(P1), 3)); 
            c2 = (P1 - at(f + '2')) @ nrm(nrm(at(f + '3') - at(f + '2')) + nrm(at(f + '2') - at(f + '1'))); c3 = (P1 - at(f + '3')) @ nrm(nrm(TIP[f + s] - at(f + '3')) + nrm(at(f + '3') - at(f + '2')))
            b2 = ss(-r * .85, r * .85, c2); b3 = ss(-r * .75, r * .75, c3); w[:, 2] = b3 * b2; w[:, 1] = b2 * (1 - b3); w[:, 0] = 1 - b2; W[:, ids] = own[:, None] * w
    return W / np.maximum(W.sum(1, keepdims=True), 1e-9)
W1 = tidy(); W1 = smooth(W1, E1, len(P1), 2, .5)

# ---------------------------------------------------------------- pieces of the figure are collected here
OUTV = []; OUTF = {'torso': [], 'arm': [], 'other': []}; NV = 0; EXTRA = []
SKIN, KNIT, RIB, HAIR, TROUSER, NAIL, FACE = range(7)
def vnormals(P, Q):
    a = np.cross(P[Q[:, 2]] - P[Q[:, 0]], P[Q[:, 3]] - P[Q[:, 1]]) if Q.shape[1] == 4 else np.cross(P[Q[:, 1]] - P[Q[:, 0]], P[Q[:, 2]] - P[Q[:, 0]]); n = np.zeros_like(P)
    for i in range(Q.shape[1]): np.add.at(n, Q[:, i], a)
    return nrm(n)
def add(P, Q, mat, uv, W, N=None, where='torso', aolo=0.):
    """uv is per corner (faces, 4, 2). corners that differ are split."""
    global NV
    N = vnormals(P, Q) if N is None else N; mat = np.broadcast_to(np.asarray(mat), (len(Q),)); c = Q.ravel(); key = np.concatenate([c[:, None], np.round(uv.reshape(-1, 2) * 20000).astype(int), np.repeat(mat, Q.shape[1])[:, None]], 1)
    u, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); vi = c[first]; inv = inv.ravel(); OUTV.append(dict(P=P[vi], N=N[vi], M=np.repeat(mat, Q.shape[1])[first], uv=uv.reshape(-1, 2)[first], W=W[vi], ao=np.full(len(vi), aolo)))
    q = inv.reshape(Q.shape) + NV; NV += len(vi); T = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]) if q.shape[1] == 4 else q; two = (lambda x: np.concatenate([x[:, [0, 1, 2]], x[:, [0, 2, 3]]])) if q.shape[1] == 4 else (lambda x: x); T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
    OUTF.setdefault(where, []).append(T) if isinstance(where, str) else [OUTF.setdefault(w, []).append(two(q[m])) for w, m in where.items()]
def sub(P, Q, keep, *per):  # only these faces, vertices renumbered
    q = Q[keep]; u, inv = np.unique(q, return_inverse=True); return P[u], inv.reshape(q.shape), u
BT = BVHTree.FromPolygons(P1.tolist(), Q1.tolist())
def carry(p, W=W1):  # weights of the nearest skin
    out = np.zeros((len(p), W.shape[1]))
    for i, x in enumerate(p):
        c, n, f, d = BT.find_nearest(Vector(x)); q = Q1[f]; w = 1 / np.maximum(np.linalg.norm(P1[q] - np.array(c), axis=1), 1e-5); out[i] = (W[q] * (w / w.sum())[:, None]).sum(0)
    return out
def noise(p, f, seed=0):  # soft value noise in 3d
    q = p * f + seed * 17.3; i = np.floor(q).astype(int); t = q - i; t = t * t * (3 - 2 * t); o = 0
    for c in range(8):
        d = np.array([c & 1, c >> 1 & 1, c >> 2 & 1]); g = i + d; h = np.sin(g @ np.array([127.1, 311.7, 74.7]) + seed) * 43758.5453; h = h - np.floor(h); o = o + h * np.prod(np.where(d, t, 1 - t), 1)
    return o * 2 - 1

# ================================================================ where the garment meets the skin
CN = nrm(v3(0, -.42, .91)); CC = v3(0, -.020, 1.436)                       # the neckline: a tilted plane
high = lambda p: (p - CC) @ CN
ARM = {}
for s, k in (('L', -1), ('R', 1)):
    loop = v3(.3758 * k, -.0635, .8816); d = nrm(loop - J['armF' + s][1]); ARM[s] = dict(k=k, loop=loop, d=d, sh=J['armU' + s][1], el=J['armF' + s][1])
TORSO, UPPER, LOWER = {1, 19, 18}, {20, 21}, {11, 12}; HANDS = {'R': [9] + list(range(64, 84)), 'L': [10] + list(range(84, 104))}; NAILS = [67, 71, 75, 79, 83, 87, 91, 95, 99, 103]
isin = lambda f, s: np.isin(f, list(s)); cen = lambda P, Q: P[Q].mean(1)
FLAT = np.array([.02, .02])                                                # a quiet corner of the hand map, for skin that has no map
def flatuv(P, Q): c = P[Q]; return FLAT + np.stack([c[..., 0] - c[..., 0].mean(), c[..., 2] - c[..., 2].mean()], -1) * .02

# ================================================================ hands: the sculpt itself, at its second level
for s, h in HANDS.items():
    a = ARM[s]; c = cen(P1, Q1); up = (a['loop'] - c) @ a['d'] * 1.; hand = isin(FS1, h); stub = isin(FS1, LOWER) & (np.sign(c[:, 0]) == a['k']) & (up < .022); keep = hand | stub
    P, Q, u = sub(P1, Q1, keep); uv = UV1[keep] % 1.; uv0 = UV1[keep] - np.array([2, 2 if s == 'R' else 0]); uv = np.where(hand[keep][:, None, None], uv0, flatuv(P, Q)); N = N1[u]
    mat = np.where(isin(FS1[keep], NAILS), NAIL, SKIN); add(P, Q, mat, uv, W1[u], N, 'arm' + s)

# ================================================================ the jumper
c = cen(P1, Q1); k = np.sign(c[:, 0]); loops = np.where(k[:, None] > 0, ARM['R']['loop'], ARM['L']['loop']); ds = np.where(k[:, None] > 0, ARM['R']['d'], ARM['L']['d']); up = ((loops - c) * ds).sum(1)
TOPCUFF, BANDTOP, BANDLOW = .050, .915, .860
keep = (isin(FS1, TORSO) & (c[:, 2] > BANDTOP)) | isin(FS1, UPPER) | (isin(FS1, LOWER) & (up > TOPCUFF)) | (isin(FS1, {17}) & (high(c) < -.004)); keep &= high(c) < -.004
keepG = keep.copy(); L1of = np.repeat(np.arange(len(S['lt0'])), S['lt0']); P, Q, u = sub(P1, Q1, keep); F = FS1[keep]; W = W1[u]; E = edges(Q); n = len(P); body = P.copy()
armv = np.zeros(n); armv[np.unique(Q[isin(F, UPPER | LOWER)])] = 1; armv = smooth(armv, E, n, 5)
cnt = np.zeros(n); np.add.at(cnt, Q.ravel(), 1); ec = {}
for i in range(4):
    for x, y in np.sort(Q[:, [i, (i + 1) % 4]], 1): ec[(x, y)] = ec.get((x, y), 0) + 1
border = np.zeros(n, bool); border[[v for e, q in ec.items() if q == 1 for v in e]] = True
side_ = np.where(P[:, 0] > 0, 1, -1); LO = np.where(P[:, :1] > 0, ARM['R']['loop'], ARM['L']['loop']); DD = np.where(P[:, :1] > 0, ARM['R']['d'], ARM['L']['d']); EE = np.where(P[:, :1] > 0, ARM['R']['el'], ARM['L']['el']); SH = np.where(P[:, :1] > 0, ARM['R']['sh'], ARM['L']['sh'])
upv = lambda p: ((LO - p) * DD).sum(1); isf = np.zeros(n, bool); isf[np.unique(Q[isin(F, LOWER)])] = True
ease = .012 + .003 * armv
def pushout(p, e):
    o = p.copy()
    for i, x in enumerate(p):
        q, m, f, d = BT.find_nearest(Vector(x)); g = (x - np.array(q)) @ np.array(m)
        if g < e[i]: o[i] = x + np.array(m) * (e[i] - g)
    return o
p = body + N1[u] * ease[:, None]
for _ in range(4 if QUICK else 7): p = pushout(smooth(p, E, n, 7, .5, 1. - border * .9), ease)
p = smooth(p, E, n, 4, .5, 1. - border * 1.)
# it hangs from the chest and the shoulder blades instead of following the waist
th = np.arctan2(p[:, 0], -(p[:, 1] - .0)); r = np.hypot(p[:, 0], p[:, 1]); tors = 1 - np.clip(armv * 1.6, 0, 1); B = 72; zb = np.arange(1.30, BANDTOP - .02, -.01); G = np.zeros((len(zb), B)); tb = ((th / (2 * np.pi) + .5) * B).astype(int) % B
for i, z in enumerate(zb):
    m = (np.abs(p[:, 2] - z) < .012) & (tors > .9)
    if m.any(): np.maximum.at(G[i], tb[m], r[m])
    g = G[i]; ok = g > 0; g[~ok] = np.interp(np.flatnonzero(~ok), np.flatnonzero(ok), g[ok], period=B) if ok.any() else (G[i - 1] if i else .16)
    if i: G[i] = np.maximum(g, G[i - 1] - .0022)
for _ in range(3): G = (np.roll(G, 1, 1) + 2 * G + np.roll(G, -1, 1)) / 4
fi = np.interp(-p[:, 2], -zb, np.arange(len(zb))); i0 = np.clip(fi.astype(int), 0, len(zb) - 2); t = fi - i0; tf = (th / (2 * np.pi) + .5) * B - .5; j0 = np.floor(tf).astype(int); tt = tf - j0
hang = sum(a * b * G[i0 + i, (j0 + j) % B] for i, a in ((0, 1 - t), (1, t)) for j, b in ((0, 1 - tt), (1, tt))); w = tors * ss(1.30, 1.18, p[:, 2]) * .80; rr = r + np.maximum(hang - r, 0) * w; p[:, :2] *= (rr / np.maximum(r, 1e-6))[:, None]
def snap(p):  # the cloth's edges go under the bands
    p = p.copy()
    for i in bi:
        x = p[i]
        if high(x[None])[0] > -.05 and abs(x[0]) < .16 and x[2] > 1.36:
            q = x - CC; f = math.atan2(q @ Y, q @ X); R = nbase(np.array([f]), 0)[0] + .0100; p[i] = CC + CN * -.0065 + (X * math.cos(f) + Y * math.sin(f)) * R
        elif x[2] < BANDTOP + .05 and abs(x[0]) < .24:
            f = math.atan2(x[0], -x[1]); R = np.interp(f % (2 * np.pi), np.r_[fH, 2 * np.pi], np.r_[hb, hb[0]]) - .001; p[i] = v3(math.sin(f) * R, -math.cos(f) * R, BANDTOP - .002)
        else:
            s = 'R' if x[0] > 0 else 'L'; base, X_, Y_, ax = CUFF[s]; q = x - ARM[s]['loop']; f = math.atan2(q @ Y_, q @ X_) % (2 * np.pi); T_ = base(None, .05); R = np.interp(f, np.linspace(0, 2 * np.pi, 41), np.r_[T_, T_[:1]]) + .0056; p[i] = ARM[s]['loop'] + ax * .0515 + (X_ * math.cos(f) + Y_ * math.sin(f)) * R
    return p
def drape(p, frames):
    f = os.path.join(CACHE, 'drape.npy')
    if os.path.exists(f) and not os.environ.get('RECLOTH'): return np.load(f)
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    def ob(n, P, Q): me = bpy.data.meshes.new(n); me.from_pydata(P.tolist(), [], Q.tolist()); o = bpy.data.objects.new(n, me); sc.collection.objects.link(o); return o
    bd = ob('body', P1, Q1); bd.modifiers.new('c', 'COLLISION'); bd.collision.thickness_outer = .0035; bd.collision.cloth_friction = 12; g = ob('jumper', p, Q); vg = g.vertex_groups.new(name='pin'); pin = np.maximum(smooth(border.astype(float), E, n, 1, .5), .75 * ss(.085, .010, -high(p)) * (p[:, 2] > 1.33)); 
    for i in np.flatnonzero(pin > .02): vg.add([int(i)], float(1. if border[i] else pin[i] * .6), 'REPLACE')
    grow = g.vertex_groups.new(name='grow'); gr = np.clip(.30 + .60 * armv + .60 * ss(1.14, .98, p[:, 2]) * (1 - armv), 0, 1) * ss(.05, .20, -high(p))
    for i in range(n): grow.add([i], float(gr[i]), 'REPLACE')
    c = g.modifiers.new('cl', 'CLOTH'); k = c.settings; k.quality = 9; k.mass = .25; k.air_damping = 2.; k.tension_stiffness = k.compression_stiffness = 22; k.shear_stiffness = 6; k.bending_model = 'ANGULAR'; k.bending_stiffness = .9; k.tension_damping = k.compression_damping = 12; k.shear_damping = 8; k.bending_damping = 1.2
    k.vertex_group_mass = 'pin'; k.pin_stiffness = 1.; k.vertex_group_shrink = 'grow'; k.shrink_min = 0.; k.shrink_max = -.115; q = c.collision_settings; q.collision_quality = 4; q.distance_min = .0035; q.use_self_collision = True; q.self_distance_min = .004
    sc.frame_start, sc.frame_end = 1, frames; c.point_cache.frame_end = frames
    for fr in range(1, frames + 1): sc.frame_set(fr)
    ev = g.evaluated_get(bpy.context.evaluated_depsgraph_get()).data; o = np.empty(n * 3, 'f'); ev.vertices.foreach_get('co', o); o = o.reshape(-1, 3).astype(float); print('drape moved', np.linalg.norm(o - p, axis=1).mean().round(4), np.linalg.norm(o - p, axis=1).max().round(3)); np.save(f, o); return o
# soft folds
# rib bands: cuffs, neckline, hem
def tube(prof, base, ctr, X, Y, ax, nseg, ulen, W=None, where='torso', flip=False):
    """prof: (outwards, along) pairs; base(phi, along) = radius of what is inside"""
    f = np.linspace(0, 2 * np.pi, nseg, endpoint=False); rows = []; 
    for o, al in prof: R = base(f, al) + o; rows.append(ctr + ax * al + (X * np.cos(f)[:, None] + Y * np.sin(f)[:, None]) * R[:, None])
    P = np.concatenate(rows); m = len(prof); i = np.arange(nseg); j = (i + 1) % nseg; Q = np.concatenate([np.stack([r * nseg + i, r * nseg + j, (r + 1) * nseg + j, (r + 1) * nseg + i], 1) for r in range(m - 1)]); Q = Q[:, ::-1] if flip else Q
    le = np.r_[0, np.cumsum([math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(prof, prof[1:])])]; uf = i / nseg * ulen; uv = []
    for r in range(m - 1): q = np.stack([np.stack([uf, np.full(nseg, le[r])], 1), np.stack([uf + ulen / nseg, np.full(nseg, le[r])], 1), np.stack([uf + ulen / nseg, np.full(nseg, le[r + 1])], 1), np.stack([uf, np.full(nseg, le[r + 1])], 1)], 1); uv.append(q[:, ::-1] if flip else q)
    add(P, Q, RIB, np.concatenate(uv), carry(P) if W is None else W(P), None, where); return P
def caster(ctr, X, Y, ax, smoothf=3, far=.16):
    def base(f, al):
        o = ctr + ax * al; R = np.array([(lambda h: h[3] if h[3] else np.nan)(BT.ray_cast(Vector(o), Vector(X * math.cos(x) + Y * math.sin(x)), far)) for x in f]); bad = np.isnan(R)
        if bad.any(): R[bad] = np.interp(np.flatnonzero(bad), np.flatnonzero(~bad), R[~bad], period=len(f))
        for _ in range(smoothf): R = (np.roll(R, 1) + 2 * R + np.roll(R, -1)) / 4
        return R
    return base
CUFF = {}
for s in 'LR':
    a = ARM[s]; ax = -a['d']; X = nrm(np.cross(ax, v3(0, 1, 0))); Y = np.cross(ax, X); b0 = caster(a['loop'], X, Y, ax); f = np.linspace(0, 2 * np.pi, 40, endpoint=False); tight = np.stack([b0(f, x) for x in np.linspace(0, .06, 7)]); tight = np.minimum(tight, tight[:3].max(0) + .0035)
    base = lambda f, al, T=tight: np.array([np.interp(np.clip(al, 0, .06), np.linspace(0, .06, 7), T[:, i]) for i in range(40)]); CUFF[s] = (base, X, Y, ax)
    tube([(.0010, .026), (.0010, .008), (.0016, .0045), (.0032, .0028), (.0050, .0036), (.0060, .0070), (.0064, .0160), (.0065, .0280), (.0065, .0400), (.0062, .0520), (.0040, .0600)], base, a['loop'], X, Y, ax, 40, .19, where='arm' + s, W=lambda P: carry(P))
X, Y = v3(1, 0, 0), np.cross(CN, v3(1, 0, 0)); neck = caster(CC, X, Y, CN)
f64 = np.linspace(0, 2 * np.pi, 64, endpoint=False); nb = neck(f64, 0.); nbase = lambda f, al: nb if len(f) == 64 else np.interp(f, f64, nb, period=2 * np.pi)
tube([(.0018, -.014), (.0022, .002), (.0032, .0090), (.0050, .0112), (.0074, .0112), (.0094, .0090), (.0106, .0040), (.0114, -.0030), (.0122, -.0095), (.0110, -.0150)], nbase, CC, X, Y, CN, 64, .42)
bi = np.flatnonzero(border)
hemb = bi[(p[bi, 2] < BANDTOP + .05) & (np.abs(p[bi, 0]) < .24)]; ht = np.arctan2(p[hemb, 0], -p[hemb, 1]); hr = np.hypot(p[hemb, 0], p[hemb, 1]); o = np.argsort(ht); ht, hr = ht[o], hr[o]
hemr = lambda f: np.interp(f, ht, hr, period=2 * np.pi); fH = np.linspace(0, 2 * np.pi, 80, endpoint=False); hb = hemr(np.arctan2(np.sin(fH), np.cos(fH)))
for _ in range(6): hb = (np.roll(hb, 1) + 2 * hb + np.roll(hb, -1)) / 4
hb = np.maximum(hb - .003, 0)
hipr = caster(v3(0, 0, BANDTOP), v3(0, -1, 0), v3(1, 0, 0), v3(0, 0, 1), 5, .4); hem_ = lambda f, al: np.maximum(hb, hipr(f, min(al, 0) if al > -.056 else -.056) + .0085)
tube([(-.006, -.0400), (-.004, -.0555), (.0000, -.0560), (.0026, -.0535), (.0034, -.0420), (.0034, -.0200), (.0026, -.0040), (-.0010, .0060)], hem_, v3(0, 0, BANDTOP), v3(0, -1, 0), v3(1, 0, 0), v3(0, 0, 1), 80, 1.02)
p = snap(p); p = drape(p, 24 if QUICK else 46); p = smooth(p, E, n, 2, .45, 1. - border * 1.)
a_ = upv(p); axis = LO - DD * a_[:, None]; rad = p - axis; ph = np.arctan2((rad * v3(1, 0, 0)).sum(1) * side_, -rad[:, 1]); fore = isf & (a_ > 0); nm = vnormals(p, Q)
seed = np.where(side_ > 0, 3., 11.); fo = np.zeros(n)
wob = noise(p, 14, 3); bun = ss(.17, .055, a_) * fore; fo += bun * (.0055 * np.sin(a_ / .0235 * 6.283 + 1.25 * np.sin(ph + seed) + wob * 1.6) + .0065)
te = ((p - EE) * nrm(EE - SH)).sum(1); inner = np.clip(-nm[:, 1] * .5 + .5 - .2 * side_ * nm[:, 0], 0, 1); near = np.exp(-(te / .055) ** 2) * armv; fo += near * inner * .0050 * np.sin(te / .030 * 6.283 + wob * 2.2 + seed)
upr = armv * ss(-.24, -.10, te) * ss(.02, -.05, te); fo += upr * .0035 * np.sin((te * 26 + ph * 1.3 + wob * 1.5))
z = p[:, 2]; fo += tors * (.0065 * noise(p * v3(1, 1, .30), 15, 5) * ss(1.24, 1.05, z) + .0050 * np.sin(z / .052 * 6.283 + 2.2 * np.sin(th * 1.7 + .8) + wob * 1.5) * ss(1.03, .95, z) + .010 * np.exp(-((z - .945) / .020) ** 2))
pit = np.minimum(np.linalg.norm(p - v3(.165, -.05, 1.235), axis=1), np.linalg.norm(p - v3(-.165, -.05, 1.235), axis=1)); fo += .0048 * np.exp(-(pit / .075) ** 2) * np.sin((np.abs(p[:, 0]) * 1.0 + p[:, 2] * .8) / .034 * 6.283 + wob)
p = p + nm * (.22 * fo * (1 - border))[:, None]; p = smooth(p, E, n, 1, .35, 1. - border * 1.)
# the sleeve comes out of the cuff in one line and fills out along the forearm, with no step where the rib ends
a_ = upv(p); axis = LO - DD * a_[:, None]; rad = p - axis; rl = np.linalg.norm(rad, axis=1)
for s in 'LR':
    base, X_, Y_, ax = CUFF[s]; m = fore & (side_ == ARM[s]['k']) & (a_ < .19) & ~border; T_ = base(None, .05); f_ = np.arctan2(rad[m] @ Y_, rad[m] @ X_) % (2 * np.pi); R = np.interp(f_, np.linspace(0, 2 * np.pi, 41), np.r_[T_, T_[:1]]); al = a_[m]
    to = R + .0050 + .0036 * ss(.056, .078, al) + .0011 * np.sin(f_ * 11 + 40 * al) * ss(.060, .080, al) * ss(.135, .090, al); r_ = to + (rl[m] - to) * ss(.062, .185, al); p[m] = axis[m] + rad[m] * (r_ / rl[m])[:, None]
# weights: from the skin, evened out, because cloth does not crease where a joint does
W = smooth(W, E, n, 10, .5, .35 + .65 * np.clip(1 - ss(.10, .06, a_) * fore, 0, 1)); W = smooth(W, E, n, 26, .5, ss(.17, .06, np.linalg.norm(p - SH - v3(0, 0, -.04), axis=1)))
# where the stitches run
def garment_uv():
    C = p[Q]; fa = isin(F, UPPER | LOWER); uv = np.zeros(Q.shape + (2,)); t = np.arctan2(C[..., 0], -C[..., 1]); t = t[:, :1] + (t - t[:, :1] + np.pi) % (2 * np.pi) - np.pi; uv[..., 0] = t * .165; uv[..., 1] = C[..., 2] - HIP
    for s in 'LR':
        m = fa & (np.sign(cen(p, Q)[:, 0]) == ARM[s]['k']); sh, el, d2 = ARM[s]['sh'], ARM[s]['el'], ARM[s]['d']; d1 = nrm(el - sh); L1 = np.linalg.norm(el - sh); c = C[m]; t1 = (c - sh) @ d1; t2 = (c - el) @ d2; al = np.minimum(t1, L1) + np.maximum(t2, 0); w = ss(-.04, .04, t2)[..., None]
        ax = sh + np.clip(t1, -.1, L1)[..., None] * d1 + np.maximum(t2, 0)[..., None] * d2; dd = nrm(d1 * (1 - w) + d2 * w); X = nrm(np.cross(dd, v3(0, 1, 0))); Y = np.cross(dd, X); q = c - ax; f = np.arctan2((q * Y).sum(-1), (q * X).sum(-1)); f = f[:, :1] + (f - f[:, :1] + np.pi) % (2 * np.pi) - np.pi; uv[m] = np.stack([f * .052, al], -1)
    return uv
c = cen(p, Q); fa = isin(F, UPPER | LOWER); shs = np.where(c[:, :1] > 0, ARM['R']['sh'], ARM['L']['sh']); els = np.where(c[:, :1] > 0, ARM['R']['el'], ARM['L']['el']); down = ((c - shs) * nrm(els - shs)).sum(1)
where = {'torso': (~fa | (isin(F, UPPER) & (down < .15)))}
for s in 'LR': where['arm' + s] = (np.sign(c[:, 0]) == ARM[s]['k']) & (fa | (np.linalg.norm(c - ARM[s]['sh'], axis=1) < .085))
gid = np.flatnonzero(keepG) // 1
def coarse(p, Q, uv, where):
    src = L1of[gid]; N_ = vnormals(p, Q); bk = (N_[Q].mean(1)[:, 1] > .38) & ~fa & (c[:, 2] > BANDTOP + .03) & (np.linalg.norm(c - shs, axis=1) > .10); tri, tuv, tw = [], [], {k: [] for k in where}; groups = {}
    for i, g in enumerate(src): groups.setdefault(g, []).append(i)
    fn = nrm(np.cross(p[Q[:, 2]] - p[Q[:, 0]], p[Q[:, 3]] - p[Q[:, 1]])); calm = lambda f: min(float(N_[v_] @ nrm(fn[f].sum(0))) for v_ in np.unique(Q[f])) > math.cos(math.radians(11)); big = {g for g, f in groups.items() if len(f) == 4 and (all(bk[f]) or (calm(f) and a_[Q[f]].min() > .075 and high(p[Q[f]].reshape(-1, 3)).max() < -.05))}; fine = set(np.unique(Q[[i for i, g in enumerate(src) if g not in big]]).tolist())
    def out(vs, us, i): tri.append(vs); tuv.append(us); [tw[k].append(where[k][i]) for k in where]
    for g, f in groups.items():
        if g not in big:
            for i in f: q, w_ = Q[i], uv[i]; out(q[[0, 1, 2]], w_[[0, 1, 2]], i); out(q[[0, 2, 3]], w_[[0, 2, 3]], i)
            continue
        ctr = set(Q[f[0]]) & set(Q[f[1]]) & set(Q[f[2]]) & set(Q[f[3]]); ctr = ctr.pop(); mids = {}; ring = {}; U = {}
        for i in f:
            q = list(Q[i]); o = q.index(ctr); a, b_, d = q[(o + 1) % 4], q[(o + 2) % 4], q[(o + 3) % 4]; ring[a] = b_; ring[b_] = d; mids[a] = mids[d] = 1
            for v_, w_ in zip(q, uv[i]): U.setdefault(v_, w_)
        s_ = next(iter(ring)); poly = [s_]
        while ring[poly[-1]] != s_ and len(poly) < 9: poly.append(ring[poly[-1]])
        poly = [v_ for v_ in poly if v_ not in mids or v_ in fine]; u0 = U[poly[0]]
        st = next((k_ for k_, v_ in enumerate(poly) if v_ in mids), 0); poly = poly[st:] + poly[:st]
        for k_ in range(1, len(poly) - 1): out(np.array([poly[0], poly[k_], poly[k_ + 1]]), np.array([U[poly[0]], U[poly[k_]], U[poly[k_ + 1]]]), f[0])
    return np.array(tri), np.array(tuv), {k: np.array(v_) for k, v_ in tw.items()}
tQ, tU, tW = coarse(p, Q, garment_uv(), where); add(p, tQ, KNIT, tU, W, vnormals(p, Q), tW); JUMPER = (p.copy(), Q.copy())

# ================================================================ trousers
c = cen(P0, Q0); keep = isin(FS0, {18, 23, 24}) & (c[:, 2] > .575) & (c[:, 2] < .945); P, Q, u = sub(P0, Q0, keep); E = edges(Q); q = smooth(P + N0[u] * .010, E, len(P), 8, .5); q = q + vnormals(q, Q) * (.006 - .013 * ss(.80, .865, q[:, 2]))[:, None]; q += vnormals(q, Q) * (.004 * noise(q * v3(1, 1, .35), 22, 9))[:, None]
C = q[Q]; t = np.arctan2(C[..., 0], -C[..., 1]); t = t[:, :1] + (t - t[:, :1] + np.pi) % (2 * np.pi) - np.pi; add(q, Q, TROUSER, np.stack([t * .16, C[..., 2] - HIP], -1), np.eye(len(NAMES))[np.zeros(len(q), int)])

# ================================================================ the head
HC = v3(0, -.045, 1.590)
def hairline(p):  # above 0 is hair
    d = p - HC; f = np.arctan2(np.abs(d[..., 0]), -d[..., 1])   # 0 = front, pi = back
    line = np.interp(f, [0, .35, .62, .85, 1.05, 1.30, 1.50, 1.75, 2.0, 2.3, 2.7, 3.2], [1.640, 1.642, 1.648, 1.636, 1.608, 1.568, 1.578, 1.592, 1.560, 1.515, 1.490, 1.484]); return p[..., 2] - line
c = cen(P0, Q0); keep = isin(FS0, {17, 22, 5, 4, 3, 2}) & (high(c) > -.030); keep &= ~((hairline(c) > .020) & isin(FS0, {17}) & (c[:, 2] > 1.50)); P, Q, u = sub(P0, Q0, keep); E = edges(Q); HP = P
wh = carry(P); nk = P[:, 2]; hd = ss(1.455, 1.535, P[:, 2] - .35 * (P[:, 1] + .03)); 
c = cen(P, Q); x2 = np.clip(1 - (c[:, 0] / .029) ** 2, 0, 1); lip = (c[:, 1] < -.13) & (np.abs(c[:, 0]) < .029) & (c[:, 2] < 1.5018 + .0074 * x2) & (c[:, 2] > 1.5012 - .0090 * x2)
fu = flatuv(P, Q); fu[lip] = [.03, 0]; add(P, Q, np.where(lip, FACE, SKIN), fu, wh, N0[u])
# the lips meet: what is just behind them closes the line between them
c = cen(P0, Q0); keep = isin(FS0, {7, 8}) & (c[:, 1] < -.115) & (np.abs(c[:, 0]) < .036) & (np.abs(c[:, 2] - 1.5015) < .012); p_, q_, u_ = sub(P0, Q0, keep); add(p_, q_, FACE, np.zeros(q_.shape + (2,)) + [.04, 0], np.eye(len(NAMES))[np.full(len(p_), ID['head'])], N0[u_])
P_, zs = [], np.linspace(1.4955, 1.5065, 3)
for x in np.linspace(-.030, .030, 9):
    for z in zs: P_.append(v3(x, -.1435 + 9.5 * x * x, z))
Q_ = np.array([[i * 3 + j, i * 3 + 3 + j, i * 3 + 4 + j, i * 3 + 1 + j] for i in range(8) for j in range(2)]); P_ = np.array(P_); add(P_, Q_, FACE, np.zeros(Q_.shape + (2,)) + [.04, 0], np.eye(len(NAMES))[np.full(len(P_), ID['head'])])
for s in 'LR':  # eyes: the front half only. uv.x tells the parts of the face apart: 0 brow, 1 iris, 2 white, 3 lip (hundredths)
    e, q = S['eye' + s], S['eyef' + s]; ctr = e.mean(0); f = cen(e, q); m = f[:, 1] < ctr[1] - .0055; P, Q, _ = sub(e, q, m); r = np.linalg.norm((P - ctr)[:, [0, 2]], axis=1); 
    fr = np.linalg.norm((cen(P, Q) - ctr)[:, [0, 2]], axis=1); uv = np.zeros(Q.shape + (2,)); uv[..., 0] = np.where(fr < .0062, .01, .02)[:, None]; add(P, Q, FACE, uv, np.eye(len(NAMES))[np.full(len(P), ID['head'])], nrm(P - ctr))
def onface(x, z, off=0.):
    h = BT.ray_cast(Vector((x, -.4, z)), Vector((0, 1, 0)), .6); return np.array(h[0]) + np.array(h[1]) * off
for k in (-1, 1):  # brows
    xs = np.linspace(.013, .057, 11); P = []
    for i, x in enumerate(xs):
        t = i / 10; zc = 1.5905 + .0034 * math.sin(min(t / .70, 1) * 1.45) - .0062 * max(t - .62, 0) / .38; hw = (.0042 - .0022 * t) * min(1, .35 + t * 3.4)
        for j, h in ((-1, .0004), (-.35, .0022), (.35, .0024), (1, .0004)): P.append(onface(x * k, zc + j * hw, h))
    P = np.array(P); Q = np.array([[i * 4 + j, i * 4 + 4 + j, i * 4 + 5 + j, i * 4 + 1 + j] for i in range(10) for j in range(3)]); Q = Q if k > 0 else Q[:, ::-1]; add(P, Q, FACE, np.zeros(Q.shape + (2,)), np.eye(len(NAMES))[np.full(len(P), ID['head'])])

# ================================================================ hair: a cropped mass, then a few hundred locks over it
def thick(p): u = ss(1.60, 1.67, p[..., 2]); front = ss(.02, -.10, p[..., 1]); return .0045 + .0040 * ss(1.52, 1.60, p[..., 2]) + u * (.0125 + .0065 * front)
c = cen(P0, Q0); ear = isin(FS0, {4, 5}); keep = isin(FS0, {17}) & (hairline(c) > -.002) & (c[:, 2] > 1.47); P, Q, u = sub(P0, Q0, keep); n0 = N0[u]; P = P.copy(); ec = {}
for i in range(4):
    for x, y in np.sort(Q[:, [i, (i + 1) % 4]], 1): ec[(x, y)] = ec.get((x, y), 0) + 1
for i in {v for e, q in ec.items() if q == 1 for v in e}:  # its edge slides along the skin to the hairline
    for _ in range(3): P[i, 2] -= hairline(P[i][None])[0] * .8; q, m_, f, d = BT.find_nearest(Vector(P[i])); P[i] = np.array(q); n0[i] = np.array(m_)
up_ = np.clip(hairline(P) / .022, 0, 1) ** .6
h = P + n0 * ((.0006 + thick(P) * up_) * (1 + .30 * noise(P * v3(1, 1, 1.4), 60, 2) + .20 * noise(P, 130, 4)))[:, None]; add(h, Q, HAIR, np.zeros(Q.shape + (2,)) + P[Q][..., [0, 2]] * .5, np.eye(len(NAMES))[np.full(len(P), ID['head'])])
area = np.linalg.norm(np.cross(P[Q[:, 2]] - P[Q[:, 0]], P[Q[:, 3]] - P[Q[:, 1]]), axis=1) * (.35 + ss(1.58, 1.65, cen(P, Q)[:, 2])); NL = 250; back = vnormals(P, Q)[Q].mean(1)[:, 1] > .55; area[back] *= .12; pick = rng.choice(len(Q), NL, p=area / area.sum()); LP, LQ, LU = [], [], []; hn = vnormals(P, Q)
for t, f in enumerate(pick):
    a, b = rng.random(2); q = P[Q[f]]; m = hn[Q[f]]; bl = np.array([(1 - a) * (1 - b), a * (1 - b), a * b, (1 - a) * b]); root = bl @ q; nn = nrm(bl @ m); top = ss(1.60, 1.665, root[2]); hl = float(np.clip(hairline(root[None])[0] / .025, 0, 1))
    if hl < .15: continue
    flow = v3(.35, -1.0, .12) * top + v3(0, -.15 if root[1] < 0 else .2, -1.) * (1 - top); flow = flow + rng.normal(0, .34, 3); flow = nrm(flow - nn * (flow @ nn)); L = (.014 + .020 * top) * (.75 + .5 * rng.random()); wd = (.0042 + .0022 * top) * (.8 + .5 * rng.random()); lift = float(thick(root[None])[0]) * hl; sd = np.cross(nn, flow); o = len(LP); R_ = 3
    for r in range(R_ + 1):
        u_ = r / R_; ctr = root + nn * (lift * (.55 + .75 * math.sin(u_ * 2.3)) + .0015) + flow * L * (u_ - .25) + sd * (rng.normal(0, .0008) + .004 * math.sin(t) * u_ * u_); w_ = wd * (1 - u_ ** 2.2) + .0003; LP += [ctr - sd * w_ - nn * .0016, ctr + nn * .0024 * (1 - u_ * .6), ctr + sd * w_ - nn * .0016]
    for r in range(R_):
        for j in (0, 1): LQ.append([o + r * 3 + j, o + r * 3 + j + 1, o + r * 3 + j + 4, o + r * 3 + j + 3])
P, Q = np.array(LP), np.array(LQ); add(P, Q, HAIR, np.zeros(Q.shape + (2,)) + P[Q][..., [0, 2]] * .5, np.eye(len(NAMES))[np.full(len(P), ID['head'])])

# ================================================================ light that cannot get in, then the file
V = {k: np.concatenate([o[k] for o in OUTV]) for k in OUTV[0]}; TRI = {k: np.concatenate(OUTF[k]) for k in ('torso', 'armL', 'armR')}
def shade():
    arm = np.zeros(NV, bool); arm[TRI['armL'].ravel()] = True; arm[TRI['armR'].ravel()] = True; bodyo = np.zeros(NV, bool); bodyo[TRI['torso'].ravel()] = True; own = arm & ~bodyo
    allq = np.unique(np.concatenate(list(TRI.values())), axis=0); o_ = own[allq].any(1); T1 = BVHTree.FromPolygons(V['P'].tolist(), allq[~o_].tolist()); T2 = BVHTree.FromPolygons(V['P'].tolist(), allq[o_ | arm[allq].all(1)].tolist()); K = 20 if QUICK else 48; i = np.arange(K) + .5; a = np.pi * (1 + 5 ** .5) * i; z = np.sqrt(1 - i / K * .98); D = np.stack([np.cos(a) * np.sqrt(1 - z * z), np.sin(a) * np.sqrt(1 - z * z), z], 1); o = np.zeros(len(V['P']))
    for i, (x, m) in enumerate(zip(V['P'], V['N'])):
        t = nrm(np.cross(m, v3(1, 0, 0) if abs(m[0]) < .8 else v3(0, 1, 0))); b = np.cross(m, t); M = D @ np.stack([t, b, m]); s = Vector(x + m * .0012); g = 0.; T = T2 if own[i] else T1
        for d in M:
            h = T.ray_cast(s, Vector(d), .14); g += 1. if h[3] is None else min(1., (h[3] / .14) ** .7)
        o[i] = g / K
    pit = np.minimum(*[np.linalg.norm(V['P'] - v3(k * .165, .0, 1.23), axis=1) for k in (-1, 1)]); cloth = np.isin(V['M'], [KNIT]); return np.where(cloth, 1 - .60 * (1 - o) * (1 - .80 * ss(.20, .08, pit)), o)
ao = shade(); print('ao', ao.min().round(2), ao.mean().round(2))
def write():
    os.makedirs(OUT, exist_ok=True); site = lambda a: np.stack([a[..., 0], a[..., 2], -a[..., 1]], -1); P = site(V['P'] - v3(0, 0, HIP)); N = site(V['N']); lo, hi = P.min(0), P.max(0); off = (lo + hi) / 2; sc = float((hi - lo).max() / 2 * 1.0001)
    W = V['W'].copy(); top = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, top, 1); w[w < .012] = 0; w /= w.sum(1, keepdims=True); wi = np.floor(w * 255).astype(int); wi[:, 0] += 255 - wi.sum(1)
    dt = np.dtype([('p', '<i2', 3), ('n', 'i1', 3), ('m', 'u1'), ('ao', 'u1'), ('pad', 'u1'), ('uv', '<i2', 2), ('j', 'u1', 4), ('w', 'u1', 4)]); a = np.zeros(len(P), dt); a['p'] = np.round((P - off) / sc * 32767); a['n'] = np.round(N * 127); a['m'] = V['M']; a['ao'] = np.round(ao * 255); a['uv'] = np.clip(np.round(V['uv'] * 16384), -32767, 32767); a['j'] = top; a['w'] = wi
    ix = np.concatenate([TRI[k] for k in ('torso', 'armL', 'armR')]).ravel(); T = '<u2' if len(P) < 65536 else '<u4'; open(os.path.join(OUT, 'person.bin'), 'wb').write(a.tobytes() + ix.astype(T).tobytes()); st = 0; draws = {}
    for k in ('torso', 'armL', 'armR'): draws[k] = [st, len(TRI[k]) * 3]; st += len(TRI[k]) * 3
    R = lambda n: site(FRAME[n].T).ravel()  # columns, each turned to the site's axes
    js = [{'name': n, 'parent': ID[J[n][0]] if J[n][0] else -1, 'pos': [round(float(x), 5) for x in site(J[n][1] - v3(0, 0, HIP))], 'rot': [round(float(x), 5) for x in R(n)], 'end': [round(float(x), 5) for x in site(END[n] - v3(0, 0, HIP))]} for n in NAMES]
    meta = {'about': 'Skinned person for the glass. Built by tools/person/build_person.py from CC0 meshes.', 'verts': len(P), 'indices': len(ix), 'indexType': 'u16' if T == '<u2' else 'u32', 'indexOffset': len(P) * dt.itemsize, 'stride': dt.itemsize,
            'attributes': {'position': {'type': 'i16', 'size': 3, 'offset': 0, 'normalized': True}, 'normal': {'type': 'i8', 'size': 3, 'offset': 6, 'normalized': True}, 'material': {'type': 'u8', 'size': 1, 'offset': 9}, 'ao': {'type': 'u8', 'size': 1, 'offset': 10, 'normalized': True}, 'uv': {'type': 'i16', 'size': 2, 'offset': 12, 'normalized': True}, 'joints': {'type': 'u8', 'size': 4, 'offset': 16}, 'weights': {'type': 'u8', 'size': 4, 'offset': 20, 'normalized': True}},
            'posScale': sc, 'posOffset': [round(float(x), 6) for x in off], 'uvScale': 32767 / 16384, 'draws': draws, 'materials': ['skin', 'knit', 'rib', 'hair', 'trousers', 'nail', 'face'], 'face': 'uv.x: 0 brow, .01 iris, .02 white, .03 lip, .04 between the lips', 'joints': js}
    open(os.path.join(OUT, 'person.json'), 'w').write(json.dumps(meta, separators=(',', ':'))); print('WROTE verts', len(P), 'tris', len(ix) // 3, {k: v[1] // 3 for k, v in draws.items()}, 'bin', os.path.getsize(os.path.join(OUT, 'person.bin')) // 1024, 'KB json', os.path.getsize(os.path.join(OUT, 'person.json')) // 1024, 'KB'); print({['skin', 'knit', 'rib', 'hair', 'trou', 'nail', 'face'][m]: int((V['M'] == m).sum()) for m in range(7)})
write()

# ================================================================ the hand map: the fine sculpt, plus the lines every palm has
def handmap(size=1024, out='hand.png'):
    P3, Q3, U3, F3, N3 = level(3); m = isin(F3, HANDS['R']); q3 = Q3[m]; u3 = U3[m] - 2.; l1 = np.repeat(np.flatnonzero(isin(FS1, HANDS['R'])), 16); assert len(l1) == len(q3)
    Px = S['co1'].astype(float); lo_n = vnormals(Px, Q1)
    def splat(vals, uv, k):  # many points per patch, averaged into the picture
        g = (np.arange(k) + .5) / k; acc = 0; wt = np.zeros(size * size)
        for a in g:
            for c in g:
                w = np.array([(1 - a) * (1 - c), a * (1 - c), a * c, (1 - a) * c]); t = np.einsum('i,nik->nk', w, uv); v_ = np.concatenate([np.einsum('i,nik->nk', w, x) if x.ndim == 3 else x for x in vals], 1); x, y = np.clip((t[:, 0] * size).astype(int), 0, size - 1), np.clip(((1 - t[:, 1]) * size).astype(int), 0, size - 1); i = y * size + x
                if isinstance(acc, int): acc = np.zeros((size * size, v_.shape[1]))
                np.add.at(acc, i, v_); wt += np.bincount(i, minlength=size * size)
        ok = wt > 0; acc[ok] /= wt[ok][:, None]; return acc, ok
    q1 = Q1[isin(FS1, HANDS['R'])]; u1 = UV1[isin(FS1, HANDS['R'])] - 2.; c = Px[q1]; du = (u1[:, 1] + u1[:, 2] - u1[:, 0] - u1[:, 3]) / 2; dv = (u1[:, 2] + u1[:, 3] - u1[:, 0] - u1[:, 1]) / 2; pa = (c[:, 1] + c[:, 2] - c[:, 0] - c[:, 3]) / 2; pb = (c[:, 2] + c[:, 3] - c[:, 0] - c[:, 1]) / 2; det = du[:, 0] * dv[:, 1] - du[:, 1] * dv[:, 0]
    dPu = (pa * dv[:, 1:] - pb * du[:, 1:]) / det[:, None]; dPv = (pb * du[:, :1] - pa * dv[:, :1]) / det[:, None]
    low, ok1 = splat([c, lo_n[q1], dPu, dPv], u1, 26); hi, ok3 = splat([P3[q3], N3[q3]], u3, 5); ok = ok1 & ok3; print('map filled', ok.mean().round(3), 'texel mm', (np.linalg.norm(dPu, axis=1).mean() / size * 1000).round(2))
    pt = hi[:, :3]; n1 = nrm(low[:, 3:6]); nh = nrm(hi[:, 3:6]); n = nrm(n1 + (nh - n1) * 1.55); T = low[:, 6:9]; B_ = low[:, 9:12]; H = FRAME['handR']; o = J['handR'][1]; L = (pt - o) @ H; h = np.zeros(len(pt)); facing = ss(.05, .45, n1 @ H[:, 2]); wob = noise(pt, 260, 21) * .0006 + noise(pt, 700, 22) * .0002
    def dist(path):  # to a smooth line through the palm, and how far along
        a = np.array(path, float); t = np.linspace(0, len(a) - 1, 60); i = np.clip(t.astype(int), 0, len(a) - 2); f = (t - i)[:, None]; g = lambda k: a[np.clip(i + k, 0, len(a) - 1)]; s = .5 * (2 * g(0) + (g(1) - g(-1)) * f + (2 * g(-1) - 5 * g(0) + 4 * g(1) - g(2)) * f ** 2 + (-g(-1) + 3 * g(0) - 3 * g(1) + g(2)) * f ** 3); d = np.full(len(pt), 9.); w = np.zeros(len(pt))
        for k in range(59): e = s[k + 1] - s[k]; q = L[:, :2] - s[k]; u = np.clip((q @ e) / (e @ e), 0, 1); x = np.linalg.norm(q - u[:, None] * e, axis=1); w = np.where(x < d, (k + u) / 59, w); d = np.minimum(d, x)
        return d + wob, w
    A = {k: (J[k + 'R'][1] - o) @ H for k in ('index1', 'middle1', 'ring1', 'pinky1', 'thumb2')}; print('palm', {k: v.round(3).tolist() for k, v in A.items()})
    ix, px = A['index1'][0], A['pinky1'][0]; at = lambda u, y: (ix + (px - ix) * u, y)
    for path, dp, wd in (([at(1.22, .068), at(.80, .074), at(.40, .083), at(.12, .099)], .40, .85), ([at(-.22, .074), at(.18, .070), at(.60, .056), at(1.05, .037)], .38, .85), ([at(-.22, .073), at(.14, .062), at(.36, .038), at(.36, .014), at(.26, .002)], .44, .95), ([at(.48, .020), at(.42, .048), at(.44, .078)], .18, .55),
                          ([at(1.24, .058), at(1.0, .061), at(.86, .060)], .22, .5), ([at(-.1, .004), at(.45, .000), at(1.1, .006)], .30, .8), ([at(-.1, -.004), at(.45, -.008), at(1.1, -.003)], .30, .7), ([at(.55, .010), at(.80, .034), at(.98, .030)], .12, .5), ([at(.20, .080), at(.44, .072), at(.62, .083)], .14, .5)):
        d, w = dist(path); fade = ss(0, .10, w) * ss(1, .84, w); h -= dp * 1e-3 * np.exp(-(d / (wd * 1e-3)) ** 2) * facing * (.35 + .65 * fade); h += dp * .28e-3 * np.exp(-((d - wd * 2.1e-3) / (wd * 1.5e-3)) ** 2) * facing * fade
    palmar, dorsal = np.zeros(len(pt)), None
    for f, rad in (('thumb', .012), ('index', .0095), ('middle', .010), ('ring', .0095), ('pinky', .008)):
        for i in (2, 3):
            nm = f'{f}{i}R'; c0 = J[nm][1]; ay = nrm(FRAME[nm][:, 1] + FRAME[f'{f}{i - 1}R'][:, 1]); z_ = nrm(FRAME[nm][:, 2]); x_ = np.cross(ay, z_); r = pt - c0; al = r @ ay + wob * .8; near = (np.linalg.norm(r, axis=1) < rad * 1.9) * 1.; pf = ss(-.15, .35, n1 @ z_) * near; bf = ss(-.25, -.65, n1 @ z_) * near; bow = (r @ x_) ** 2 * 9
            for off, dp, w_ in (((-.0014, .36, .6), (.0011, .26, .5), (.0036, .10, .4)) if i == 2 else ((.0, .34, .6), (-.0022, .12, .4))): h -= dp * 1e-3 * np.exp(-((al - off - bow) / (w_ * 1e-3)) ** 2) * pf
            for k in range(-3, 4): h -= .16e-3 * np.exp(-((al - k * .0017 + (1 if k > 0 else -1) * bow * .8 - wob) / .42e-3) ** 2) * bf * (1 - abs(k) * .2)
        if f != 'thumb':  # where the finger meets the palm
            nm = f + '1R'; y_ = FRAME[nm][:, 1]; r = pt - J[nm][1]; web = np.linalg.norm(J[f + '2R'][1] - J[nm][1]) * .50; al = r @ y_ + wob; side_x = r @ FRAME[nm][:, 0]; pf = ss(-.05, .4, n1 @ FRAME[nm][:, 2]) * (np.abs(side_x) < rad * 1.25)
            for off, dp in ((0, .32), (.0026, .15)): h -= dp * 1e-3 * np.exp(-((al - web - off) / .55e-3) ** 2) * pf
    skin_ = noise(pt, 1150, 31) * .55 + noise(pt, 2300, 32) * .45; h += skin_ * .020e-3; img = lambda x: x.reshape(size, size, -1)
    bad = ~ok
    def fill(a, it=10):  # bleed the edges outwards so no seam shows
        a = img(a).copy(); k = img(ok.astype(float))[..., 0]
        for _ in range(it):
            s_ = np.zeros_like(a); w = np.zeros_like(k)
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)): K = np.roll(k, (dy, dx), (0, 1)); s_ += np.roll(a, (dy, dx), (0, 1)) * K[..., None]; w += K
            new = (k == 0) & (w > 0); a[new] = s_[new] / w[new][:, None]; k[new] = 1
        return a, k > 0
    hh, _ = fill(h[:, None], 4); hh = hh[..., 0]; gu = (np.roll(hh, -1, 1) - np.roll(hh, 1, 1)) * size / 2; gv = -(np.roll(hh, -1, 0) - np.roll(hh, 1, 0)) * size / 2; gu[img(bad)[..., 0]] = 0; gv[img(bad)[..., 0]] = 0
    lu, lv = np.linalg.norm(T, axis=1), np.linalg.norm(B_, axis=1); t = nrm(T - n1 * (T * n1).sum(1, keepdims=True)); hd = np.sign((np.cross(n1, t) * B_).sum(1, keepdims=True)); b_ = np.cross(n1, t) * hd
    x = (n * t).sum(1) - gu.ravel() / np.maximum(lu, 1e-6); y = (n * b_).sum(1) - gv.ravel() / np.maximum(lv, 1e-6); z = np.maximum((n * n1).sum(1), .2); N = nrm(np.stack([x, y, z], 1)); s_ = lambda a, k: sum(np.roll(a, (i, j), (0, 1)) for i in range(-k, k + 1) for j in range(-k, k + 1)) / (2 * k + 1) ** 2
    d = ((pt - low[:, :3]) * n1).sum(1); d2, _ = fill(d[:, None], 14); d2 = d2[..., 0]; cav = np.clip((s_(d2, 9) - d2) / .00045, 0, 1) * .5 + np.clip(-hh / .00052, 0, 1) * .85; rgb = np.stack([N[:, 0] * .5 + .5, N[:, 1] * .5 + .5, 1 - np.clip(cav, 0, 1).ravel()], 1); rgb, k = fill(rgb, 10); rgb[~k] = (.5, .5, 1.); im = np.clip(np.round(rgb * 255), 0, 255).astype(np.uint8)
    fl = im[int((1 - FLAT[1] - .015) * size):, :int((FLAT[0] + .015) * size)]; print('quiet corner', fl.reshape(-1, 3).min(0), fl.reshape(-1, 3).max(0)); b = bpy.data.images.new('hand', size, size, alpha=False); b.colorspace_settings.name = 'Non-Color'; px_ = np.ones((size, size, 4), 'f'); px_[..., :3] = im[::-1] / 255.; b.pixels.foreach_set(px_.ravel()); b.file_format = 'WEBP'; b.filepath_raw = os.path.join(OUT, 'hand.webp'); b.save(quality=90); print('hand.webp', os.path.getsize(os.path.join(OUT, 'hand.webp')) // 1024, 'KB')
handmap()
