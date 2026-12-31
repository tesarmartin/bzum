"""python3 studio.py <složka> <quiz|panel> [vzorků] [šířka]: kulisy ve třech světelných vrstvách (bílá, barva kola, tmavší barva).
Barvu každého kola pak složí barvy.py bez nového vykreslování."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np, foto
from mathutils import Vector
out, view = sys.argv[1], sys.argv[2]; N = int(sys.argv[3]) if len(sys.argv) > 3 else 96; W = int(sys.argv[4]) if len(sys.argv) > 4 else 1920
os.makedirs(out, exist_ok=True); random.seed(4)
s = foto.scene(W, W * 9 // 16, N, False); s.view_settings.view_transform = 'Raw'; s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '16'; s.cycles.max_bounces = 5
s.world.node_tree.nodes['Background'].inputs[1].default_value = 0
C = bpy.context.collection; LAYER = {'w': [], 'a': [], 'b': []}      # materiály podle vrstvy

def mt(name, color, rough=.5, metal=0., coat=0., emit=None, power=1.):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat
    if emit: b.inputs['Emission Color'].default_value = (1, 1, 1, 1); LAYER[emit].append((b.inputs['Emission Strength'], power))
    return m
def ob(me, m, loc=(0, 0, 0), rot=(0, 0, 0), smooth=True):
    o = bpy.data.objects.new('o', me); C.objects.link(o); o.location = loc; o.rotation_euler = rot; me.materials.clear(); me.materials.append(m)
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return o
def grid(f, nu, nv, closed=False):
    V = [f(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]; F = [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nv) for i in range(nu)]
    me = bpy.data.meshes.new('g'); me.from_pydata(V, [], F); me.update(); return me
def ringband(r0, r1, z, a0=0., a1=2 * math.pi, n=160): return grid(lambda u, v: ((r0 + (r1 - r0) * v) * math.sin(a0 + (a1 - a0) * u), -(r0 + (r1 - r0) * v) * math.cos(a0 + (a1 - a0) * u), z), n, 1)
def tube(r, R, a0, a1, n=120): return grid(lambda u, v: ((R + r * math.cos(v * 6.2832)) * math.sin(a0 + (a1 - a0) * u), r * math.sin(v * 6.2832), (R + r * math.cos(v * 6.2832)) * math.cos(a0 + (a1 - a0) * u)), n, 10)
def boxm(x, y, z):
    v = [(a * x / 2, b * y / 2, c * z / 2) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]; me = bpy.data.meshes.new('b'); me.from_pydata(v, [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]); me.update(); return me
def bar(a, b, r, m):
    a, b = Vector(a), Vector(b); d = b - a; me = grid(lambda u, v: (r * math.cos(u * 6.2832), r * math.sin(u * 6.2832), v * d.length), 8, 1); o = ob(me, m, a); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); return o

# ---------- podlahy a pódium ----------
dark = mt('hala', (.006, .009, .014), .28); deck = mt('podium', (.012, .017, .024), .13, 0, .6); metal = mt('kov', (.32, .36, .4), .3, 1.); black = mt('cerna', (.004, .005, .007), .5)
ob(grid(lambda u, v: ((u - .5) * 60, (v - .5) * 60 + 6, -.42), 1, 1), dark, smooth=False)
R = 5.6
ob(grid(lambda u, v: (R * v * math.sin(u * 6.2832), -R * v * math.cos(u * 6.2832), 0), 180, 1), deck, smooth=False)
ob(grid(lambda u, v: (R * math.sin(u * 6.2832), -R * math.cos(u * 6.2832), -.42 * v), 180, 1), black)
for r, w, k, p in ((R - .02, .05, 'w', 7.), (R - .34, .02, 'a', 9.), (4.12, .035, 'a', 10.), (2.3, .018, 'a', 5.)): ob(ringband(r - w, r, .004), mt('prsten', (0, 0, 0), .5, emit=k, power=p), smooth=False)
seg = 28
for i in range(seg):                                                 # svítící díly kolem pódia
    a = i / seg * 2 * math.pi; ob(ringband(4.22, 5.16, .003, a + .02, a + 2 * math.pi / seg - .02, 10), mt(f'dil{i % 2}', (0, 0, 0), .3, emit='a' if i % 2 else 'b', power=.95 if i % 2 else 2.0), smooth=False)
for z, k, p in ((-.1, 'w', 8.), (-.24, 'a', 10.)): ob(grid(lambda u, v, z=z: ((R + .012) * math.sin(u * 6.2832), -(R + .012) * math.cos(u * 6.2832), z + .035 * v), 180, 1), mt('hrana', (0, 0, 0), emit=k, power=p))
# ---------- LED stěna: sloupce ekvalizéru ----------
wallm = mt('stena', (.004, .006, .01), .35); RW, CY = 14.5, -1.0
pos = lambda a, z, r=RW: (r * math.sin(a), CY + r * math.cos(a), z)
ob(grid(lambda u, v: pos((u - .5) * 2.6, -.5 + 11 * v), 90, 1), wallm); cols = 96; ea, eb, ep = (mt('led_a', (0, 0, 0), emit='a', power=.85), mt('led_b', (0, 0, 0), emit='b', power=1.5), mt('led_w', (0, 0, 0), emit='w', power=1.3))
quads = {ea: [], eb: [], ep: []}
for i in range(cols):
    a0 = (i / cols - .5) * 2.5; a1 = a0 + 2.5 / cols * .8; h = 3.1 + 1.5 * math.sin(i * .37) * math.sin(i * .13 + 1) + 1.3 * random.random()
    n = int((h) / .16)
    for j in range(62):
        z = .1 + j * .16
        if j < n: quads[ea if j < n * .45 else eb].append((a0, a1, z))
        elif j == n + 1: quads[ep].append((a0, a1, z))
for m, q in quads.items():
    V, F = [], []
    for a0, a1, z in q: k = len(V); V += [pos(a0, z, RW - .03), pos(a1, z, RW - .03), pos(a1, z + .125, RW - .03), pos(a0, z + .125, RW - .03)]; F.append((k, k + 1, k + 2, k + 3))
    me = bpy.data.meshes.new('led'); me.from_pydata(V, [], F); me.update(); ob(me, m, smooth=False)
# ---------- oblouky ----------
for r, t, y, k, p in ((6.1, .055, 9.2, 'w', 9.), (6.45, .12, 9.35, 'a', 6.5), (8.3, .05, 10.4, 'a', 6.), (4.6, .035, 10.9, 'b', 9.)): ob(tube(t, r, -math.pi / 2, math.pi / 2), mt('oblouk', (0, 0, 0), emit=k, power=p), (0, y, -.3))
# ---------- rampa a reflektory ----------
def truss(y, z):
    for dy, dz in ((0, 0), (.45, 0), (.22, .4)): bar((-13, y + dy, z + dz), (13, y + dy, z + dz), .035, metal)
    for i in range(52): x = -13 + i * .5; bar((x, y, z), (x + .25, y + .22, z + .4), .015, metal); bar((x + .25, y + .22, z + .4), (x + .5, y + .45, z), .015, metal)
truss(3.4, 5.6); truss(7.4, 6.6); lens = mt('cocka', (0, 0, 0), emit='w', power=26.); cone = {}
def beam_mat(k, p):
    m = bpy.data.materials.new('kuzel'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.clear(); o = n.new('ShaderNodeOutputMaterial'); add = n.new('ShaderNodeAddShader'); tr = n.new('ShaderNodeBsdfTransparent'); em = n.new('ShaderNodeEmission'); tc = n.new('ShaderNodeTexCoord'); sp = n.new('ShaderNodeSeparateXYZ'); l.new(tc.outputs['Generated'], sp.inputs[0])
    lw = n.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = .5; inv = n.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1; l.new(lw.outputs['Facing'], inv.inputs[1]); pw = n.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 2.2; l.new(inv.outputs[0], pw.inputs[0]); fz = n.new('ShaderNodeMath'); fz.operation = 'POWER'; fz.inputs[1].default_value = 2.6; l.new(sp.outputs['Z'], fz.inputs[0]); mu = n.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; l.new(pw.outputs[0], mu.inputs[0]); l.new(fz.outputs[0], mu.inputs[1]); st = n.new('ShaderNodeMath'); st.operation = 'MULTIPLY'; l.new(mu.outputs[0], st.inputs[0]); l.new(st.outputs[0], em.inputs['Strength']); l.new(tr.outputs[0], add.inputs[0]); l.new(em.outputs[0], add.inputs[1]); l.new(add.outputs[0], o.inputs[0]); LAYER[k].append((st.inputs[1], p)); return m
bw, ba = beam_mat('w', .10), beam_mat('a', .34)
for i, x in enumerate((-8.4, -5.6, -2.8, 0, 2.8, 5.6, 8.4)):
    for y, z, tilt in ((3.5, 5.35, .16), (7.5, 6.35, .05)):
        if y > 5 and i % 2: continue
        d = Vector((-x * .1 + .5 * math.sin(i * 2.1), -tilt * 6 if y < 5 else -1.2, -5.5)).normalized(); q = d.to_track_quat('-Z', 'Y').to_euler()
        ob(grid(lambda u, v: ((.13 + .07 * v) * math.cos(u * 6.2832), (.13 + .07 * v) * math.sin(u * 6.2832), .2 - .42 * v), 20, 1), black, (x, y, z), q); ob(grid(lambda u, v: (.17 * v * math.cos(u * 6.2832), .17 * v * math.sin(u * 6.2832), -.2), 20, 1), lens, (x, y, z), q)
        L = 7.5; c = ob(grid(lambda u, v: ((.17 + 1.05 * (1 - v)) * math.cos(u * 6.2832), (.17 + 1.05 * (1 - v)) * math.sin(u * 6.2832), -.22 - L * (1 - v)), 40, 1), ba if i % 2 == 0 else bw, (x, y, z), q); c.visible_shadow = False; c.visible_diffuse = False; c.visible_glossy = False
# ---------- publikum ----------
import hlina; G = hlina.Grid((-.3, -.22, 0), (.3, .22, .95), .018); body = hlina.smin(G.ell((0, .02, .18), (.21, .14, .3)), G.ell((0, 0, .4), (.18, .11, .1)), .08); body = hlina.smin(body, G.ell((0, -.01, .66), (.115, .125, .145)), .03); hair = np.maximum(G.ell((0, .012, .685), (.13, .14, .145)), -(G.z - .66 - .5 * np.maximum(-G.y, 0) + .35 * np.maximum(G.y, 0)))
tone = [(.05, .09, .16), (.13, .05, .08), (.05, .12, .11), (.12, .1, .05), (.09, .06, .14), (.16, .16, .18)]; skin = [(.42, .24, .16), (.5, .3, .2), (.3, .16, .1)]; hc = [(.03, .02, .012), (.09, .05, .02), (.16, .1, .04), (.02, .02, .025), (.2, .2, .2)]
bm = [mt('b', c, .8) for c in tone]; hm = [mt('h', c, .7) for c in hc]; b0 = G.mesh(body, 'telo', bm[0], 2); h0 = G.mesh(hair, 'vlasy', hm[0], 1); meb, meh = b0.data, h0.data; bpy.data.objects.remove(b0); bpy.data.objects.remove(h0)
B = [meb.copy() for _ in bm]; [x.materials.clear() or x.materials.append(m) for x, m in zip(B, bm)]
JASOT = bool(os.environ.get('JASOT')); los = random.Random(9); ruce = []      # JASOT=1: totéž hlediště, jen většina lidí skáče a má ruce nahoře
if JASOT:
    for a, b in ((.16, .2), (.09, .26), (.22, .12), (-1, .24)):               # oboje ruce, výš, do stran, jen jedna
        d = G.far()
        for sd in (1, -1):
            if a < 0 and sd < 0: continue
            x = abs(a); d = np.minimum(d, G.cap((sd * .15, 0, .42), (sd * (x + .06), -.05, .62), .052, .045)); d = np.minimum(d, G.cap((sd * (x + .06), -.05, .62), (sd * x, -.05, .68 + b * .95), .042, .05))
        for m in bm: o = G.mesh(d, 'ruce', m, 1); ruce.append(o.data); bpy.data.objects.remove(o)
H = [meh.copy() for _ in hm]; [x.materials.clear() or x.materials.append(m) for x, m in zip(H, hm)]
for row in range(6):
    r = 6.9 + row * .92; z = -.25 + row * .4; ob(grid(lambda u, v: ((r - .45) * math.sin((u - .5) * 3.3), (r - .45) * math.cos((u - .5) * 3.3) + .2, z - .5 + .5 * v), 60, 1), black); n = int(3.1 * r / .56)
    for i in range(n):
        a = (i + .5 * (row % 2) + random.uniform(-.12, .12)) / n * 3.1 - 1.55
        if random.random() < .04: continue
        p = (r * math.sin(a), r * math.cos(a) + .2, z - random.uniform(0, .07)); k = random.uniform(.92, 1.1)
        up = JASOT and los.random() < .8; p = (p[0], p[1], p[2] + los.uniform(.03, .17)) if up else p
        for me in (random.choice(B), random.choice(H), *([los.choice(ruce)] if up else [])):
            o = bpy.data.objects.new('p', me); C.objects.link(o); o.location = p; o.scale = (k,) * 3; o.rotation_euler = (0, 0, -a + random.uniform(-.2, .2)); m = o.modifiers.new('s', 'SMOOTH'); m.iterations = 2
# ---------- světla scény ----------
def area(k, loc, at, size, power):
    o = foto.area(loc, at, size, 1, (1, 1, 1)); LAYER[k].append((o.data, power)); return o
area('w', (-2.5, -7, 8), (0, 0, .5), 2.5, 900); area('a', (7, 4, 5.4), (0, 1, 0), 3, 900); area('a', (-7, 4, 5.4), (0, 1, 0), 3, 900); area('b', (0, 3, 6.2), (0, 9, 1.2), 5, 1500); area('w', (0, -2, 7), (0, 9.5, 1.5), 5, 420)
# ---------- kamera: stejné záběry jako ve hře ----------
SHOT = {'quiz': dict(x=1082, y=975, s=282, h=2.2), 'panel': dict(x=1184, y=1046, s=158, h=2.9)}[view]; FOV = 30; D = 1080 / (2 * math.tan(math.radians(FOV / 2)) * SHOT['s'])
c = bpy.data.cameras.new('k'); c.sensor_fit = 'VERTICAL'; c.angle_y = math.radians(FOV); c.shift_x = -(SHOT['x'] - 960) / 1080; c.shift_y = (SHOT['y'] - 540 - SHOT['h'] * SHOT['s']) / 1080; o = bpy.data.objects.new('k', c); C.objects.link(o); o.location = (0, -D, SHOT['h']); o.rotation_euler = (math.pi / 2, 0, 0); s.camera = o; c.dof.use_dof = True; c.dof.focus_distance = D; c.dof.aperture_fstop = .55 if view == 'quiz' else .8
if sys.argv[-1] == 'nic': sys.exit()
for k in LAYER:
    for kk, l in LAYER.items():
        for t, p in l:
            if hasattr(t, 'energy'): t.energy = p if kk == k else 0
            else: t.default_value = p if kk == k else 0
    if os.path.exists(f'{out}/{view}-{k}.exr'): continue
    foto.render(f'{out}/{view}-{k}.exr'); print('VRSTVA', view, k, flush=True)
