"""Plynulé pohyby: python3 pohyb.py <složka> <co> [první] [krok]
co = hlava | telo | ruka-<klip> | radost-<postava> | oslava-<postava>-<styl> | bum-<postava>. Moderátorka: KDO=hostka. Moderátor je rozložený na nehybné tělo, hlavu a ruce, které hra skládá na sebe."""
import sys, os, math, time, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, bpy, foto, figury, hlina, pozy
from pozy import R
out, what = sys.argv[1], sys.argv[2]; first, step = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (0, 1); os.makedirs(out, exist_ok=True)
sm = lambda t: t * t * (3 - 2 * t)
def mezi(klice, t):
    """Plynulý průchod klíčovými pózami: seznam (čas, vektor)."""
    ts = [k[0] for k in klice]; P = np.array([k[1] for k in klice], float); i = min(max(np.searchsorted(ts, t, 'right') - 1, 0), len(ts) - 2); h = ts[i + 1] - ts[i]; u = (t - ts[i]) / h
    m = lambda j: np.zeros(P.shape[1]) if j in (0, len(ts) - 1) else (P[j + 1] - P[j - 1]) / (ts[j + 1] - ts[j - 1]) * .8
    return (2*u**3-3*u**2+1) * P[i] + (u**3-2*u**2+u) * h * m(i) + (-2*u**3+3*u**2) * P[i+1] + (u**3-u**2) * h * m(i + 1)
# bod ruky (3), směr prstů (3), směr dlaně (3)
KL = (.27, -.2, .14, -.1, -1, -.1, -.6, 0, -.8)                                  # levá v klidu
KP = (-.19, -.29, .2, .12, -1, .35, .2, .3, 1)                                   # pravá s kartičkami
def L_(v, k='open'): return R(tuple(v[:3]), tuple(v[3:6]), tuple(v[6:9]), k, (.75, .32, -.8))
def P_(v): return R(tuple(v[:3]), tuple(v[3:6]), tuple(v[6:9]), 'grip', (-.8, .32, -.75))
KLIPY = {  # jméno: (počet snímků, která ruka, klíče)
    'nabidka': (34, 'L', [(0, KL), (.28, (.38, -.3, .36, .15, -.85, .5, -.4, -.3, .9)), (.5, (.44, -.28, .4, .4, -.8, .5, -.3, -.4, .9)), (.72, (.36, -.3, .34, .1, -.9, .4, -.4, -.3, .9)), (1, KL)]),
    'rytmus': (38, 'L', [(0, KL), (.2, (.27, -.32, .44, -.1, -.8, .6, -.8, -.2, .3)), (.34, (.29, -.33, .31, -.05, -1, .15, -.8, -.2, .3)), (.48, (.29, -.32, .46, -.05, -.8, .6, -.8, -.2, .3)), (.64, (.31, -.33, .32, 0, -1, .15, -.8, -.2, .3)), (.8, (.28, -.3, .36, -.05, -.9, .35, -.8, -.1, .1)), (1, KL)]),
    'pozor': (34, 'L', [(0, KL), (.3, (.3, -.27, .56, .05, -.3, 1, .3, -.9, .1)), (.46, (.33, -.27, .58, .22, -.3, 1, .3, -.9, .1)), (.6, (.27, -.27, .58, -.1, -.3, 1, .3, -.9, .1)), (.74, (.31, -.27, .57, .08, -.3, 1, .3, -.9, .1)), (1, KL)]),
    'jasot': (36, 'L', [(0, KL), (.26, (.46, -.2, .66, .25, -.35, 1, -.3, -1, .2)), (.42, (.51, -.2, .72, .5, -.35, 1, -.3, -1, .2)), (.56, (.45, -.2, .75, .15, -.35, 1, -.3, -1, .2)), (.7, (.51, -.2, .7, .5, -.35, 1, -.3, -1, .2)), (1, KL)]),
    'karty': (36, 'P', [(0, KP), (.26, (-.45, -.2, .66, -.2, -.35, 1, .3, -1, .2)), (.42, (-.5, -.2, .73, -.45, -.35, 1, .3, -1, .2)), (.56, (-.44, -.2, .75, -.1, -.35, 1, .3, -1, .2)), (.7, (-.5, -.2, .7, -.45, -.35, 1, .3, -1, .2)), (1, KP)]),
    'kyv': (24, 'P', [(0, KP), (.35, (-.17, -.33, .29, .14, -1, .5, .2, .3, 1)), (.55, (-.18, -.33, .24, .14, -1, .4, .2, .3, 1)), (1, KP)]),
    # mává na pozdrav; pokrčí rameny (obě ruce naráz); kartičkami ukáže na soutěžící; čte otázku z kartiček
    'mava': (38, 'L', [(0, KL), (.22, (.4, -.2, .7, .1, -.3, 1, -.1, -1, .1)), (.34, (.46, -.2, .72, .55, -.3, 1, -.1, -1, .1)), (.46, (.38, -.2, .72, -.2, -.3, 1, -.1, -1, .1)), (.58, (.46, -.2, .72, .55, -.3, 1, -.1, -1, .1)), (.7, (.39, -.2, .71, -.1, -.3, 1, -.1, -1, .1)), (1, KL)]),
    'pokrc': (34, 'L', [(0, KL), (.3, (.42, -.24, .42, .55, -.75, .45, -.15, -.2, 1)), (.45, (.45, -.23, .47, .7, -.6, .45, -.1, -.2, 1)), (.68, (.43, -.24, .43, .6, -.7, .42, -.15, -.2, 1)), (1, KL)]),
    'pokrcp': (34, 'P', [(0, KP), (.3, (-.42, -.24, .42, -.5, -.75, .45, .2, -.2, 1)), (.45, (-.45, -.23, .47, -.65, -.6, .45, .15, -.2, 1)), (.68, (-.43, -.24, .43, -.55, -.7, .42, .2, -.2, 1)), (1, KP)]),
    'ukazp': (36, 'P', [(0, KP), (.28, (-.44, -.3, .46, -.7, -.75, .35, .2, -.4, .9)), (.42, (-.5, -.27, .5, -.95, -.5, .3, .2, -.4, .9)), (.66, (-.48, -.28, .47, -.85, -.6, .25, .2, -.4, .9)), (1, KP)]),
    'cte': (44, 'P', [(0, KP), (.2, (-.19, -.34, .37, .22, -.75, .75, .2, .75, .8)), (.45, (-.18, -.34, .35, .22, -.78, .7, .2, .75, .8)), (.75, (-.19, -.34, .38, .22, -.75, .75, .2, .75, .8)), (1, KP)]),
}
UHLY = [(-13 + 26 * i / 10) for i in range(11)]; VYRAZY = ('ok', 'pul', 'dokoran', 'o', 'mrk', 'usmev', 'radost', 'sok')
def uklid(keep, heads):
    for o in list(bpy.data.objects):
        if o not in keep and not any(o in l for l in heads.values()): bpy.data.objects.remove(o)
