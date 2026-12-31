"""Soutěžící jako loutka: python3 loutka.py <složka> <postava,…>. Zvlášť hlava (7 natočení × 6 výrazů), tělo bez hlavy (16 póz)
a ruce, které jsou v dané póze před obličejem. Hra je skládá na sebe a hlavou hýbe plynule. NAHLED=1 kreslí rychle a nahrubo."""
import sys, os, math, time, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, foto, figury, pozy
from pozy import R, rest, chin, SOUTEZICI as S
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector
out = sys.argv[1]; os.makedirs(out, exist_ok=True); q = int(os.environ.get('NAHLED', 0)); W, H, N = (224, 352, 6) if q else (448, 704, 12)
UHLY = [-24, -16, -8, 0, 8, 16, 24]
# výraz, kam koukají oči, předklon hlavy
VYRAZY = [('ok', (0, .02), 0.), ('mrk', (0, .02), 0.), ('usmev', (0, 0), -.02), ('smutek', (0, .16), .1), ('sok', (0, .2), .03), ('ok', (-.12, -.24), -.04)]
bez = lambda p: {k: v for k, v in p.items() if k not in ('head', 'gaze', 'face')}
stul = R((.02, -.25, .2), (-1, -.3, .1), (0, .2, -1), 'rest')
prst = lambda dz, dx=0.: dict(R=R((-.075 + dx, -.3, .5 + dz), (.25, .12, 1), (.6, .8, -.1), 'fist', (-.5, -.3, -1)), L=stul, lean=(.03, -.015))
mne = lambda a: dict(R=R((-.055 + .03 * a, -.31, .32 + .02 * a), (.75, -.6, .3), (.3, .1, -1), 'rest'), L=R((.065 + .03 * a, -.31, .32 - .02 * a), (-.75, -.6, .3), (-.3, .1, -1), 'rest'), lean=(.07, 0))
mava = lambda a: dict(R=R((-.4 - .07 * a, -.2, .74), (-.45 * a - .15, -.2, 1), (0, -1, 0), 'open', (-1, .1, -.4)), L=rest(1), lean=(-.02, .02))
POZY = [
    dict(R=rest(-1), L=rest(1)),                                                                     # 0 klid
    dict(R=rest(-1, -.03, .015), L=R((.25, -.12, .16), (-1, -.4, -.3), (0, .3, -1), 'rest', (1, .3, -.1)), lean=(0, .03)),   # 1 ruka v bok
    prst(0), prst(.02), prst(.0, .012),                                                              # 2–4 přemýšlí, ťuká si na bradu
    bez(S[5]), dict(R=R((-.08, -.42, .56), (.1, -1, .1), (0, -.3, -1), 'flat', (-.8, .2, -.3)), L=rest(1), lean=(.03, 0)), bez(S[6]),   # 5–7 nápřah, výpad, stisk
    bez(S[11]), bez(S[12]),                                                                          # 8–9 svěšené ruce
    bez(S[13]), dict(R=R((-.27, -.23, .57), (.25, -.1, 1), (.3, -1, .1), 'open', (-1, .1, -.6)), L=R((.27, -.23, .57), (-.25, -.1, 1), (-.3, -1, .1), 'open', (1, .1, -.6)), lean=(-.06, 0), squat=.045),   # 10–11 děs
    mne(1), mne(-1),                                                                                 # 12–13 mne si ruce
    mava(-1), mava(1),                                                                               # 14–15 mává
]
for k in (int(x) for x in sys.argv[2].split(',')):
    s = foto.scene(W, H, N); figury._c.clear(); foto.lights(1.2); cam = foto.camera((0, 1.235), 2.62); keep = set(bpy.data.objects); heads = {}; data = {}
    dist = (cam.location - Vector((0, 0, 1.1))).length; far = cam.data.clip_end
    pix = lambda p: (lambda c: (round(c.x * 448, 1), round((1 - c.y) * 704, 1)))(world_to_camera_view(s, cam, Vector(p)))
    def stage(p, e):
        hl = {o for l in heads.values() for o in l}
        for o in list(bpy.data.objects):
            if o not in keep and o not in hl: bpy.data.objects.remove(o)
        root = figury.build(k, dict(p, face=e[0], gaze=e[1], head=(e[2], 0, 0)), heads); bpy.context.view_layer.update(); return bpy.data.objects[root['krk']], {o for l in heads.values() for o in l}
    def see(hl, head):  # druhá půlka zůstává kvůli stínům a odrazům, jen ji nevidí kamera
        for o in bpy.data.objects:
            if o.type == 'MESH': o.visible_camera = (o in hl) == head
    t = time.time()
    for i, p in enumerate(POZY):
        f = f'{out}/{k}-telo-{i:02d}.png'; neck, hl = stage(p, VYRAZY[0]); data[i] = [*pix(neck.matrix_world.translation), round(math.degrees(p.get('lean', (0, 0))[1]), 2)]
        if os.path.exists(f): continue
        see(hl, False); foto.render(f)
        if i in (2, 3, 4, 10, 11):  # jen to, co je před obličejem: zbytek kamera odřízne
            cam.data.clip_end = dist - (.12 if i > 9 else .235); foto.render(f'{out}/{k}-pred-{i:02d}.png'); cam.data.clip_end = far
    print('TELO', k, round(time.time() - t, 1), flush=True); t = time.time()
    for j, e in enumerate(VYRAZY):
        if all(os.path.exists(f'{out}/{k}-hlava-{j}-{i}.png') for i in range(7)): continue
        neck, hl = stage(POZY[0], e); see(hl, True)
        for i, u in enumerate(UHLY):
            neck.rotation_euler = (e[2], 0, math.radians(u)); foto.render(f'{out}/{k}-hlava-{j}-{i}.png')
    json.dump(data, open(f'{out}/{k}.json', 'w')); print('HLAVA', k, round(time.time() - t, 1), flush=True)
