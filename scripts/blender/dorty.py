"""python3 dorty.py <složka> <strik-0|strik-1|strik-2|let|poloha> [snímek,snímek…]
strik-N: šlehačka na obličeji od nárazu po stékání (12 snímků), modelovaná na tvar hlavy v klidové póze.
let: dort v plechové formě, jak se v letu přetáčí dnem k divákovi (8 snímků), a samotná forma.
balik: složí hotové snímky do public/show/rekvizity.
poloha: jak se obličej posune v každé póze a v každém snímku radosti (matice pro CSS)."""
import sys, os, math, json, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, bpy, foto, hlina, pozy
from hlina import Grid, smin, smax, mat, rot, lin
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
out, what = sys.argv[1], sys.argv[2]; only = [int(x) for x in sys.argv[3].split(',')] if len(sys.argv) > 3 else None
os.makedirs(out, exist_ok=True); W, H = 448, 704; Q = 1.25      # vykresluje se o čtvrtinu větší než postava
PEV = __import__('figury').PEV
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

if what == 'balik':
    from PIL import Image
    dst = os.path.abspath(os.path.dirname(os.path.abspath(__file__)) + '/../../public/show/rekvizity')
    def arch(fs, name, w, h):
        ims = [Image.open(f).convert('RGBA') for f in fs]
        for z, k in (('l', 1), ('m', .64)):
            a, b = round(w * k), round(h * k); o = Image.new('RGBA', (a * 4, b * 3))
            for i, m in enumerate(ims): o.paste(m.resize((a, b), Image.LANCZOS), ((i % 4) * a, (i // 4) * b))
            o.save(f'{dst}/{name}-{z}.webp', quality=86, method=6, alpha_quality=90)
    for k in range(3): arch([f'{out}/strik-{k}-{i:02d}.png' for i in range(12)], f'strik-{k}', 350, 400)
    arch([f'{out}/let-{i:02d}.png' for i in range(10)], 'let', 260, 260); Image.open(f'{out}/let-00.png').save(f'{dst}/dort.webp', quality=88, method=6); sys.exit()

def kosti(p):
    root = bpy.data.objects.new('r', None); pel = bpy.data.objects.new('p', None); n = bpy.data.objects.new('n', None)
    for o in (root, pel, n): bpy.context.collection.objects.link(o)
    pel.parent = root; pel.location = (0, 0, PEV - p.get('squat', 0)); lx, lz = p.get('lean', (0, 0)); pel.rotation_euler = (lx, lz, p.get('turn', 0))
    n.parent = pel; n.location = (0, 0, .515); hx, hz, hr = p.get('head', (0, 0, 0)); n.rotation_euler = (hx, hr, hz); bpy.context.view_layer.update(); return n

if what == 'poloha':
    s = foto.scene(W, H, 4); cam = foto.camera((0, 1.235), 2.62)
    def body(p):
        n = kosti(p); r = []
        for q in ((0, -.27, .28), (.12, -.25, .28), (0, -.27, .4)): c = world_to_camera_view(s, cam, n.matrix_world @ Vector(q)); r.append((c.x * W, (1 - c.y) * H))
        return np.array(r)
    B0 = body(pozy.SOUTEZICI[0]); E0 = np.column_stack([B0[1] - B0[0], B0[2] - B0[0]])
    def matice(p): b = body(p); M = np.column_stack([b[1] - b[0], b[2] - b[0]]) @ np.linalg.inv(E0); t = b[0] - B0[0]; return [round(float(x), 3) for x in (M[0, 0], M[1, 0], M[0, 1], M[1, 1], t[0] / W * 100, t[1] / H * 100)]
    joy = []
    for i in range(14): a = 2 * math.pi * i / 14; d = .5 - .5 * math.cos(2 * a); w = math.sin(a); joy.append(matice(dict(head=(-.06 + .07 * d, .1 * w, .07 * w), lean=(-.03 + .05 * d, .075 * w), squat=.075 * d)))
    json.dump(dict(stred=[round(float(B0[0][0] / W * 100), 2), round(float(B0[0][1] / H * 100), 2)], pozy=[matice(p) for p in pozy.SOUTEZICI], radost=joy), open(out + '/poloha.json', 'w')); print(open(out + '/poloha.json').read()); sys.exit()

def slehacka():
    m = mat('#fffaf0', 'plast', True); b = m.node_tree.nodes['Principled BSDF']
    for k, v in (('Roughness', .42), ('Coat Weight', .12), ('Subsurface Weight', .45), ('Subsurface Scale', .03)): b.inputs[k].default_value = v
    b.inputs['Subsurface Radius'].default_value = (1, .85, .7); return m

if what.startswith('strik'):
    k = int(what[-1]); N = 12; rnd = np.random.RandomState(11 + k * 7)
    # střed zásahu na obličeji, poloměr, počet cípů
    cx, cz, R0, petals = [(-.085, .335, .185, 9), (.075, .2, .175, 8), (.01, .43, .2, 10)][k]
    ph = rnd.uniform(0, 6.28, 6); lob = rnd.uniform(.72, 1.25, petals); la = np.arange(petals) / petals * 6.2832 + rnd.uniform(-.25, .25, petals)
    drips = [(cx + dx, w, l, d) for dx, w, l, d in [((-.13, .021, .15, .3), (-.045, .027, .27, .1), (.05, .019, .13, .45), (.12, .024, .2, .2)), ((-.12, .02, .13, .3), (-.02, .026, .2, .05), (.07, .022, .24, .2), (.13, .016, .1, .5)), ((-.14, .022, .2, .25), (-.06, .018, .12, .5), (.035, .026, .19, .1), (.13, .021, .25, .3))][k]]
    drops = [(rnd.uniform(0, 6.28), rnd.uniform(.55, 1.25), rnd.uniform(.009, .024), rnd.uniform(-.05, .3)) for _ in range(26)]
    crumbs = [(rnd.uniform(0, 6.28), rnd.uniform(.35, .95), rnd.uniform(.011, .02), rnd.uniform(0, 3, 3)) for _ in range(9)]
    T = [0, .045, .09, .14, .2, .28, .4, .58, .82, 1.15, 1.6, 2.2]
    for i in only or range(N):
        t = T[i]; f = f'{out}/{what}-{i:02d}.png'
        if os.path.exists(f): continue
        s = foto.scene(round(W * Q), round(H * Q), 40); foto.lights(1.2); cam = foto.camera((0, 1.235), 2.62); n = kosti(pozy.SOUTEZICI[0])
        G = Grid((-.5, -.62, -.24), (.5, .1, .82), .0052)
        head = smin(G.ell((0, .015, .385), (.285, .275, .285)), G.ell((0, -.045, .19), (.215, .205, .17)), .13)
        x, z = G.x - cx, G.z - cz; r = np.sqrt(x * x + z * z) + 1e-6; a = np.arctan2(z, x)
        grow = .55 + .45 * sm(0, .12, t); calm = sm(.12, .6, t); splash = sm(0, .06, t) * (1 - sm(.12, .34, t))
        # obrys: cípy různé délky, při nárazu vystřelí dál a pak ochabnou
        env = .78 * np.ones_like(r)
        for l, an in zip(lob, la): d = np.arccos(np.clip(np.cos(a - an), -1, 1)); env = np.maximum(env, .78 + (.42 * l * (1 - .35 * calm) + .4 * splash * l) * np.exp(-(d / (.2 + .13 * calm)) ** 2))
        env = env * (1 + .05 * np.sin(5 * a + ph[0]) + .035 * np.sin(11 * a + ph[1])); R = R0 * grow * env; u = r / R
        hump = np.sqrt(np.clip(1 - u ** 2.4, 0, 1))
        lump = .013 * np.sin(23 * x + ph[2] + 3 * np.sin(9 * z)) * np.sin(21 * z + ph[3]) + .009 * np.sin(41 * x + 17 * z + ph[4]) + .011 * np.sin(38 * r + 2.2 * a + ph[5])  # hrudky a otisk formy
        th = np.where(u < 1, (.05 - .008 * calm) * hump + lump * hump, -.03 * np.minimum(u - 1, 2))
        cream = head - th * 1.0
        # okrajový val z vytlačené šlehačky
        ring = np.sqrt((r - R0 * grow * .8) ** 2 + np.maximum(head, 0) ** 2 * .7) - (.03 + .012 * np.sin(7 * a + ph[1]) + .02 * splash) ; cream = smin(cream, np.maximum(ring, -head - .02), .03)
        if splash > .02:  # koruna, která stříká k divákovi a do stran
            for l, an in zip(lob, la):
                L = R0 * (1.0 + 1.25 * splash * l); A0 = np.array([cx + math.cos(an) * R0 * .7, -.24, cz + math.sin(an) * R0 * .7]); A1 = np.array([cx + math.cos(an) * L, -.27 - .13 * splash * l, cz + math.sin(an) * L]); M_ = (A0 + A1) / 2 + np.array([.02 * math.sin(an * 7), -.03, .025 * math.cos(an * 5)]); cream = smin(cream, G.path([A0, M_, A1], [.045, .022, .012 + .012 * (l > .95)], .01), .035)
        # stékání po obličeji a pod bradu
        for dx, w, l, dl in drips:
            q = float(sm(dl * .6 + .1, 1.5 + dl, t)); 
            if q <= .01: continue
            z0 = cz - R0 * .55; pts, rs = [], []; m_ = 9
            for j in range(m_ + 1):
                v = j / m_; zz = z0 - l * q * v; xx = dx + .008 * math.sin(9 * zz + dx * 40); e = 1 - (xx / .29) ** 2; y1 = .015 - .275 * math.sqrt(max(1e-3, e - min(.98, ((zz - .385) / .285) ** 2) if zz > .2 else e - .42)) if e > 0 else 0
                y2 = -.045 - .205 * math.sqrt(max(1e-3, 1 - min(.98, (xx / .215) ** 2) - min(.98, ((zz - .19) / .17) ** 2))) if abs(xx) < .215 else 0
                y = min(y1 if zz > .2 else 0, y2, -.17); pts.append((xx, y - .004, zz)); rs.append(w * (.95 - .35 * math.sin(v * 2.6)) if v < 1 else w * 1.0)
            cream = smin(cream, G.path(pts, rs, .012), .03)
        # kapky ve vzduchu
        if t < .5:
            for an, sp, rr, up in drops:
                v = R0 * (.75 + 3.1 * sp * (1 - math.exp(-5 * t))); px, pz = cx + math.cos(an) * v, cz + math.sin(an) * v + up * t - 2.6 * t * t; py = -.3 - .5 * t * sp
                if abs(px) < .47 and -.2 < pz < .78: cream = np.minimum(cream, G.ell((px, py, pz), (rr * .8, rr, rr * 1.15)))
        else:  # pár kapek zůstane přilepených
            for an, sp, rr, up in drops[:9]:
                v = R0 * (1.25 + .35 * sp); px, pz = cx + math.cos(an) * v, cz + math.sin(an) * v; e = 1 - (px / .285) ** 2 - ((pz - .385) / .285) ** 2
                if e > .12: cream = np.minimum(cream, G.ell((px, .015 - .275 * math.sqrt(e), pz), (rr * .8, rr * .6, rr * .9)))
        def barva(V):  # smetanová, místy růžová zavařenina
            w = np.sin(16 * V[:, 0] + 3 * np.sin(11 * V[:, 2] + ph[0]) + ph[2]) * np.sin(13 * V[:, 2] + 4 * V[:, 0] + ph[1]); p = sm(.5, 1., w)[:, None] * .6; c1, c2 = lin('#fff8ec'), lin('#ff6d9c'); return c1 * (1 - p) + c2 * p
        o = G.mesh(cream, 'slehacka', slehacka(), 3, barva); o.parent = n
        def on(px, pz, up=0.): return .015 - .275 * math.sqrt(max(.05, 1 - (px / .3) ** 2 - ((pz - .385) / .3) ** 2)) - up
        g2 = Grid((-.5, -.5, -.05), (.5, .1, .8), .0045); kr = g2.far()
        for an, fr_, rr, ro in crumbs:
            v = R0 * fr_ * (.6 + .4 * grow); px, pz = cx + math.cos(an) * v, cz + math.sin(an) * v - .015 * sm(.4, 2, t); kr = np.minimum(kr, g2.box((px, on(px, pz, .044), pz), (rr, rr * .7, rr * .8), .006, rot(*ro)) + .002 * np.sin(150 * g2.x) * np.sin(140 * g2.z))
        c = g2.mesh(kr, 'drobky', mat('#c98a45', 'plst'), 1); c.parent = n
        if k != 1:  # třešnička, která se pomalu sveze
            px, pz = cx + .07, cz + .055 - .05 * float(sm(.35, 2.2, t)); py = on(px, pz, .062); ch = g2.mesh(g2.ell((px, py, pz), .036), 'tresen', mat('#c4001c', 'lak'), 1); ch.parent = n
            st = g2.mesh(g2.path([(px, py - .01, pz + .03), (px + .012, py - .02, pz + .07), (px + .04, py - .02, pz + .1)], .0055, .003), 'stopka', mat('#3c7a2a', 'plast'), 1); st.parent = n
        # hlava jen chytá stín, ať šlehačka na obličeji sedí
        hd = Grid((-.4, -.4, -.05), (.4, .4, .8), .012); hh = hd.mesh(smin(hd.ell((0, .015, .385), (.283, .273, .283)), hd.ell((0, -.045, .19), (.213, .203, .168)), .13), 'hlava', mat('#cccccc', 'plast'), 1); hh.parent = n; hh.is_shadow_catcher = True
        r_ = s.render; r_.use_border = r_.use_crop_to_border = True; r_.border_min_x, r_.border_max_x = 84 / W, 364 / W; r_.border_max_y, r_.border_min_y = 1 - 180 / H, 1 - 500 / H
        foto.render(f); print('STRIK', k, i, flush=True)

if what == 'let':
    for i in only or range(10):
        f = f'{out}/let-{i:02d}.png'
        if os.path.exists(f): continue
        s = foto.scene(260, 260, 48); foto.lights(0.); foto.camera((0, 0), .74); G = Grid((-.34, -.34, -.12), (.34, .34, .3), .0048); rr = np.sqrt(G.x ** 2 + G.y ** 2); a = np.arctan2(G.y, G.x); obj = []
        tin = np.maximum(np.maximum(rr - (.215 + .45 * (G.z + .06)), -.07 - G.z), G.z - .035); inn = np.maximum(rr - (.205 + .45 * (G.z + .06)), -.058 - G.z); tin = np.maximum(tin, -inn); lip = np.sqrt((rr - .262 - .004 * np.sin(36 * a)) ** 2 + (G.z - .035) ** 2) - .011; tin = smin(tin, lip, .012)
        obj.append(G.mesh(tin, 'forma', mat('#c9d2d8', 'kov'), 1))
        if i < 9:
            crust = np.sqrt((rr - .238) ** 2 + (G.z - .045) ** 2) - (.026 + .006 * np.sin(24 * a)); obj.append(G.mesh(crust, 'korpus', mat('#cf9450', 'plst'), 1))
            c = np.maximum(G.ell((0, 0, .03), (.235, .235, .1)), .0 - G.z)
            for q in range(9): an = q / 9 * 6.2832; px, py = .165 * math.cos(an), .165 * math.sin(an); c = smin(c, G.ell((px, py, .085), (.058, .058, .05)), .02); c = smin(c, G.ell((px, py, .13), (.032, .032, .032)), .02)
            c = smin(c, G.ell((0, 0, .13), (.085, .085, .055)), .03); c = smin(c, G.ell((0, 0, .18), (.05, .05, .035)), .02); c = c + .004 * np.sin(9 * a + 60 * G.z)
            def barva(V): r = np.hypot(V[:, 0], V[:, 1]); p = (sm(.07, .1, r) * (1 - sm(.115, .135, r)) * (V[:, 2] < .14))[:, None] * .85; return lin('#fff8ec') * (1 - p) + lin('#ff6d9c') * p
            obj.append(G.mesh(c, 'slehacka', slehacka(), 2, barva)); obj.append(G.mesh(G.ell((0, 0, .232), .038), 'tresen', mat('#c4001c', 'lak'), 1)); obj.append(G.mesh(G.path([(0, 0, .262), (.01, 0, .285), (.03, 0, .298)], .006), 'stopka', mat('#3c7a2a', 'plast'), 1))
        piv = bpy.data.objects.new('osa', None); bpy.context.collection.objects.link(piv)
        for o in obj: o.parent = piv; o.location = (0, 0, -.05)
        u = min(i, 8) / 8; piv.rotation_euler = (math.radians(32 - 122 * u), math.radians(14 * math.sin(u * math.pi)), .3 * u)   # nejdřív je vidět šlehačka, na konci dno formy
        foto.render(f); print('LET', i, flush=True)