OSLAVY = ('tlesk', 'jo', 'vlna', 'kure', 'disko')
def oslava(styl, i, N):
    """Jedna smyčka oslavy: začátek navazuje na konec."""
    a = 2 * math.pi * i / N; s1, c1, s2, c2 = math.sin(a), math.cos(a), math.sin(2 * a), math.cos(2 * a); d = .5 - .5 * c2; f = 'radost'
    if styl == 'tlesk':  # tleská před sebou, dvakrát za smyčku a pokaždé na druhé straně
        o = (.5 + .5 * c2) ** .8; x = .06 * s1; h = lambda sd: R((x + sd * (.03 + .3 * o), -.4 + .12 * o, .43 + .1 * o), (sd * .35 * o, -.55, 1), (-sd, -.2, 0), 'open', (sd, .2, -.6))
        return dict(R=h(-1), L=h(1), head=(-.05 + .08 * d, .14 * s1, .07 * s1), lean=(-.04 + .05 * d, .05 * s1), squat=.06 * d, spread=.045, face=f)
    if styl == 'jo':  # jedna pěst dvakrát za sebou stáhne „jo!“ dolů, druhá drží u těla
        u = .5 + .5 * c2; return dict(R=R((-.32 - .02 * u, -.24 + .08 * u, .42 + .44 * u), (-.05, -.35 * (1 - u) - .1, 1), (.5, -.8, 0), 'fist', (-1, .25, -.8)), L=R((.27, -.27, .33 + .03 * d), (-.45, -1, .35), (-.6, 0, -.8), 'fist', (.9, .4, -.6)), head=(-.09 + .17 * d, -.1 + .05 * s1, .05), lean=(-.05 + .11 * d, -.035 + .03 * s1), squat=.07 * d, spread=.055, face=f)
    if styl == 'vlna':  # obě ruce mávají společně ze strany na stranu jako na koncertě
        h = lambda sd: R((sd * .4 + .09 * s1, -.2, .8 + .1 * sd * s1), (.6 * s1 + sd * .2, -.2, 1), (0, -1, 0), 'open', (sd, .1, -.4))
        return dict(R=h(-1), L=h(1), head=(-.05, .1 * s1, .15 * s1), lean=(-.03, .12 * s1), squat=.055 * d, spread=.05, face=f)
    if styl == 'kure':  # ptačí taneček: ruce v podpaží a mává lokty
        w = .5 + .5 * c2; h = lambda sd: R((sd * (.17 + .015 * w), -.23, .5 + .02 * w), (-sd, -.45, .1 - .25 * w), (0, .5, -1), 'fist', (sd * 1, .1, -.95 + 1.45 * w))
        return dict(R=h(-1), L=h(1), head=(-.02 + .09 * d, .22 * s1, .08 * s1), lean=(.02 + .02 * d, .045 * s1), squat=.085 * d, spread=.07, face=f)
    # disko: pravá ukazuje nahoru do strany a dolů přes tělo, levá je v bok
    u = .5 + .5 * c1; return dict(R=R((-.44 * u + .08 * (1 - u), -.2 - .25 * (1 - u), .87 * u + .31 * (1 - u)), (-.6 * u + .55 * (1 - u), -.2 - .5 * (1 - u), 1.1 * u - .75 * (1 - u)), (.3, -1, .1), 'point', (-1, .2, -.4)), L=R((.25, -.12, .16), (-1, -.4, -.3), (0, .3, -1), 'rest', (1, .3, -.1)), head=(-.09 * u + .04 * (1 - u), -.2 * u + .16 * (1 - u), .06 * c1), lean=(-.02, -.075 * c1), squat=.05 * d, spread=.06, face=f)
