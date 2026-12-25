"""Reads person.bin/json back the way the site does (nothing from the build), poses it with plain numpy and takes pictures.
   Blender -b --python check.py -- <assets/person> <pictures folder> [pose ...]     Blender is only the camera here."""
import bpy, sys, os, json, math, numpy as np
from mathutils import Vector
A = sys.argv[sys.argv.index('--') + 1:]; DIR, PIC, WANT = A[0], A[1], A[2:]
m = json.load(open(DIR + '/person.json')); raw = open(DIR + '/person.bin', 'rb').read(); at, n, st = m['attributes'], m['verts'], m['stride']; T = {'i16': '<i2', 'i8': 'i1', 'u8': 'u1'}
def read(k): a = at[k]; t = np.dtype(T[a['type']]); b = np.frombuffer(raw, 'u1', n * st).reshape(n, st)[:, a['offset']:a['offset'] + a['size'] * t.itemsize]; b = np.ascontiguousarray(b).view(t).reshape(n, a['size']).astype(float); return b / {'i16': 32767, 'i8': 127, 'u8': 255}[a['type']] if a.get('normalized') else b
P = read('position') * m['posScale'] + m['posOffset']; N = read('normal'); MAT = read('material')[:, 0].astype(int); AO = read('ao')[:, 0]; UV = read('uv') * m['uvScale']; JI = read('joints').astype(int); JW = read('weights')
IX = np.frombuffer(raw, '<u2' if m['indexType'] == 'u16' else '<u4', m['indices'], m['indexOffset']).astype(int); assert IX.max() < n and np.allclose(JW.sum(1), 1)
JN = [j['name'] for j in m['joints']]; ID = {k: i for i, k in enumerate(JN)}; PAR = [j['parent'] for j in m['joints']]; R0 = np.array([np.array(j['rot']).reshape(3, 3).T for j in m['joints']]); X0 = np.array([j['pos'] for j in m['joints']])
assert np.allclose(np.einsum('nji,njk->nik', R0, R0), np.eye(3), atol=1e-3) and (np.linalg.det(R0) > .99).all(); nrm = lambda v: v / np.linalg.norm(v)
def ax(a, d): a = nrm(np.array(a, float)); c, s = math.cos(math.radians(d)), math.sin(math.radians(d)); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); return np.eye(3) + s * K + (1 - c) * K @ K
def swing(a, b): a, b = nrm(a), nrm(b); v = np.cross(a, b); return ax(v, math.degrees(math.atan2(np.linalg.norm(v), a @ b))) if np.linalg.norm(v) > 1e-6 else np.eye(3)
def fk(loc={}, wr=None, xf=None):
    """loc: extra turn in a joint's own frame. wr: a joint's whole turn given outright"""
    R, X = [None] * len(JN), [None] * len(JN)
    for i, p in enumerate(PAR):
        if p < 0: R[i] = R0[i].copy(); X[i] = X0[i].copy()
        else: R[i] = R[p] @ (R0[p].T @ R0[i]); X[i] = X[p] + R[p] @ (R0[p].T @ (X0[i] - X0[p]))
        if wr and JN[i] in wr: R[i] = wr[JN[i]]
        if JN[i] in loc: R[i] = R[i] @ loc[JN[i]]
    return np.array(R), np.array(X)
def skin(R, X): M = np.einsum('nij,nkj->nik', R, R0); q = np.zeros_like(P); k = np.zeros_like(N); \
    [None for c in range(4) if (q.__iadd__(JW[:, c:c + 1] * (np.einsum('nij,nj->ni', M[JI[:, c]], P - X0[JI[:, c]]) + X[JI[:, c]])) is None or k.__iadd__(JW[:, c:c + 1] * np.einsum('nij,nj->ni', M[JI[:, c]], N)) is None)]; return q, k / np.maximum(np.linalg.norm(k, axis=1, keepdims=True), 1e-6)
