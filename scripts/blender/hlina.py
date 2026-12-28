"""Modelování „z hlíny“: tvary jsou vzdálenostní pole na mřížce, plynule se slévají a řezají, na konci z nich vznikne síť."""
import numpy as np, bpy
from skimage.measure import marching_cubes

def rot(rx=0, ry=0, rz=0):
    cx, sx, cy, sy, cz, sz = np.cos(rx), np.sin(rx), np.cos(ry), np.sin(ry), np.cos(rz), np.sin(rz)
    X = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]); Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]); Z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Z @ Y @ X
def smin(a, b, k):
    if k <= 0: return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * .25
def smax(a, b, k): return -smin(-a, -b, k)

class Grid:
    def __init__(s, lo, hi, v):
        s.lo, s.v = np.array(lo, np.float32), v
        ax = [np.arange(l, h, v, dtype=np.float32) for l, h in zip(lo, hi)]
        s.x, s.y, s.z = np.meshgrid(*ax, indexing='ij', sparse=False)
    def far(s): return np.full(s.x.shape, 9., np.float32)
    def loc(s, c, R=None):
        c = [float(q) for q in c]; x, y, z = s.x - c[0], s.y - c[1], s.z - c[2]
        if R is None: return x, y, z
        R = [[float(q) for q in r] for r in R]
        return tuple(R[0][i] * x + R[1][i] * y + R[2][i] * z for i in range(3))
    # ---- tvary
    def ell(s, c, r, R=None):
        r = (r, r, r) if np.isscalar(r) else r; r = [float(q) for q in r]
        x, y, z = s.loc(c, R); q = np.sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2) + 1e-6
        g = np.sqrt((x / r[0] ** 2) ** 2 + (y / r[1] ** 2) ** 2 + (z / r[2] ** 2) ** 2) + 1e-6
        return q * (q - 1) / g
    def cap(s, a, b, ra, rb=None):
        rb = ra if rb is None else rb; a, b = np.array(a, float), np.array(b, float); d = b - a; L = float(d @ d) + 1e-9; d = [float(q) for q in d]; ra, rb = float(ra), float(rb)
        x, y, z = s.loc(a); t = np.clip((x * d[0] + y * d[1] + z * d[2]) / L, 0, 1)
        return np.sqrt((x - t * d[0]) ** 2 + (y - t * d[1]) ** 2 + (z - t * d[2]) ** 2) - (ra + (rb - ra) * t)
    def path(s, pts, r, k=0.):
        rs = r if hasattr(r, '__len__') else [r] * len(pts); d = s.far()
        for i in range(len(pts) - 1): d = smin(d, s.cap(pts[i], pts[i + 1], rs[i], rs[i + 1]), k)
        return d
    def box(s, c, h, r=.01, R=None):
        x, y, z = s.loc(c, R); q = [np.abs(x) - h[0] + r, np.abs(y) - h[1] + r, np.abs(z) - h[2] + r]
        return np.sqrt(sum(np.maximum(a, 0) ** 2 for a in q)) + np.minimum(np.maximum(q[0], np.maximum(q[1], q[2])), 0) - r
    def cyl(s, c, r, h, e=.01, R=None, r2=None, oval=1.):
        x, y, z = s.loc(c, R); rr = r if r2 is None else r + (r2 - r) * np.clip(z / (2 * h) + .5, 0, 1)
        a, b = np.sqrt(x * x + (y / oval) ** 2) - rr + e, np.abs(z) - h + e
        return np.minimum(np.maximum(a, b), 0) + np.sqrt(np.maximum(a, 0) ** 2 + np.maximum(b, 0) ** 2) - e
    def tor(s, c, R1, r, R=None, flat=1., oval=1.):
        x, y, z = s.loc(c, R); q = np.sqrt(x * x + (y / oval) ** 2) - R1
        return np.sqrt(q * q + (z / flat) ** 2) - r
    # ---- hotová síť
    def mesh(s, d, name, mat, smooth=0, attr=None):
        inside = d < 0
        if not inside.any(): return None
        lo = []; sl = []
        for k in range(3):  # jen výřez kolem dílu
            i = np.flatnonzero(inside.any(axis=tuple(j for j in range(3) if j != k))); a, b = max(0, i[0] - 2), min(d.shape[k], i[-1] + 3); lo.append(a); sl.append(slice(a, b))
        d = np.pad(d[tuple(sl)], 1, constant_values=9.)
        V, F, _, _ = marching_cubes(d, 0., spacing=(s.v,) * 3)
        V = V + s.lo + np.array(lo) * s.v - s.v
        me = bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.astype(np.float32).ravel())
        me.loops.add(len(F) * 3); me.loops.foreach_set('vertex_index', F[:, ::-1].astype(np.int32).ravel())
        me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, len(F) * 3, 3, dtype=np.int32)); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool))
        me.update(calc_edges=True); me.validate()
        if attr is not None:
            c = np.ones((len(V), 4), np.float32); c[:, :3] = attr(V); a = me.color_attributes.new('barva', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', c.ravel())
        o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); me.materials.append(mat)
        if smooth: m = o.modifiers.new('s', 'SMOOTH'); m.iterations = smooth; m.factor = .5
        return o

