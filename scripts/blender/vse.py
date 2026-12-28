"""python3 vse.py <složka> <postava,postava…> [rychle]: vykreslí všechny pózy. Hotové snímky přeskočí."""
import sys, os, json, time, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, foto, figury, pozy
from bpy_extras.object_utils import world_to_camera_view
out, kinds, only = sys.argv[1], [x if x == 'host' else int(x) for x in sys.argv[2].split(',')], [int(x) for x in sys.argv[3].split(',')] if len(sys.argv) > 3 else None
os.makedirs(out, exist_ok=True)
CELL = {'s': (448, 704, 2.62, 1.235), 'host': (600, 900, 2.36, 1.12)}
for k in kinds:
    h = k == 'host'; w, hh, span, mid = CELL['host' if h else 's']; P = pozy.MODERATOR if h else pozy.SOUTEZICI; s = foto.scene(w, hh, 28); figury._c.clear(); heads = {}
    foto.lights(1.35 if h else 1.2); cam = foto.camera((0, mid), span); keep = set(bpy.data.objects); boxes = {}
    for i, p in enumerate(P):
        if only and i not in only: continue
        f = f'{out}/{k}-{i:02d}'; states = pozy.vyraz(i) if h else (p.get('face', 'ok'),); t = time.time()
        if all(os.path.exists(f'{f}-{j}.png') for j in range(len(states))): continue
        for o in list(bpy.data.objects):
            if o not in keep and not any(o in l for l in heads.values()): bpy.data.objects.remove(o)
        root = figury.build(k, dict(p, face=states[0]), heads); neck = bpy.data.objects[root['krk']]; s.render.use_border = False; foto.render(f'{f}-0.png')
        if h:  # u moderátora se pro pohyb pusy přikreslí jen výřez hlavy
            bpy.context.view_layer.update(); from mathutils import Vector
            c = world_to_camera_view(s, cam, neck.matrix_world @ Vector((0, -.2, .3))); r = s.render; r.use_border = True; r.use_crop_to_border = True
            x0, y1 = round(c.x * w) - 88, round((1 - c.y) * hh) - 88; r.border_min_x, r.border_max_x = x0 / w, (x0 + 176) / w; r.border_max_y, r.border_min_y = 1 - y1 / hh, 1 - (y1 + 176) / hh
            for j, e in enumerate(states[1:], 1):
                key = (e, p.get('gaze', (0, 0)))
                if key not in heads: heads[key] = [o for o in figury._c[k]['face'](neck, *key) if o]
                for kk, l in heads.items():
                    for o in l: o.hide_render = kk != key; o.parent = neck if kk == key else None
                foto.render(f'{f}-{j}.png')
            json.dump([x0, y1, 176], open(f'{f}.json', 'w')); r.use_border = False
        print('SNIMEK', k, i, round(time.time() - t, 1), flush=True)
    print('HOTOVO', k, flush=True)