F5 = ('thumb', 'index', 'middle', 'ring', 'pinky')
#            thumb 1 2 3 and spread   index        middle       ring         pinky      sideways spread
HANDP = {'rest': None,
 'flat': dict(thumb=(-32, -5, -8), index=(-6, -14, -11), middle=(5, -28, -8), ring=(0, -19, -17), pinky=(1, -10, -9), fan=(18, 2, 0, 1, 7)),
 'relaxed': dict(thumb=(-8, 6, 10), index=(4, 6, 4), middle=(12, 2, 8), ring=(14, 10, 6), pinky=(16, 12, 8), fan=(4, 0, 0, 2, 9)),
 'point': dict(thumb=(21, 21, 27), index=(-4, -10, -8), middle=(64, 62, 48), ring=(66, 72, 44), pinky=(66, 74, 46), fan=(-17, 0, 2, 6, 16)),
 'wrap': dict(thumb=(4, 13, 21), index=(-8, 50, 9), middle=(0, 54, -6), ring=(0, 43, 0), pinky=(-6, 34, 6), fan=(-28, -2, 0, 1, 6)),
 'thumbsup': dict(thumb=(-34, -14, -22), index=(66, 74, 52), middle=(70, 62, 50), ring=(72, 74, 46), pinky=(72, 78, 46), fan=(16, -4, 0, 5, 14)),
 'fist': dict(thumb=(24, 20, 34), index=(66, 76, 52), middle=(70, 64, 50), ring=(72, 74, 46), pinky=(72, 78, 46), fan=(-13, -4, 0, 5, 14))}
def fingers(name, s): h = HANDP[name]; k = 1 if s == 'R' else -1; return {} if h is None else {f'{f}{i + 1}{s}': ax((1, 0, 0), h[f][i]) if i else ax((0, 0, 1), h['fan'][q] * k) @ ax((1, 0, 0), h[f][0]) for q, f in enumerate(F5) for i in range(3)}
def reach(s, wrist, hand, pole, loc):  # two bones to a wrist, then the hand as asked; the twist is shared down the forearm
    k = 1 if s == 'R' else -1; U, F_, T_, H = (ID[b + s] for b in ('armU', 'armF', 'armT', 'hand')); R, X = fk(loc); sh = X[U]; w = np.array(wrist, float); a, b = np.linalg.norm(X0[F_] - X0[U]), np.linalg.norm(X0[H] - X0[F_]); d = w - sh; L = np.linalg.norm(d); m_ = (a + b) * .998
    if L > m_: d *= m_ / L; L = m_; w = sh + d
    A_ = (a * a - b * b + L * L) / (2 * L); h = math.sqrt(max(a * a - A_ * A_, 0)); u = d / L; po = np.array(pole, float); po = nrm(po - u * (po @ u)); el = sh + u * A_ + po * h; Ru = swing(R[U][:, 1], el - sh) @ R[U]; Rf = Ru @ (R0[U].T @ R0[F_]); Rf = swing(Rf[:, 1], w - el) @ Rf
    # turn the hinge so it faces the bend, a little
    Rh = np.array(hand); y = Rf[:, 1]; free = Rf @ (R0[F_].T @ R0[H]); want = swing(Rh[:, 1], free[:, 1]) @ Rh; c = free.T @ want; tw = math.degrees(math.atan2(c[0, 2] - c[2, 0], c[0, 0] + c[2, 2])); print('  twist', s, round(tw), 'elbow', round(180 - math.degrees(math.acos(np.clip(nrm(sh - el) @ nrm(w - el), -1, 1)))), 'wrist', round(math.degrees(math.acos(np.clip(y @ Rh[:, 1], -1, 1)))))
    Rf = Rf @ ax((0, 1, 0), tw * .30); return {'armU' + s: Ru, 'armF' + s: Rf, 'armT' + s: Rf @ (R0[F_].T @ R0[T_]) @ ax((0, 1, 0), tw * .60), 'hand' + s: Rh}