# ---------- povrchy ----------
def lin(h):
    h = h.lstrip('#'); c = np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
_mats = {}
def mat(color, kind='latka', attr=False):
    key = (color, kind, attr)
    if key in _mats: return _mats[key]
    m = bpy.data.materials.new(f'{kind}{color}'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']
    c = (*lin(color), 1); b.inputs['Base Color'].default_value = c
    def bump(scale, strength, stretch=None, detail=4., dist=.004, wave=False):
        t = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch or (1, 1, 1); l.new(t.outputs['Object'], mp.inputs['Vector'])
        x = n.new('ShaderNodeTexWave' if wave else 'ShaderNodeTexNoise'); x.inputs['Scale'].default_value = scale; x.inputs['Detail'].default_value = detail; l.new(mp.outputs['Vector'], x.inputs['Vector'])
        u = n.new('ShaderNodeBump'); u.inputs['Strength'].default_value = strength; u.inputs['Distance'].default_value = dist; l.new(x.outputs[0], u.inputs['Height']); l.new(u.outputs['Normal'], b.inputs['Normal']); return x
    S = lambda **k: [b.inputs[a.replace('_', ' ')].__setattr__('default_value', v) for a, v in k.items()]
    if kind == 'latka': S(Roughness=.86, Sheen_Weight=.35, Sheen_Roughness=.45); bump(260, .28, dist=.003)
    elif kind == 'vlna': S(Roughness=.95, Sheen_Weight=.7, Sheen_Roughness=.5); bump(70, .7, dist=.012)
    elif kind == 'kozich': S(Roughness=1, Sheen_Weight=1.); bump(38, 1., dist=.03, detail=8)
    elif kind == 'kuze': S(Roughness=.46, Subsurface_Weight=.3, Subsurface_Scale=.045); b.inputs['Subsurface Radius'].default_value = (1, .3, .15); bump(160, .05, dist=.002)
    elif kind == 'supiny': S(Roughness=.42, Subsurface_Weight=.12, Subsurface_Scale=.04, Coat_Weight=.25, Coat_Roughness=.3); bump(34, .35, dist=.006, detail=1)
    elif kind == 'kozenka': S(Roughness=.38, Coat_Weight=.2, Coat_Roughness=.25); bump(120, .22, dist=.003)
    elif kind == 'lak': S(Roughness=.2, Coat_Weight=1., Coat_Roughness=.06)
    elif kind == 'plast': S(Roughness=.34, Coat_Weight=.35, Coat_Roughness=.15)
    elif kind == 'kov': S(Roughness=.24, Metallic=1.); bump(200, .05, dist=.001)
    elif kind == 'vlasy': S(Roughness=.52, Sheen_Weight=.12); bump(26, .75, (3.2, 3.2, .55), dist=.012)
    elif kind == 'blond': S(Roughness=.42, Sheen_Weight=.1); bump(30, .22, (3.4, 3.4, .22), dist=.008, detail=2)
    elif kind == 'vousy': S(Roughness=.6, Sheen_Weight=.4); bump(40, .8, (2.4, 2.4, .5), dist=.012)
    elif kind == 'plst': S(Roughness=.95, Sheen_Weight=.5); bump(90, .3, dist=.004)
    elif kind == 'sviti': b.inputs['Emission Color'].default_value = c; b.inputs['Emission Strength'].default_value = 3.5
    elif kind == 'zar': S(Roughness=.2, Coat_Weight=1.); b.inputs['Emission Color'].default_value = c; b.inputs['Emission Strength'].default_value = .75
    elif kind == 'oko':  # bělmo, duhovka i zornička podle úhlu od osy pohledu (-Y objektu)
        t = n.new('ShaderNodeTexCoord'); nm = n.new('ShaderNodeVectorMath'); nm.operation = 'NORMALIZE'; l.new(t.outputs['Object'], nm.inputs[0]); d = n.new('ShaderNodeVectorMath'); d.operation = 'DOT_PRODUCT'; d.inputs[1].default_value = (0, -1, 0); l.new(nm.outputs[0], d.inputs[0])
        r = n.new('ShaderNodeValToRGB'); l.new(d.outputs['Value'], r.inputs[0]); e = r.color_ramp.elements; e[0].position = 0; e[0].color = (.86, .86, .84, 1); e[1].position = 1; e[1].color = (.004, .004, .005, 1)
        dark = tuple(np.array(c[:3]) * .18) + (1,)
        for p, q in ((.77, (.86, .86, .84, 1)), (.79, dark), (.825, c), (.925, tuple(np.minimum(1, np.array(c[:3]) * 1.7)) + (1,)), (.938, (.004, .004, .005, 1))): x = e.new(p); x.color = q
        l.new(r.outputs[0], b.inputs['Base Color']); S(Roughness=.25, Coat_Weight=1., Coat_Roughness=.02)
    if attr:
        a = n.new('ShaderNodeVertexColor'); a.layer_name = 'barva'; l.new(a.outputs[0], b.inputs['Base Color'])
    _mats[key] = m
    return m