if what.startswith('oslava-'):
    _, k, styl = what.split('-'); k = int(k); q = int(os.environ.get('NAHLED', 0)); s = foto.scene(*((224, 352, 5) if q else (448, 704, 10))); foto.lights(1.2); foto.camera((0, 1.235), 2.62); keep = set(bpy.data.objects); heads = {}; N = 14
    for i in range(first, N, step):
        f = f'{out}/{what}-{i:02d}.png'
        if os.path.exists(f): continue
        t = time.time(); uklid(keep, heads); figury.build(k, oslava(styl, i, N), heads); foto.render(f); print('OSLAVA', k, styl, i, round(time.time() - t, 1), flush=True)
    sys.exit()
# Co komu výbuch sundá z hlavy a komu se naježí vlasy.
KLOBOUK = {1: 'koruna obruc cepice kameny kulicky', 4: 'klobouk stuha', 5: 'klobouk stuha spona', 7: 'satek lem uzel', 8: 'prilba pasek stit hvezda reminek', 9: 'cepice', 11: 'klobouk pasek hvezda', 12: 'korunka kameny', 13: 'prilba obruc nyty rohy objimky', 15: 'klobouk stuha kytka stred', 19: 'cepice pasek ksilt odznak hvezda'}
JEZEK = ('vlasy', 'ofina', 'kudrny')
_saze = {}
def saze(o, sila):
    """Začerní materiál od kouře. Místy prosvítá původní barva."""
    if o.get('saze') or not o.data.materials: return
    m0 = o.data.materials[0]; key = (m0.name, sila)
    if key not in _saze:
        m = m0.copy(); n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']; inp = b.inputs['Base Color']; t = n.new('ShaderNodeTexCoord'); x = n.new('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = 4.6; x.inputs['Detail'].default_value = 7; x.inputs['Roughness'].default_value = .62; l.new(t.outputs['Object'], x.inputs['Vector'])
        r = n.new('ShaderNodeValToRGB'); l.new(x.outputs[0], r.inputs[0]); e = r.color_ramp.elements; e[0].position, e[1].position = .505, .6; e[0].color = (0, 0, 0, 1); e[1].color = (sila,) * 3 + (1,)   # jen šmouhy, mezi nimi zůstává původní barva
        mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; l.new(r.outputs[0], mx.inputs[0]); src = inp.links[0].from_socket if inp.links else None
        if src: l.new(src, mx.inputs[6])
        else: mx.inputs[6].default_value = inp.default_value
        mx.inputs[7].default_value = (.02, .02, .022, 1); l.new(mx.outputs[2], inp); b.inputs['Metallic'].default_value *= .3; b.inputs['Roughness'].default_value = max(.6, b.inputs['Roughness'].default_value); _saze[key] = m
    o.data.materials[0] = _saze[key]; o['saze'] = 1