def hand_up(s, tilt=0, lean=3.8): k = 1 if s == 'R' else -1; y = ax((0, 0, 1), tilt) @ np.array([0, 1., 0]); z = np.array([0, 0, 1.]); y = nrm(y * math.cos(math.radians(lean)) + z * math.sin(math.radians(lean))); z = nrm(z - y * (z @ y)); return np.stack([np.cross(y, z), y, z], 1)
BOARD = (.30, .26, .42)  # half width, middle height, front face
def pose(name):
    loc, wr = {}, {}
    if name == 'rest': return fk()
    kind, *hp = name.split('_'); hp = hp[0] if hp else 'flat'
    for s, k in (('L', -1), ('R', 1)):
        loc.update(fingers(hp, s))
        if kind == 'palms': wr.update(reach(s, (k * .34, .52, .40), hand_up(s, -k * 6), (k * .55, -1, -.1), loc))
        if kind == 'high': wr.update(reach(s, (k * .42, .76, .34), hand_up(s, -k * 14), (k * .7, -1, -.1), loc))
        if kind == 'press': wr.update(reach(s, (k * .22, .40, .46), hand_up(s, k * 4), (k * .8, -1, -.2), loc))
        if kind == 'elbow': loc[f'armF{s}'] = ax((1, 0, 0), 20 if k < 0 else 125)
        if kind == 'up':
            w_ = math.radians(58); y = np.array([-k * math.sin(w_), 0, math.cos(w_)]); z = np.array([-k * math.cos(w_), 0, -math.sin(w_)]); wr.update(reach(s, (k * .36, .36, .34), np.stack([np.cross(y, z), y, z], 1), (k * .5, -1, -.1), loc))
        if kind == 'board':  # hands on the edges of a board 1 cm thick: where the hand goes was solved with the finger angles
            w_ = math.radians(22); y = np.array([-k * math.sin(w_), 0, math.cos(w_)]); z = np.array([-k * math.cos(w_), 0, -math.sin(w_)]); wr.update(reach(s, (k * (BOARD[0] + .060), BOARD[1], BOARD[2] - .105), np.stack([np.cross(y, z), y, z], 1), (k * .7, -1, -.3), loc))
    return fk(loc, wr)
COL = np.array([[.66, .44, .34], [.045, .13, .42], [.035, .11, .37], [.035, .028, .028], [.05, .06, .09], [.74, .53, .45], [.05, .035, .03]])
def scene():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.view_settings.view_transform = 'Standard'
    s.render.engine = 'BLENDER_EEVEE'; s.eevee.taa_render_samples = 24
    for e_, loc, sz in ((70, (-2.2, -2.6, 2.6), 2.4), (16, (2.4, -2.2, .6), 2.5), (60, (.4, 2.6, 2.4), 3.)): L = bpy.data.lights.new('l', 'AREA'); L.energy = e_; L.size = sz; o = bpy.data.objects.new('l', L); o.location = loc; o.rotation_euler = (Vector((0, 0, .3)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); s.collection.objects.link(o)
    w = bpy.data.worlds.new('w'); s.world = w; w.color = (.55, .62, .7); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.50, .58, .68, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .75; s.render.film_transparent = False; return s
def shoot(name, views, tris=None):
    R, X = pose(name); q, k = skin(R, X); T_ = (IX if tris is None else np.concatenate([IX[a:a + c] for a, c in tris])).reshape(-1, 3); s = scene(); q2 = np.stack([q[:, 0], -q[:, 2], q[:, 1]], 1); k2 = np.stack([k[:, 0], -k[:, 2], k[:, 1]], 1); me = bpy.data.meshes.new('m'); me.from_pydata(q2.tolist(), [], T_.tolist()); me.shade_smooth(); me.normals_split_custom_set_from_vertices(k2.tolist())
    c = COL[MAT].copy(); f = MAT == 6; c[f & (UV[:, 0] > .015)] = (.7, .7, .7); c[f & (UV[:, 0] > .025)] = (.52, .27, .23); c[f & (UV[:, 0] > .035)] = (.16, .07, .07); c = c * (.35 + .65 * AO[:, None]); a = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([c, np.ones((len(c), 1))], 1).ravel()); ul = me.uv_layers.new(name='UVMap'); ul.data.foreach_set('uv', UV[T_.ravel()].ravel()); mt = bpy.data.materials.new('m'); mt.use_nodes = True; nt = mt.node_tree; B = nt.nodes['Principled BSDF']; ca = nt.nodes.new('ShaderNodeVertexColor'); ca.layer_name = 'c'; B.inputs['Roughness'].default_value = .62; B.inputs['Specular IOR Level'].default_value = .25
    f = os.path.join(DIR, 'hand.webp'); f = f if os.path.exists(f) else None; mats = [mt]; nt.links.new(ca.outputs[0], B.inputs['Base Color']); me.materials.append(mt)
    if f:
        mh = mt.copy(); nt = mh.node_tree; B = nt.nodes['Principled BSDF']; tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = bpy.data.images.load(f); tx.image.colorspace_settings.name = 'Non-Color'; sp = nt.nodes.new('ShaderNodeSeparateColor'); nm_ = nt.nodes.new('ShaderNodeNormalMap'); cm = nt.nodes.new('ShaderNodeCombineColor'); nt.links.new(tx.outputs[0], sp.inputs[0]); nt.links.new(sp.outputs[0], cm.inputs[0]); nt.links.new(sp.outputs[1], cm.inputs[1]); cm.inputs[2].default_value = .97; nt.links.new(cm.outputs[0], nm_.inputs['Color']); nt.links.new(nm_.outputs[0], B.inputs['Normal'])
        mu = nt.nodes.new('ShaderNodeMix'); mu.data_type = 'RGBA'; mu.blend_type = 'MULTIPLY'; mu.inputs[0].default_value = .55; vc = [x for x in nt.nodes if x.type == 'VERTEX_COLOR'][0]; nt.links.new(vc.outputs[0], mu.inputs[6]); cb = nt.nodes.new('ShaderNodeCombineColor'); [nt.links.new(sp.outputs[2], cb.inputs[i]) for i in range(3)]; nt.links.new(cb.outputs[0], mu.inputs[7]); nt.links.new(mu.outputs[2], B.inputs['Base Color'])
        me.materials.append(mh); hj = np.array([any(JN[j].startswith(x) for x in ('hand', 'thumb', 'index', 'middle', 'ring', 'pinky')) for j in range(len(JN))]); hv = (JW * hj[JI]).sum(1) > .3; hv &= (MAT == 0) | (MAT == 5); me.polygons.foreach_set('material_index', hv[T_].all(1).astype(int))
    o = bpy.data.objects.new('m', me); s.collection.objects.link(o)
    if name.startswith('board'):
        x_, y_, z_ = BOARD; bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -(z_ - .005), y_)); bb = bpy.context.object; bb.scale = (2 * x_, .010, .40)
    for v, (look, frm, w, res) in views.items():
        look = X[ID[look]] if isinstance(look, str) else np.array(look, float); l = Vector((look[0], -look[2], look[1])); fr = Vector((frm[0], -frm[2], frm[1])).normalized() * 3 + l; cd = bpy.data.cameras.new('c'); cd.type = 'ORTHO'; cd.ortho_scale = w; co = bpy.data.objects.new('c', cd); s.collection.objects.link(co); co.location = fr; co.rotation_euler = (l - fr).to_track_quat('-Z', 'Y').to_euler(); s.camera = co; s.render.resolution_x, s.render.resolution_y = res; s.render.filepath = os.path.join(PIC, f'{name}-{v}.png'); bpy.ops.render.render(write_still=True)
