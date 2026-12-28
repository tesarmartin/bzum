"""python3 rekvizity.py <složka>: pultík (zhasnutý a rozsvícený), bomba (studená a rozžhavená), tři stupně vítězů."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, bpy, foto, hlina
from hlina import Grid, rot, smin, smax, mat
out = sys.argv[1]; os.makedirs(out, exist_ok=True); A = np.array
def pult(lit):
    G = Grid((-.52, -.3, -.01), (.52, .3, 1.0), .0058); m = mat('#39454d', 'kov'); d = mat('#0c171e', 'lak')
    G.mesh(smin(G.cyl((0, .03, .02), .21, .02, .012), G.cyl((0, .03, .3), .036, .3, .01, r2=.028), .05), 'noha', m, 1); R = rot(.16, 0, 0)
    G.mesh(G.box((0, 0, .6), (.475, .035, .205), .03, R), 'cedule', d, 1); fr = np.maximum(G.box((0, -.004, .6), (.482, .04, .212), .034, R), -G.box((0, -.03, .6), (.456, .09, .186), .024, R)); G.mesh(fr, 'ram', mat('#ffffff' if lit else '#7e98a5', 'sviti' if lit else 'kov'), 1)
    G.mesh(G.box((0, .1, .815), (.27, .13, .026), .02), 'deska', m, 1); G.mesh(G.cyl((0, .09, .85), .135, .016, .008), 'podstavec', mat('#dfe6ea', 'kov'), 1); k = .55 if lit else 1
    dome = np.maximum(G.ell((0, .09, .858), (.112, .112, .1 * k)), .858 - G.z); G.mesh(dome, 'bzucak', mat('#ffa000' if lit else '#d3121e', 'zar' if lit else 'lak'), 1)
def bomba(hot):
    G = Grid((-.36, -.33, -.32), (.42, .33, .55), .005); s = G.mesh(G.ell((0, 0, 0), .27), 'koule', mat('#8a0f04' if hot else '#15181d', 'lak'), 1); G.mesh(G.cyl((0, 0, .275), .092, .045, .014), 'hrdlo', mat('#4b555c', 'kov'), 1); z = G.path([(0, 0, .3), (.02, 0, .39), (.1, .0, .44), (.2, 0, .42)], .019, .01) + .003 * np.sin(G.x * 190 + G.z * 190); G.mesh(z, 'doutnak', mat('#c9a469', 'latka'), 1); G.mesh(G.ell((.225, 0, .42), .034), 'jiskra', mat('#fff2b0', 'sviti'))
    if hot: b = s.data.materials[0].node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = (1, .12, .02, 1); b.inputs['Emission Strength'].default_value = .28
def stupen(c, h):
    G = Grid((-.72, -.62, -.01), (.72, .62, h + .04), .01); G.mesh(G.box((0, 0, h / 2), (.66, .55, h / 2), .035), 'kvadr', mat(c, 'lak'), 1); G.mesh(G.box((0, 0, h - .012), (.685, .575, .028), .02), 'deska', mat('#f4f7f8', 'lak'), 1); G.mesh(np.maximum(G.box((0, -.55, h * .5), (.6, .012, h * .5 - .1), .02), -9.), 'panel', mat('#10181e', 'lak'), 1) if False else None
def shot(name, w, h, mid, span, f, *a):
    s = foto.scene(w, h, 40); f(*a); foto.lights(mid); foto.camera((0, mid), span); foto.render(f'{out}/{name}.png'); print('REKVIZITA', name, flush=True)
shot('pult', 340, 340, .47, 1.06, pult, False); shot('pult-sviti', 340, 340, .47, 1.06, pult, True); shot('bomba', 300, 300, .1, .94, bomba, False); shot('bomba-zhava', 300, 300, .1, .94, bomba, True)
for n, c, h in ((1, '#d99a12', 1.5), (2, '#aeb9c0', 1.02), (3, '#b96d35', .7)): shot(f'stupen-{n}', 420, 480, .77, 1.74, stupen, c, h)