def vybuch(i):
    """Snímky 0 až 3: leknutí. Snímky 4 až 13: omámené pohupování, které se opakuje."""
    if i < 4:
        u = (1, .92, .7, .4)[i]; h = lambda sd: R((sd * (.3 + .14 * u), -.16, .12 + .62 * u), (sd * .5, -.25, 1.4 * u - .5), (0, -1, .1), 'open', (sd, .2, -.5))
        return dict(R=h(-1), L=h(1), head=(-.14 * u, 0, 0), lean=(-.1 * u, 0), spread=.05, squat=.02, face='sok')
    a = 2 * math.pi * (i - 4) / 10; s, c = math.sin(a), math.cos(a); h = lambda sd: R((sd * .3, -.15 - .02 * c, .06), (sd * .12, -.3, -1), (-sd, 0, 0), 'rest')
    return dict(R=h(-1), L=h(1), head=(.06 + .03 * c, .12 * s, .15 * s), lean=(.05, .07 * s), spread=.05, squat=.03 + .015 * c, face='mrk' if i in (8, 9) else 'sok' if i < 8 else 'smutek')
if what.startswith('bum-'):
    k = int(what[4:]); q = int(os.environ.get('NAHLED', 0)); s = foto.scene(*((224, 352, 5) if q else (448, 704, 10))); foto.lights(1.2); foto.camera((0, 1.235), 2.62); keep = set(bpy.data.objects); heads = {}; N = 14; pryc = KLOBOUK.get(k, '').split(); jm = lambda o: o.name.split('.')[0]
    f = f'{out}/klobouk-{k}.png'
    if pryc and not os.path.exists(f):  # samotný klobouk v klidové póze, ve hře odletí zvlášť
        figury.build(k, dict(R=pozy.rest(-1), L=pozy.rest(1), face='sok'), heads)
        for o in bpy.data.objects:
            if o.type == 'MESH': o.hide_render = not (jm(o) in pryc and any(o in l for l in heads.values()))
        foto.render(f)
        for o in bpy.data.objects:
            if o.type == 'MESH': o.hide_render = False
    for i in range(first, N, step):
        f = f'{out}/{what}-{i:02d}.png'
        if os.path.exists(f): continue
        t = time.time(); uklid(keep, heads); figury.build(k, vybuch(i), heads); hl = [o for l in heads.values() for o in l]
        for o in [o for o in bpy.data.objects if o.type == 'MESH' and o not in keep]:
            j = jm(o)
            if o in hl:
                if j in pryc: o.hide_render = True; continue
                if j in JEZEK and k in (3, 10, 12, 15) and not o.get('jezek'): o['jezek'] = 1; o.scale = (1.13, 1.1, 1.16); o.location.z = -.045
                if j == 'Sphere' or j in ('zub', 'zuby', 'pusa', 'jazyk') or o.data.materials[0].name.startswith(('sviti', 'zar')): continue
                saze(o, .9)
            else: saze(o, .85 if j == 'ruka' else .7)
        foto.render(f); print('BUM', k, i, round(time.time() - t, 1), flush=True)
    sys.exit()