FULL = {'front': ((0, .22, 0), (0, 0, 1), 1.25, (900, 900))}
if __name__ == '__main__':
    for w in WANT:
        nm, *v = w.split(':'); print(nm); V = {}
        for x in v or ['full']:
            if x == 'full': V.update(FULL)
            if x == 'handR': V['handR'] = ('middle1R', (0, 0, 1), .26, (900, 900))
            if x == 'handRside': V['handRside'] = ('middle1R', (1, .1, .25), .26, (900, 900))
            if x == 'handRin': V['handRin'] = ('middle1R', (-1, .1, .35), .26, (900, 900))
            if x == 'handRtop': V['handRtop'] = ('middle1R', (.15, 1, .35), .26, (900, 900))
            if x == 'handL': V['handL'] = ('middle1L', (0, 0, 1), .26, (900, 900))
            if x == 'head': V['head'] = ((0, .66, 0), (0, 0, 1), .36, (900, 900))
            if x == 'head3': V['head3'] = ((0, .66, 0), (1, .1, 1), .36, (900, 900))
            if x == 'chest': V['chest'] = ((0, .25, 0), (0, 0, 1), .72, (900, 900))
            if x == 'armR': V['armR'] = ('armFR', (.3, 0, 1), .55, (900, 900))
            if x == 'side': V['side'] = ((0, .22, .1), (1, .1, .1), 1.25, (900, 900))
            if x == 'three': V['three'] = ((0, .22, .1), (.8, .1, 1), 1.25, (900, 900))
        shoot(nm, V)