if what.startswith('radost-'):
    k = int(what[7:]); s = foto.scene(448, 704, 22); foto.lights(1.2); foto.camera((0, 1.235), 2.62); keep = set(bpy.data.objects); heads = {}; N = 14
    for i in range(first, N, step):
        f = f'{out}/{what}-{i:02d}.png'
        if os.path.exists(f): continue
        t = time.time(); a = 2 * math.pi * i / N; d = .5 - .5 * math.cos(2 * a); sway = math.sin(a)           # dva dřepy na jedno zhoupnutí ze strany na stranu
        r, l = .5 + .5 * math.sin(a + .5), .5 - .5 * math.sin(a + .5)                                             # ruce se střídají jako při „jo!“
        up = lambda sd, q: R((sd * (.33 + .05 * (1 - q)), -.16 + .08 * q, .58 + .33 * q), (sd * .12, -.12 - .25 * (1 - q), 1), (sd * -.3, -1, 0), 'fist', (sd * 1, .1, -.35))
        p = dict(R=up(-1, r), L=up(1, l), head=(-.06 + .07 * d, .1 * sway, .07 * sway), lean=(-.03 + .05 * d, .075 * sway), squat=.075 * d, spread=.045, face='radost')
        uklid(keep, heads); figury.build(k, p, heads); foto.render(f); print('RADOST', k, i, round(time.time() - t, 1), flush=True)
    sys.exit()
WHO = os.environ.get('KDO', 'host')  # host = moderátor, hostka = moderátorka
W, H, SP, MID = 600, 900, 2.36, 1.12; s = foto.scene(W, H, 24); foto.lights(1.35); cam = foto.camera((0, MID), SP); keep = set(bpy.data.objects); heads = {}
from bpy_extras.object_utils import world_to_camera_view; from mathutils import Vector
def pix(p): c = world_to_camera_view(s, cam, Vector(p)); return c.x * W, (1 - c.y) * H
def okno(x0, y0, w, h): r = s.render; r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0 / W, (x0 + w) / W, 1 - (y0 + h) / H, 1 - y0 / H
KLID = dict(R=P_(KP), L=L_(KL, 'open'), spread=.03, face='ok')
if what == 'telo':
    root = figury.build(WHO, KLID, heads); [setattr(o, 'hide_render', True) for l in heads.values() for o in l]; foto.render(f'{out}/telo.png')
elif what == 'hlava':
    root = figury.build(WHO, KLID, heads); neck = bpy.data.objects[root['krk']]; bpy.context.view_layer.update(); piv = pix(neck.matrix_world.translation); x0, y0 = round(piv[0]) - 120, round(piv[1]) - 262; okno(x0, y0, 240, 300)
    json.dump(dict(hlava=[x0, y0, 240, 300], krk=[piv[0], piv[1]]), open(f'{out}/hlava.json', 'w')); own = {o for l in heads.values() for o in l}
    for o in bpy.data.objects:
        if o.type == 'MESH' and o not in own: o.hide_render = True
    for o in bpy.data.objects:  # zadní světla na lesklé tváři dělala ostré bílé skvrny
        if o.type == 'LIGHT' and o.location.y > 0: o.data.energy *= .4; o.data.size = 2.4
    hlina._mats[('#f0b088', 'kuze', True)].node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .6
    for j, e in enumerate(VYRAZY):
        key = (e, (0, 0))
        if key not in heads: heads[key] = [o for o in figury._c[WHO]['face'](neck, *key) if o]
        for kk, l in heads.items():
            for o in l: o.hide_render = kk != key; o.parent = neck if kk == key else None
        for i, u in enumerate(UHLY):
            f = f'{out}/hlava-{j}-{i:02d}.png'
            if os.path.exists(f): continue
            neck.rotation_euler = (.015, 0, math.radians(u)); foto.render(f)
        print('HLAVA', e, flush=True)
else:
    name = what[5:]; N, side, keys = KLIPY[name]; fr = [mezi(keys, i / (N - 1)) for i in range(N)]
    box = (330, 100, 270, 570) if side == 'L' else (0, 100, 330 if WHO == 'hostka' else 270, 570)      # u všech klipů stejné, tělo má na tom místě díru
    okno(*box); json.dump(dict(okno=box, n=N, ruka=side), open(f'{out}/{what}.json', 'w'))
    for i in range(first, N, step):
        f = f'{out}/{what}-{i:02d}.png'
        if os.path.exists(f): continue
        t = time.time(); uklid(keep, heads); figury.build(WHO, dict(KLID, **{'L': L_(fr[i], 'point' if name == 'pozor' and .12 < i / N < .9 else 'open')} if side == 'L' else dict(R=P_(fr[i]))), heads); [setattr(o, 'hide_render', True) for l in heads.values() for o in l]; foto.render(f); print('RUKA', name, i, round(time.time() - t, 1), flush=True)
