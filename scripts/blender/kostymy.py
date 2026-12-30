"""Kostýmy. Oblečení jsou slupky přesně podle těla, proto sedí v každé póze."""
import numpy as np
from hlina import rot, smin, smax, mat, lin

A = np.array
W, INK, RED, GOLD = '#eef0ee', '#15181c', '#c8141f', '#e8a92c'
def F(name):  # odložený import kvůli kruhu
    import figury; return getattr(figury, name)
def star(G, c, r, depth, R=None, y0=None):
    x, y, z = G.loc(c, R); a = np.arctan2(x, z); s = np.abs(((a / (2 * np.pi / 5)) % 1) - .5) * 2; q = np.sqrt(x * x + z * z) - r * (.42 + .58 * s ** 1.5); return np.maximum(q, np.abs(y) - depth)
def neckline(e, r=.088, y=.0): G = e['G']; return G.cap((0, .012 + y, .4), (0, .0, .66), r)
def cuffs(e, add, m, w=.03, puff=.012, at=0.):
    G = e['G']; d = G.far()
    for s, el, wr, dr, *_ in e['hands']: p = wr - dr * (w + at); d = np.minimum(d, G.cap(p - dr * w * .4, p + dr * w * .6, e['r'][2] + puff))
    add(d, m)
def front(G): return G.y - .02     # jen přední půlka

# ---------- hlavy ----------
def human(spec=None, extra=None, **o):
    def f(par, e, gaze): return F('head')(par, spec or {}, e, gaze, extra=extra, **o)
    return f
def strands(G, d, n=22, amp=.008): a = np.arctan2(G.x, G.y - .02); return d + amp * np.sin(a * n + 6 * np.sin(5 * G.z))
def cap_hair(G, base, thick=.028, line=.5, back=.12, side=.3):
    """Vlasy jako čepice: nad linií čela, vzadu až ke krku."""
    d = base - thick; hair = line + .55 * np.clip(G.y + .12, 0, .4) * -1.0; low = np.where(G.y < -.1, hair, np.where(G.y < .1, side + (hair - side) * np.clip((.02 - G.y) / .12, 0, 1), back)); return smax(d, -(G.z - low), .02)

def tash(G, base, c, w=.115, z=.215, r=.022, droop=.03, curl=.0):
    d = G.far()
    for s in (1, -1): d = np.minimum(d, G.path([(s * .012, -.31, z), (s * w * .55, -.3, z + .004), (s * w, -.262, z - droop), (s * (w + .02), -.25, z - droop + curl)], [r * .85, r, r * .6, r * .3], .012))
    return d

def astronaut():
    s = mat('#e4e8ea', 'latka'); o = mat('#f0641e', 'plast'); g = mat('#8f9aa1', 'kov')
    def dress(e, add):
        G, b = e['G'], e['body']; suit = b - .018; seam = G.far()
        for k, el, wr, dr, *_ in e['hands']: seam = np.minimum(seam, np.abs((G.x - el[0]) * dr[0] + (G.y - el[1]) * dr[1] + (G.z - el[2]) * dr[2] - .06) - .004)
        suit = suit + .012 * np.exp(-(np.maximum(seam, 0) / .012) ** 2) * (e['arms'] < e['core']); suit = suit + .006 * np.sin(G.z * 95) * np.exp(-((G.z - .02) / .05) ** 2)
        add(smax(suit, -(G.z + .1), .01), s)
        add(np.maximum(b - .03, np.abs(G.z - .02) - .022), o); cuffs(e, add, o, .02, .022)
        add(G.box((0, -.215, .24), (.125, .035, .085), .02), mat('#20588f', 'plast')); add(G.box((0, -.25, .2), (.085, .012, .016), .006), mat('#dbe9f5', 'plast'))
        for i, c in enumerate((RED, '#ffc21a', '#37c95a')): add(G.ell((-.07 + i * .07, -.25, .275), .02), mat(c, 'sviti'))
        add(G.box((0, .24, .25), (.19, .09, .23), .05), mat('#c3cace', 'plast')); add(G.path([(.12, -.2, .2), (.2, -.17, .12), (.24, .02, .1), (.17, .2, .14)], .016, .01), mat('#5c666c', 'plast'))
        add(G.tor((0, .0, .5), .17, .036, flat=.8), g); add(np.maximum(G.box((-.13, -.17, .37), (.045, .03, .03), .004, rot(0, 0, -.4)), b - .024), mat('#2a5fd0', 'latka'))
    def helmet(G, base, out):
        c = (0, .0, .33); x, y, z = G.loc(c); sph = G.ell(c, .425); op = np.sqrt(x * x + z * z * 1.0) - .285
        shell = np.maximum(np.maximum(sph, -(sph + .03)), -np.maximum(op, y + .05)); out.append(G.mesh(smax(shell, -(G.z + .06), .01), 'helma', mat('#eef1f2', 'lak'), 2))
        rim = smin(smax(np.abs(op) - .02, np.abs(sph + .004) - .024, .012), 9., 0); out.append(G.mesh(np.maximum(rim, y + .02), 'ram', o, 2))
        for k in (1, -1): out.append(G.mesh(G.cyl((k * .43, .02, .33), .085, .032, .012, rot(0, np.pi / 2, 0)), 'usi', g, 1))
        out.append(G.mesh(np.minimum(G.cap((.45, .02, .4), (.46, .02, .6), .009), 9.), 'ant', g)); out.append(G.mesh(G.ell((.46, .02, .62), .03), 'svetlo', mat('#ff3b30', 'sviti')))
        out.append(G.mesh(np.maximum(cap_hair(G, base, .02, .54), sph + .05), 'vlasy', mat('#6b4426', 'vlasy'), 1))
    return dict(dress=dress, face=human(extra=helmet, iris='#2f6ea5', brow='#5a3820'), hand_mat=o, hand_size=1.25, legs=s, shoe=o, boot=.16, sole='#33383c', fat=1.08)

def kral():
    velvet = mat('#8c0f20', 'vlna'); fur = mat('#efe9dd', 'kozich'); gold = mat(GOLD, 'kov')
    def dress(e, add):
        G, b = e['G'], e['body']; robe = smin(b - .022, smax(G.cyl((0, .02, -.12), .3, .26, .03, r2=.22, oval=.85), -(G.z + .3), .01), .08) + .007 * np.sin(np.arctan2(G.x, G.y) * 15) * np.clip(.2 - G.z, 0, .4) * 2.4
        open_ = np.abs(G.x) - (.055 + .06 * np.clip(.2 - G.z, 0, 1)); add(np.maximum(robe, -np.maximum(open_, G.y)), velvet)
        add(np.maximum(b - .008, front(G)), mat('#f0e4c8', 'latka')); add(np.maximum(robe - .018, np.maximum(np.abs(open_ - .02) - .028, G.y)), fur)
        add(np.maximum(robe - .02, np.abs(G.z + .27) - .035), fur); cuffs(e, add, fur, .035, .03)
        add(smax(smin(G.tor((0, .02, .47), .165, .075, flat=.85, oval=.95), G.ell((0, -.12, .4), (.15, .06, .07)), .05), -neckline(e, .09), .02), fur)
        sp = G.far()
        for i in range(15): a = i * 2.4; sp = np.minimum(sp, G.ell((np.sin(a) * .225, .02 - np.cos(a) * .215, .45 + .035 * np.sin(i * 5)), (.011, .013, .026)))
        add(sp, mat('#1c1512', 'plst')); chain = G.far(); pts = [(.16 * np.sin(t), -.2 - .035 * np.cos(t), .43 - .17 * np.cos(t)) for t in np.linspace(-1.35, 1.35, 13)]
        for p in pts: chain = np.minimum(chain, G.tor(p, .013, .0065, rot(np.pi / 2, 0, p[0] * 4)))
        add(chain, gold, 0); add(G.ell((0, -.255, .24), (.042, .016, .042)), gold); add(G.ell((0, -.268, .24), (.024, .013, .024)), mat('#1650d8', 'lak'))
    def crown(G, base, out):
        w = '#e6e0d4'; a = np.arctan2(G.x, -G.y)
        beard = smin(G.ell((0, -.14, .06), (.2, .16, .15)), G.ell((0, -.2, -.02), (.12, .1, .1)), .08); beard = smin(beard, smax(base - .03, np.maximum(G.z - .33, -(np.abs(G.x) - .19)), .02), .04)
        beard = smax(beard, -np.maximum(np.sqrt((G.x / .085) ** 2 + ((G.z - .155) / .036) ** 2) * .036 - .036, G.y), .012) + .011 * np.sin(G.x * 75 + 7 * np.sin(G.z * 22)) * np.exp(-np.maximum(G.z - .2, 0) * 9)
        out.append(G.mesh(beard, 'vousy', mat(w, 'vousy'), 1)); out.append(G.mesh(tash(G, base, w, .12, .212, .03, .022), 'knir', mat(w, 'vousy'), 1)); out.append(G.mesh(strands(G, cap_hair(G, base, .03, .53, .02), 30, .006), 'vlasy', mat(w, 'vousy'), 1))
        r = np.sqrt(G.x ** 2 + (G.y - .01) ** 2); rad = .272 + .12 * (G.z - .57); pt = .67 + .1 * np.abs(((a / (2 * np.pi) * 8) % 1) - .5) * 2
        out.append(G.mesh(smax(np.abs(r - rad) - .012, np.maximum(.56 - G.z, G.z - pt), .008), 'koruna', gold, 1)); band = np.minimum(G.tor((0, .01, .575), .275, .017), G.tor((0, .01, .635), .281, .009)); out.append(G.mesh(band, 'obruc', gold, 1))
        out.append(G.mesh(np.maximum(G.ell((0, .01, .6), (.262, .262, .15)), .56 - G.z), 'cepice', velvet, 1))
        for q, col in ((0, RED), (1, '#1650d8'), (2, '#12934a')):
            d = G.far()
            for i in range(q, 9, 3): t = i / 9 * 2 * np.pi; d = np.minimum(d, G.ell((np.sin(t) * .288, .01 - np.cos(t) * .288, .605), .0215))
            out.append(G.mesh(d, 'kameny', mat(col, 'lak')))
        d = G.far()
        for i in range(8): t = (i + .5) / 8 * 2 * np.pi if False else i / 8 * 2 * np.pi + np.pi / 8 * 0; d = np.minimum(d, G.ell((np.sin(t) * .287, .01 - np.cos(t) * .287, .785), .02))
        out.append(G.mesh(d, 'kulicky', gold))
    return dict(dress=dress, long=True, face=human(dict(top=.92, brow=.02), crown, iris='#3d6f9c', brow='#e6e0d4'), hand_mat=mat('#f0b088', 'kuze'), legs=mat('#efe7d6', 'latka'), shoe=mat('#6d1220', 'kozenka'), fat=1.12)

def dino():
    g, belly = '#57a83a', '#dfe39a'; sk = mat(g, 'supiny', True); sp = mat('#e8782a', 'supiny'); G1, B1 = lin(g), lin(belly); dk = lin('#3a8029')
    def tone(V, z0=.0, z1=.46):
        t = 1 / (1 + np.exp((np.sqrt((V[:, 0] / .135) ** 2 + ((V[:, 2] - .2) / .3) ** 2) - 1) * 26)); t = t * (V[:, 1] < -.05); s = np.clip(np.sin(V[:, 2] * 30 + np.sin(V[:, 0] * 14) * 1.5) * 2 - .9, 0, 1) * (V[:, 1] > -.06) * .6
        return (G1 * (1 - s[:, None]) + dk * s[:, None]) * (1 - t[:, None]) + B1 * t[:, None]
    def dress(e, add):
        G, b = e['G'], e['body']; d = smin(b - .012, G.cap((0, .01, .4), (0, -.01, .62), .13, .12), .08); d = smin(d, G.path([(0, .14, .02), (0, .3, -.08), (.07, .43, -.1), (.2, .53, -.06)], [.13, .1, .07, .03], .06), .09)
        seg = .006 * np.sin((G.z) * 70) * (np.sqrt((G.x / .135) ** 2 + ((G.z - .2) / .3) ** 2) < 1) * (G.y < -.05); add(d + seg, sk, 2, tone)
        s = G.far()
        for i, z in enumerate((.56, .44, .31, .18, .06)): s = np.minimum(s, G.ell((0, .15 + .05 * np.sin(i), z), (.016, .075 - i * .004, .06), rot(-.5, 0, 0)))
        add(s, sp, 1); cl = G.far()
    def face(par, e, gaze):
        from figury import Grid, HV; from hlina import bpy
        G = Grid((-.45, -.62, -.15), (.45, .5, .86), HV); out = []
        d = G.ell((0, .02, .36), (.27, .28, .25)); sn = G.ell((0, -.27, .24), (.215, .215, .135)); d = smin(d, sn, .13)
        for s in (1, -1): d = smin(d, G.ell((s * .13, -.13, .53), .118), .05); d = smin(d, G.ell((s * .075, -.44, .315), (.04, .04, .03)), .04); d = smax(d, -G.ell((s * .08, -.482, .325), (.014, .02, .012)), .01)
        opened = e in ('radost', 'sok', 'dokoran', 'pul'); up = {'radost': 1.0}.get(e, .25); c = .185 + (.9 if e != 'smutek' else -1.1) * G.x ** 2 + .13 * np.clip(-G.y - .3, 0, .3)
        base = d; cut = np.abs(G.z - c) - .006 if not opened else np.maximum(G.z - c, -(G.z - (c - .11 * np.clip(1 - (G.x / .17) ** 2, 0, 1)))); cut = np.maximum(cut, np.maximum(G.y + .1, np.abs(G.x) - .19)); d = smax(d, -cut, .01)
        a, lo = {'mrk': (-.8, .7), 'smutek': (.3, .85), 'radost': (.5, .55)}.get(e, (.62, .85)); fl = F('lidsup')
        for s in (1, -1): d = smax(d, -G.ell((s * .13, -.2, .535), .09), .02); d = fl(G, d, (s * .13, -.175, .535), .092, a, lo, .3 * s if e == 'smutek' else -.06 * s)
        def tn(V): t = 1 / (1 + np.exp((V[:, 2] - (.155 + .9 * V[:, 0] ** 2)) * 60)) * (V[:, 1] < .05); sp_ = np.clip(np.sin(V[:, 0] * 40 + 2) * np.sin(V[:, 1] * 38) * 2 - 1.1, 0, 1) * (V[:, 2] > .4) * .8; return (G1 * (1 - sp_[:, None]) + dk * sp_[:, None]) * (1 - t[:, None]) + B1 * t[:, None]
        out.append(G.mesh(d, 'hlava', sk, 2, tn))
        if opened:
            out.append(G.mesh(np.maximum(cut - .004, base + .03), 'pusa', mat('#5a0f18', 'kuze'))); out.append(G.mesh(np.maximum(np.maximum(G.ell((0, -.3, .1), (.1, .16, .035)), base + .02), cut - .01), 'jazyk', mat('#d2505a', 'kuze'), 1))
        t = G.far()
        for s in (1, -1):
            for x, y in ((.045, -.478), (.105, -.452), (.155, -.4), (.185, -.33)): zc = .19 + .9 * x * x + .13 * np.clip(-y - .3, 0, .3); t = np.minimum(t, G.cap((s * x, y, zc + .01), (s * x, y - .004, zc - .032), .014, .003))
        out.append(G.mesh(t, 'zuby', mat('#f6f3e6', 'plast')))
        s_ = G.far()
        for i, (y, z) in enumerate(((-.02, .63), (.13, .6), (.25, .5), (.3, .36))): s_ = np.minimum(s_, G.ell((0, y, z), (.016, .06, .07), rot(-.35 - i * .35, 0, 0)))
        out.append(G.mesh(s_, 'hreben', sp, 1))
        for s in (1, -1):
            bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=32, radius=.092); o = bpy.context.object; bpy.ops.object.shade_smooth(); o.location = (s * .13, -.175, .535); o.rotation_euler = (gaze[1] + .05, 0, gaze[0] - s * .06); o.data.materials.append(mat('#d99a12', 'oko')); out.append(o)
        for o in out:
            if o: o.parent = par
        return out
    return dict(dress=dress, long=True, face=face, hand_mat=mat(g, 'supiny'), hand_size=1.2, legs=mat(g, 'supiny'), shoe=mat('#4b9632', 'supiny'), boot=.13, sole='#3a6d28', fat=1.12, wrinkle=.001)

def rocker():
    lea = mat('#1b1c21', 'kozenka'); st = mat('#cfd6da', 'kov'); hr = '#3b2215'
    def dress(e, add):
        G, b = e['G'], e['body']; add(smax(np.maximum(b - .006, np.maximum(e['arms'] * 0 - 1, G.y)), neckline(e, .1) * -1, .01), mat('#ece9e2', 'latka'))
        gap = np.abs(G.x) - (.05 + .13 * np.clip(G.z, 0, .5)); j = smax(np.maximum(b - .022, -(G.z + .06)), -np.maximum(gap, G.y), .012); add(smax(j, -neckline(e, .1), .01), lea)
        lap = np.maximum(np.maximum(b - .04, np.maximum(np.abs(gap - .035) - .035, G.y + .02)), np.maximum(.24 - G.z, G.z - .47)); add(lap, lea, 1)
        z = np.maximum(np.maximum(b - .028, np.abs(gap - .004) - .005), np.maximum(G.y, G.z - .27)); add(z, st, 0)
        add(np.maximum(b - .034, np.abs(G.z + .03) - .026), lea); add(G.box((0, -.235 , -.03), (.035, .014, .03), .006), st)
        s = G.far()
        for k in (1, -1):
            for i in range(4): s = np.minimum(s, G.cap((k * (.12 + i * .035), -.02, .53 - i * .012), (k * (.13 + i * .04), -.025, .567 - i * .012), .013, .002))
            for i in range(3): s = np.minimum(s, G.ell((k * (.12 + i * .012), -.2 + i * .004, .43 - i * .045), .0095))
        add(s, st, 0); add(np.maximum(np.maximum(star(G, (0, 0, .25), .062, 9), b - .0115), G.y), mat(RED, 'plast'), 0)
    def hair(G, base, out):
        h = cap_hair(G, base, .045, .53, -.1, .1); 
        for s in (1, -1): h = smin(h, G.path([(s * .25, .02, .42), (s * .31, .0, .2), (s * .3, -.02, .02), (s * .27, -.03, -.09)], [.08, .085, .075, .03], .05), .05)
        h = smin(h, G.path([(0, .22, .3), (0, .24, .05), (0, .2, -.08)], [.17, .16, .1], .05), .08); h = smax(strands(G, h, 34, .011), -(np.maximum(np.sqrt((G.x / .235) ** 2 + ((G.z - .26) / .29) ** 2) * .235 - .235, G.y + .06)), .03); out.append(G.mesh(h, 'vlasy', mat(hr, 'vlasy'), 1))
        f = G.far()
        for i in range(6): x = -.16 + i * .064; f = np.minimum(f, G.path([(x * .8, -.2, .66), (x, -.29, .58), (x * 1.15 + .015, -.3, .5)], [.05, .036, .008], .03))
        out.append(G.mesh(f, 'ofina', mat(hr, 'vlasy'), 1)); band = np.maximum(base - .056, np.abs(G.z - .545 - .06 * G.y) - .028); out.append(G.mesh(band, 'celenka', mat(RED, 'latka'), 1)); out.append(G.mesh(G.path([(.3, .12, .54), (.36, .16, .44), (.35, .15, .32)], [.03, .026, .02], .01), 'cip', mat(RED, 'latka'), 1))
        for s in (1, -1): out.append(G.mesh(G.tor((s * .32, .0, .215), .03, .006, rot(np.pi / 2, 0, .4)), 'krouzek', mat(GOLD, 'kov')))
        out.append(G.mesh(np.maximum(base - .004, np.maximum(np.sqrt((G.x / .16) ** 2 + ((G.z - .1) / .085) ** 2) * .085 - .085, G.y + .1)), 'strnisko', mat('#c08a66', 'kuze'), 1)) if False else None
    return dict(dress=dress, face=human({}, hair, iris='#3f7d4a', brow=hr), hand_mat=mat('#f0b088', 'kuze'), legs=mat('#2a3c5e', 'latka'), shoe=mat('#141518', 'kozenka'), boot=.15)

def detektiv():
    coat = mat('#a47a45', 'latka'); dk = mat('#4a2e14', 'kozenka'); felt = mat('#7b5429', 'plst'); hr = '#4b2d14'
    def dress(e, add):
        G, b = e['G'], e['body']; add(np.maximum(b - .006, G.y), mat(W, 'latka')); gap = np.abs(G.x) - .42 * np.clip(G.z - .27, 0, .3)
        c = smin(b - .024, G.cyl((0, .0, -.12), .27, .17, .03, r2=.235, oval=.85), .06) + .005 * np.sin(np.arctan2(G.x, G.y) * 13) * np.clip(-G.z, 0, .3) * 3; c = smax(c, -np.maximum(gap, G.y), .01); c = smax(c, -np.maximum(np.abs(G.x - .02) - .004, np.maximum(G.y, G.z - .27)), .006); add(smax(c, -neckline(e, .1), .01), coat)
        lap = np.maximum(np.maximum(c * 0 + b - .044, G.y + .02), np.maximum(np.abs(gap - .045) - .05, np.maximum(.29 - G.z, G.z - .47))); add(lap, coat, 1); add(smax(G.tor((0, .02, .5), .125, .04, flat=1.1), -neckline(e, .1), .01), coat)
        tie = np.maximum(np.maximum(b - .022, G.y), np.maximum(np.abs(G.x) - (.018 + .06 * np.clip(.46 - G.z, 0, .2)), .27 - G.z)); add(tie, mat('#7c1422', 'latka'), 1); add(G.ell((0, -.165, .465), (.026, .02, .022)), mat('#7c1422', 'latka'))
        add(np.maximum(c - .012, np.abs(G.z - .06) - .027), dk); add(np.maximum(G.box((0, -.245, .06), (.043, .014, .038), .006), -G.box((0, -.25, .06), (.026, .05, .02), .004)), mat(GOLD, 'kov'), 0); bt = G.far()
        for s in (1, -1):
            for z in (.2, -.05): bt = np.minimum(bt, G.ell((s * .085 + .02, -.232 - (.0 if z > 0 else .012), z), (.017, .012, .017)))
        add(bt, mat('#3a2410', 'plast')); cuffs(e, add, coat, .03, .016)
    def hat(G, base, out):
        out.append(G.mesh(strands(G, cap_hair(G, base, .022, .5, .1, .25), 30, .004), 'vlasy', mat(hr, 'vlasy'), 1)); R = rot(.07, 0, 0); x, y, z = G.loc((0, .01, .53), R); r = np.sqrt(x * x + (y * .93) ** 2)
        brim = smax(r - .43, np.abs(z - .55 * np.maximum(r - .3, 0) ** 2 * np.sign(y + .1) * 1.4) - .009, .008); cr = smax(np.sqrt((x / .272) ** 2 + (y / .285) ** 2) * .272 - .272 + .16 * np.clip(z - .06, 0, 1), z - (.235 - .05 * np.exp(-(x / .06) ** 2) + .03 * np.sin(y * 5)), .05); cr = smax(cr, -z, .01)
        for s in (1, -1): cr = smax(cr, -G.ell((s * .17, -.24, .72), (.06, .08, .07)), .05)
        out.append(G.mesh(smin(brim, cr, .025), 'klobouk', felt, 1)); out.append(G.mesh(np.maximum(cr - .009, np.abs(z - .045) - .032), 'stuha', mat('#24150a', 'latka'), 1))
        out.append(G.mesh(strands(G, tash(G, base, hr, .115, .213, .024, .02, .03), 40, .002), 'knir', mat(hr, 'vousy'), 1)); out.append(G.mesh(G.tor((.108, -.302, .345), .088, .0085, rot(np.pi / 2, 0, .2)), 'monokl', mat(GOLD, 'kov'))); out.append(G.mesh(G.path([(.19, -.27, .3), (.23, -.23, .16), (.2, -.2, .02), (.15, -.2, -.06)], .0045), 'retizek', mat(GOLD, 'kov')))
    return dict(dress=dress, long=True, face=human({}, hat, iris='#5b7d3a', brow=hr), hand_mat=mat('#f0b088', 'kuze'), legs=mat('#3f2f20', 'latka'), shoe=mat('#35200f', 'kozenka'))

def carodejka():
    pu, gr = '#4d2a86', '#6dbd34'; v = mat(pu, 'vlna'); hr = '#d9601a'
    def dress(e, add):
        G, b = e['G'], e['body']; a = np.arctan2(G.x, G.y); sk = G.cyl((0, .01, -.16), .39, .3, .02, r2=.19, oval=.92) + .016 * np.sin(a * 11) * np.clip(.1 - G.z, 0, .4) * 2.2; hem = -.43 + .025 * np.sin(a * 9); d = smax(smin(b - .014, sk, .08), -(G.z - hem), .01); add(smax(d, -neckline(e, .1), .01), v)
        add(np.maximum(d - .012, np.abs(G.z - .075) - .032), mat(gr, 'kozenka')); add(np.maximum(G.box((0, -.222, .075), (.05, .016, .044), .008), -G.box((0, -.24, .075), (.03, .05, .024), .004)), mat(GOLD, 'kov'), 0); add(smax(G.tor((0, .01, .47), .13, .036), -neckline(e, .095), .01), mat(gr, 'latka'))
        s = G.far()
        for x, z in ((.1, .3), (-.11, .24), (.13, -.12), (-.14, -.08), (.0, -.26), (.24, -.28), (-.25, -.3)): s = np.minimum(s, star(G, (x, 0, z), .035, 9))
        add(np.maximum(np.maximum(s, d - .009), G.y), mat('#f5c02a', 'plast'), 0); cuffs(e, add, mat(gr, 'latka'), .02, .02)
    def hat(G, base, out):
        h = cap_hair(G, base, .04, .5, -.05, .12)
        for s in (1, -1): h = smin(h, G.path([(s * .25, .0, .42), (s * .32, -.02, .2), (s * .3, -.05, .02), (s * .37, -.06, -.07)], [.075, .085, .075, .02], .05), .05)
        h = smax(strands(G, h, 30, .011), -(np.maximum(np.sqrt((G.x / .23) ** 2 + ((G.z - .26) / .29) ** 2) * .23 - .23, G.y + .06)), .03); out.append(G.mesh(h, 'vlasy', mat(hr, 'vlasy'), 1)); x, y, z = G.loc((0, .02, .545), rot(.08, .04, 0)); r = np.sqrt(x * x + y * y)
        brim = smax(r - .5, np.abs(z - .03 * np.sin(np.arctan2(x, y) * 3) * np.clip(r - .2, 0, 1) * 2) - .01, .01); co = G.path([(0, .02, .56), (0, .03, .72), (.03, .05, .92), (.1, .05, 1.06), (.21, .02, 1.1), (.27, -.0, 1.05)], [.285, .2, .12, .07, .04, .008], .05) + .008 * np.sin(G.z * 48 + 5 * G.x) * (G.z > .75); co = smax(co, -z, .01)
        out.append(G.mesh(smin(brim, co, .03), 'klobouk', v, 1)); out.append(G.mesh(np.maximum(co - .011, np.abs(z - .055) - .036), 'stuha', mat(gr, 'latka'), 1)); out.append(G.mesh(np.maximum(G.box((0, -.262, .625), (.055, .014, .05), .008, rot(-.2, 0, 0)), -G.box((0, -.28, .625), (.034, .06, .028), .004, rot(-.2, 0, 0))), 'spona', mat(GOLD, 'kov')))
        out.append(G.mesh(G.path([(0, -.27, .3), (0, -.37, .26), (0, -.425, .215)], [.035, .026, .012], .02), 'nos', mat('#9dc25c', 'kuze'), 2)); out.append(G.mesh(G.ell((.03, -.372, .285), .011), 'bradavice', mat('#6f8f3a', 'kuze')))
    return dict(dress=dress, long=True, face=human(dict(top=1.2, nose=(.03, .03, .03)), hat, skin='#9dc25c', iris='#c25a12', brow='#b04c12'), hand_mat=mat('#9dc25c', 'kuze'), legs=mat('#23143f', 'latka'), shoe=mat('#1a0f2c', 'kozenka'))

def robot():
    p = mat('#a9bec7', 'plast'); m = mat('#59707b', 'kov'); dk = mat('#0c2029', 'lak'); cy = '#38e8dc'
    def dress(e, add):
        G = e['G']; b = G.box((0, 0, .23), (.25, .185, .25), .06); grooves = np.minimum(np.abs(G.z - .06) - .003, np.maximum(np.abs(np.abs(G.x) - .215) - .003, np.abs(G.z - .27) - .2)); add(smax(b, -np.maximum(grooves, -(b + .008)), .004), p)
        add(G.box((0, -.182, .29), (.165, .02, .1), .02), dk); add(G.box((0, .0, .52), (.09, .08, .05), .02), m); add(np.minimum(G.tor((0, 0, .5), .085, .014), G.tor((0, 0, .53), .08, .014)), m)
        for x, c in ((-.09, '#ff3b30'), (0, '#ffc21a'), (.09, cy)): add(G.ell((x, -.2, .325), (.024, .01, .024)), mat(c, 'sviti'))
        add(G.box((0, -.203, .245), (.11, .005, .011), .004), mat(cy, 'sviti')); bo = G.far()
        for x in (-.2, .2):
            for z in (.02, .43): bo = np.minimum(bo, G.ell((x, -.18, z), (.016, .012, .016)))
        add(bo, m); j, seg, ac = G.far(), G.far(), G.far()
        for s, el, wr, dr, *_ in e['hands']:
            sh = A([s * .275, 0, .4]); j = np.minimum(j, np.minimum(G.ell(sh, .078), G.ell(el, .068))); u = (el - sh) / np.linalg.norm(el - sh); seg = np.minimum(seg, G.cap(sh + u * .05, el - u * .04, .05)); ac = np.minimum(ac, G.cap(el + dr * .045, wr - dr * .02, .064, .078))
        add(j, m); add(seg + .006 * np.sin(G.z * 120 + G.x * 60), mat('#30424b', 'plast'), 1); add(ac, p)
    def face(par, e, gaze):
        from figury import Grid; G = Grid((-.46, -.38, -.08), (.46, .36, .98), .0075); out = []; o_ = lambda d, m_, s=1: out.append(G.mesh(d, 'h', m_, s))
        h = G.box((0, 0, .33), (.31, .245, .265), .085); o_(smax(h, -G.box((0, -.27, .345), (.25, .05, .18), .05), .012), p); o_(G.box((0, -.215, .345), (.248, .02, .178), .045), dk)
        for s in (1, -1): o_(G.cyl((s * .33, 0, .33), .085, .04, .015, rot(0, np.pi / 2, 0)), mat('#c8202a', 'plast')); o_(G.tor((s * .345, 0, .33), .07, .012, rot(0, np.pi / 2, 0)), m)
        o_(G.cyl((0, 0, .61), .07, .025, .01), m); o_(G.cap((0, 0, .62), (0, 0, .8), .012), m); o_(G.ell((0, 0, .83), .05), mat('#ff3b30', 'sviti')); gx, gy = gaze[0] * .1, 0; ey = G.far()
        for s in (1, -1):
            X, Z = s * .108 + gx, .385
            if e == 'mrk': q = np.maximum(np.abs(G.x - X) - .05, np.abs(G.z - Z) - .008)
            elif e in ('radost', 'usmev'): c = Z + .02 - 9 * (G.x - X) ** 2; q = np.maximum(np.abs(G.z - c) - .016, np.abs(G.x - X) - .058)
            elif e == 'smutek': q = np.maximum(np.sqrt(((G.x - X) / .042) ** 2 + ((G.z - Z) / .055) ** 2) * .042 - .042, G.z - Z - .03 + s * (G.x - X) * .8)
            else: q = np.sqrt(((G.x - X) / .042) ** 2 + ((G.z - Z) / .058) ** 2) * .042 - .042
            ey = np.minimum(ey, q)
        x, z = G.x, G.z; mo = {'smutek': np.maximum(np.abs(z - (.255 - 4 * x * x)) - .011, np.abs(x) - .075), 'radost': np.maximum(np.maximum(np.sqrt((x / .11) ** 2 + ((z - .28) / .07) ** 2) * .07 - .07, z - .28), -9.)}.get(e, np.maximum(np.abs(z - (.245 + 3 * x * x)) - .01, np.abs(x) - .075)); o_(np.maximum(np.minimum(ey, mo), np.abs(G.y + .2385) - .006), mat(cy, 'sviti'), 0)
        for q in out:
            if q: q.parent = par
        return out
    return dict(dress=dress, face=face, hand_mat=mat('#c6d4da', 'plast'), hand_size=1.25, legs=mat('#5f7884', 'plast'), shoe=mat('#3d525d', 'plast'), boot=.13, sole='#22303a', wrinkle=0)

def pirat():
    sk = '#a9673c'; ves = mat('#6d1420', 'latka'); hr = '#1d120b'
    def dress(e, add):
        G, b = e['G'], e['body']; B, WW = lin('#1f4aa8'), lin('#ece9e2')
        def pr(V): t = 1 / (1 + np.exp(-np.sin(V[:, 2] * 52 + .4) * 16))[:, None]; return WW * (1 - t) + B * t
        add(smax(b - .008, -neckline(e, .1), .01), mat('#eeeeee', 'latka', True), 2, pr); gap = np.abs(G.x) - (.085 + .1 * np.clip(G.z - .1, 0, .4)); v = smax(np.maximum(np.maximum(smin(e['core'], e['arms'] + .02, .03) - .026, e['core'] - .034), -(G.z + .1)), -np.maximum(gap, G.y), .012); add(smax(v, -neckline(e, .12), .01), ves); tr = np.maximum(np.maximum(v - .006, np.abs(gap - .012) - .009), G.y); add(tr, mat(GOLD, 'kov'), 1); bt = G.far()
        for s in (1, -1):
            for z in (.08, .17, .26): bt = np.minimum(bt, G.ell((s * (.115 + .1 * max(z - .1, 0)), -.205, z), (.014, .012, .014)))
        add(bt, mat(GOLD, 'kov')); add(np.maximum(b - .036, np.abs(G.z + .035) - .036), mat('#3d2412', 'kozenka')); add(np.maximum(G.box((0, -.248, -.035), (.055, .016, .048), .008), -G.box((0, -.26, -.035), (.034, .05, .027), .004)), mat(GOLD, 'kov'), 0); add(smax(smin(G.tor((0, .015, .47), .125, .04), G.ell((0, -.14, .42), (.06, .03, .05)), .04), -neckline(e, .09), .01) + .004 * np.sin(G.x * 90), mat(RED, 'latka'))
    def scarf(G, base, out):
        z0 = .5 + .22 * G.y; d = np.maximum(base - .024, z0 - G.z) + .004 * np.sin((G.x + G.z) * 55); WW, RR = lin('#f1ede4'), lin('#b5121c')
        def dots(V): a = np.arctan2(V[:, 0], -V[:, 1]) / .42; b_ = (V[:, 2] - .5) / .095; r = np.sqrt((((a + .5 * (np.floor(b_) % 2)) % 1) - .5) ** 2 + ((b_ % 1) - .5) ** 2); t = 1 / (1 + np.exp((r - .23) * 50))[:, None]; return RR * (1 - t) + WW * t
        out.append(G.mesh(d, 'satek', mat('#b5121c', 'latka', True), 1, dots)); out.append(G.mesh(np.maximum(base - .036, np.abs(G.z - z0 - .012) - .02), 'lem', mat('#8f0d16', 'latka'), 1)); out.append(G.mesh(np.minimum(G.ell((.27, .17, .46), .05), np.minimum(G.path([(.28, .17, .45), (.38, .2, .4), (.4, .18, .28)], [.03, .04, .05], .02), G.path([(.28, .17, .45), (.4, .22, .48), (.5, .22, .42)], [.03, .036, .045], .02))), 'uzel', mat('#b5121c', 'latka'), 1))
        out.append(G.mesh(np.maximum(G.ell((.108, -.235, .345), (.1, .075, .088)), base - .06), 'paska', mat(INK, 'kozenka'), 1)); th = np.maximum(base - .012, np.abs(G.z - (.345 + 1.05 * (.108 - G.x) * .55) - .06 * np.sign(G.x - .108) * 0) - .009); out.append(G.mesh(np.maximum(th, .3 - G.z), 'snurka', mat(INK, 'kozenka'), 1))
        beard = smax(smin(np.maximum(base - .028, np.maximum(G.z - .2, G.y - .12)), G.ell((0, -.19, .04), (.11, .1, .1)), .05), -np.maximum(np.sqrt((G.x / .1) ** 2 + ((G.z - .162) / .045) ** 2) * .045 - .045, G.y), .012) + .008 * np.sin(G.x * 85 + 6 * np.sin(G.z * 25)); out.append(G.mesh(beard, 'vousy', mat(hr, 'vousy'), 1)); out.append(G.mesh(tash(G, base, hr, .11, .213, .02, .03, .02), 'knir', mat(hr, 'vousy'), 1)); out.append(G.mesh(G.tor((-.325, .01, .2), .038, .0075, rot(np.pi / 2, 0, -.4)), 'nausnice', mat(GOLD, 'kov')))
    return dict(dress=dress, face=human(dict(patch=1), scarf, skin=sk, iris='#2d6d8c', brow=hr), hand_mat=mat(sk, 'kuze'), legs=mat('#23283a', 'latka'), shoe=mat('#23150c', 'kozenka'), boot=.2)

def hasic():
    na = mat('#16233b', 'latka'); ye = mat('#cfe22a', 'plst'); si = mat('#dfe6e8', 'plast'); re = mat('#b3121b', 'lak')
    def dress(e, add):
        G, b = e['G'], e['body']; c = smin(b - .024, G.cyl((0, 0, -.06), .245, .1, .03, oval=.86), .05); c = smax(c, -np.maximum(np.abs(G.x) - .0035, np.maximum(G.y, -(c + .012))), .004); add(smax(c, -neckline(e, .1), .01), na)
        for z in (.05, .27): lim = np.maximum(np.abs(G.z - z) - .036, e['core'] - .06); add(np.maximum(c - .005, lim), ye, 1); add(np.maximum(c - .008, np.maximum(np.abs(G.z - z) - .016, lim)), si, 1)
        arm = G.far()
        for s, el, wr, dr, *_ in e['hands']: arm = np.minimum(arm, np.abs((G.x - wr[0]) * dr[0] + (G.y - wr[1]) * dr[1] + (G.z - wr[2]) * dr[2] + .075) + (np.sqrt((G.x - wr[0]) ** 2 + (G.y - wr[1]) ** 2 + (G.z - wr[2]) ** 2) > .16) * 9)
        add(np.maximum(b - .03, arm - .03), ye, 1); add(np.maximum(b - .033, arm - .013), si, 1); add(smax(G.tor((0, .015, .49), .125, .046, flat=1.2), -neckline(e, .098), .01), na)
        fl = np.maximum(np.maximum(c - .014, np.abs(G.x) - .03), np.maximum(G.y, -(G.z + .13))); add(fl, na, 1); hk = G.far()
        for z in (.38, .16, -.05): hk = np.minimum(hk, G.box((0, -.225 + (.03 if z > .3 else 0), z), (.024, .012, .014), .005))
        add(hk, mat('#aab4b8', 'kov'), 0); add(G.box((.125, -.205, .37), (.034, .024, .055), .01), mat('#111417', 'plast')); add(G.cap((.145, -.205, .42), (.147, -.2, .53), .007), mat('#111417', 'plast'))
    def helm(G, base, out):
        R = rot(.06, 0, 0); x, y, z = G.loc((0, .01, .47), R); dome = G.ell((0, .015, .47), (.335, .36, .315), R); dome = smax(dome, -(z - .01), .01); r = np.sqrt((x / .385) ** 2 + ((y - .015) / .45) ** 2) * .385 - .385; brim = smax(r, np.abs(z - .015 + .22 * np.clip(y - .15, 0, 1) + .05 * np.clip(-y - .3, 0, 1)) - .012, .01); d = smin(brim, dome, .02)
        for a in (0, .5, -.5): d = smin(d, smax(np.abs(x * np.cos(a) - 0 * y) - .016, dome - .02, .008) if a == 0 else d, .015)
        out.append(G.mesh(d, 'prilba', re, 2)); out.append(G.mesh(np.maximum(dome - .008, np.abs(z - .045) - .014), 'pasek', mat('#d8dfe2', 'plast'), 1)); sh = np.maximum(np.maximum(np.abs(G.x) - (.082 - .5 * np.clip(.6 - G.z, 0, .1)), np.abs(G.z - .625) - .085), np.maximum(dome - .03, G.y)); out.append(G.mesh(smax(sh, -(dome - .012), .004), 'stit', mat(GOLD, 'kov'), 1)); f = star(G, (0, 0, .632), .048, 9); out.append(G.mesh(np.maximum(np.maximum(f, dome - .038), G.y), 'hvezda', re, 1)); st = np.minimum(G.path([(-.3, -.02, .45), (-.27, -.08, .16), (-.13, -.17, .035), (0, -.2, .02), (.13, -.17, .035), (.27, -.08, .16), (.3, -.02, .45)], .013, .01), 9.); out.append(G.mesh(st, 'reminek', mat(INK, 'kozenka'), 1)); out.append(G.mesh(cap_hair(G, base, .016, .52, .12, .3), 'vlasy', mat('#5a3820', 'vlasy'), 1))
    return dict(dress=dress, long=True, face=human(dict(top=.98), helm, iris='#2f6ea5', brow='#5a3820'), hand_mat=mat('#23262a', 'kozenka'), hand_size=1.24, legs=na, shoe=mat('#121417', 'kozenka'), boot=.2, fat=1.04)

def kuchar():
    w = mat('#f0f0ec', 'latka'); hr = '#33200f'
    def dress(e, add):
        G, b = e['G'], e['body']; c = smin(b - .02, G.cyl((0, 0, -.05), .24, .09, .02, oval=.86), .05); c = c - .006 * (G.x > -.06 + .1 * np.clip(.4 - G.z, 0, 1) * 0) * (G.y < 0) * (np.abs(G.x) < .13); add(smax(c, -neckline(e, .1), .01), w); bt = G.far()
        for s in (1, -1):
            for z in (.38, .27, .16, .05): bt = np.minimum(bt, G.ell((s * .075, -.165 - .13 * np.clip(.42 - z, 0, .22) - .018, z), (.0165, .013, .0165)))
        add(bt, mat('#20242a', 'plast')); add(smax(smin(G.tor((0, .015, .475), .125, .042), G.ell((0, -.15, .42), (.055, .03, .05)), .03), -neckline(e, .09), .01) + .003 * np.sin(G.x * 95), mat(RED, 'latka')); add(np.minimum(G.path([(.0, -.175, .41), (-.05, -.215, .33), (-.06, -.225, .28)], [.022, .03, .012], .01), G.path([(.0, -.175, .41), (.05, -.215, .34), (.07, -.225, .3)], [.022, .03, .012], .01)), mat(RED, 'latka')); ap = np.maximum(np.maximum(c - .012, -(G.z + .13)), np.maximum(G.z + .02, G.y)); add(ap, mat('#dfe3e2', 'latka')); cuffs(e, add, w, .03, .018)
    def hat(G, base, out):
        out.append(G.mesh(strands(G, cap_hair(G, base, .02, .53, .1, .24), 32, .004), 'vlasy', mat(hr, 'vlasy'), 1)); a = np.arctan2(G.x, G.y - .01); band = G.cyl((0, .01, .63), .275, .1, .01, r2=.29); puff = G.far()
        for i in range(8): t = i / 8 * 2 * np.pi; puff = smin(puff, G.ell((np.sin(t) * .19, .01 + np.cos(t) * .19, .86 + .02 * np.sin(i * 3)), (.15, .15, .14)), .05)
        puff = smin(puff, G.ell((0, .01, .94), (.2, .2, .13)), .08) + .008 * np.sin(a * 22) * np.exp(-((G.z - .76) / .07) ** 2); out.append(G.mesh(smin(band, puff, .03), 'cepice', w, 1)); out.append(G.mesh(strands(G, tash(G, base, hr, .13, .213, .032, .01, .05), 44, .002), 'knir', mat(hr, 'vousy'), 1))
    return dict(dress=dress, long=True, face=human(dict(top=1.15, jaw=(.235, .21, .18), nose=(.05, .05, .043)), hat, iris='#4a3018', brow=hr), hand_mat=mat('#f0b088', 'kuze'), legs=mat('#56616b', 'latka'), shoe=mat('#24282c', 'kozenka'), fat=1.2)

def upir():
    bl = mat('#17171d', 'latka'); li = mat('#96101f', 'vlna'); hr = '#0e0e12'
    def dress(e, add):
        G, b = e['G'], e['body']; add(np.maximum(b - .006, G.y), mat(W, 'latka')); gap = np.abs(G.x) - (.035 + .36 * np.clip(G.z - .14, 0, .4)); j = smax(np.maximum(b - .02, -(G.z + .08)), -np.maximum(gap, G.y), .01); add(smax(j, -neckline(e, .1), .01), bl); ve = np.maximum(np.maximum(b - .013, G.y), np.maximum(np.abs(G.x) - .55 * np.clip(.36 - G.z, 0, .4) - .0, G.z - .36)); add(ve, mat('#4a0d18', 'vlna'), 1); bt = G.far()
        for z in (.26, .18, .1): bt = np.minimum(bt, G.ell((0, -.2, z), (.012, .012, .012)))
        add(bt, mat(GOLD, 'kov')); bow = G.far()
        for s in (1, -1): bow = np.minimum(bow, G.path([(0, -.165, .43), (s * .075, -.185, .435)], [.014, .036], 0))
        add(np.minimum(bow, G.ell((0, -.18, .43), .02)), mat(RED, 'vlna')); a = np.arctan2(G.x, G.y); r = np.sqrt(G.x ** 2 + ((G.y - .02) * 1.0) ** 2); rad = .235 + .24 * np.clip(.42 - G.z, 0, 1) ** 1.1 + .02 * np.sin(a * 11) * np.clip(.4 - G.z, 0, 1); cl = np.maximum(np.abs(r - rad) - .011, np.maximum(np.maximum(G.z - .45, -(G.z + .44)), G.y - .1 * 0 + .03 - .1)) if False else np.maximum(np.abs(r - rad) - .011, np.maximum(np.maximum(G.z - .45, -(G.z + .44)), -(G.y + .02))); add(cl, bl, 1); add(np.maximum(np.abs(r - rad + .014) - .006, np.maximum(np.maximum(G.z - .45, -(G.z + .44)), -(G.y + .015))), li, 1)
        rc = .175 + .32 * np.clip(G.z - .43, 0, .4); hi = .44 + .22 * np.clip((np.pi - .5 - np.abs(np.abs(a) - 1.45) * 1.15) / 2.2, 0, 1); ck = np.maximum(np.abs(r - rc) - .009, np.maximum(np.maximum(.4 - G.z, G.z - hi), -(np.abs(a) * 0 + G.y + .13))); add(ck, bl, 1); add(np.maximum(np.abs(r - rc + .012) - .005, np.maximum(np.maximum(.4 - G.z, G.z - hi + .012), -(G.y + .12))), li, 1)
    def hair(G, base, out):
        z0 = .53 - 1.5 * np.clip(.085 - np.abs(G.x), 0, .085) * 1.1; low = np.where(G.y < -.06, z0, np.where(G.y < .06, .3, .1)); d = smax(base - .03, -(G.z - low), .015); d = smin(d, G.ell((0, .06, .6), (.2, .22, .1)), .06) + .004 * np.sin(np.arctan2(G.x, G.z - .4) * 40); out.append(G.mesh(d, 'vlasy', mat(hr, 'vlasy'), 1))
        for s in (1, -1): out.append(G.mesh(G.path([(s * .29, .03, .31), (s * .335, .06, .4), (s * .35, .08, .46)], [.035, .024, .005], .02), 'ucho', mat('#d6d9dd', 'kuze'), 1)); out.append(G.mesh(G.cap((s * .036, -.286, .162), (s * .038, -.29, .122), .0105, .002), 'zub', mat('#ffffff', 'plast')))
    return dict(dress=dress, long=True, face=human(dict(jaw=(.195, .195, .17), nose=(.032, .045, .034)), hair, skin='#cfd3d8', iris='#b01218', brow=hr, lids=(.45, .7)), hand_mat=mat('#dfe2e4', 'latka'), legs=bl, shoe=mat('#0c0c10', 'lak'))

def kovboj():
    sk = '#b9754a'; su = mat('#8a5424', 'plst'); hr = '#4a2a12'
    def dress(e, add):
        G, b = e['G'], e['body']; B1, B2, B3 = lin('#2d5f97'), lin('#1f4473'), lin('#d9e2ea')
        def ch(V): a = np.arctan2(V[:, 0], -V[:, 1]) * 7; t = np.clip(np.sin(a * 2.6) * 3, 0, 1)[:, None]; u = np.clip(np.sin(V[:, 2] * 52) * 3, 0, 1)[:, None]; w = ((np.abs(np.sin(V[:, 2] * 26 + .4)) < .07) | (np.abs(np.sin(a * 1.3 + .4)) < .07))[:, None]; c = B1 * (1 - .5 * t - .5 * u) + B2 * (.5 * t + .5 * u); return np.where(w, c * .4 + B3 * .6, c)
        add(smax(b - .008, -neckline(e, .1), .01), mat('#2d5f97', 'latka', True), 2, ch); gap = np.abs(G.x) - (.075 + .12 * np.clip(G.z, 0, .4)); v = smax(np.maximum(np.maximum(smin(e['core'], e['arms'] + .02, .03) - .026, e['core'] - .034), -(G.z + .03 + .1 * np.abs(G.x))), -np.maximum(gap, G.y), .012); add(smax(v, -neckline(e, .12), .01), su); fr = np.maximum(np.maximum(v - .004, np.abs(G.z - .02 - .1 * np.abs(G.x)) - .03), np.sin(G.x * 260) * .01); add(fr, mat('#6d3f18', 'plst'), 0); add(np.maximum(b - .03, np.abs(G.z + .035) - .03), mat('#3d2412', 'kozenka')); add(G.ell((0, -.242, -.035), (.065, .016, .044)), mat(GOLD, 'kov')); add(star(G, (0, -.258, -.035), .03, .006), mat('#8a5a12', 'kov'), 0)
        add(smax(smin(G.tor((0, .015, .47), .125, .042), np.maximum(G.ell((0, -.14, .39), (.12, .05, .12)), np.abs(G.x) - .9 * (G.z - .27)), .03), -neckline(e, .09), .01) + .004 * np.sin((G.x + G.z) * 85), mat(RED, 'latka')); add(np.maximum(star(G, (.14, 0, .3), .043, 9), np.maximum(v - .014, G.y)), mat(GOLD, 'kov'), 0)
    def hat(G, base, out):
        out.append(G.mesh(strands(G, cap_hair(G, base, .022, .51, .08, .22), 32, .005), 'vlasy', mat(hr, 'vlasy'), 1)); x, y, z = G.loc((0, .01, .54), rot(.06, 0, 0)); r = np.sqrt((x / .5) ** 2 + (y / .46) ** 2) * .48 - .48; brim = smax(r, np.abs(z - 1.05 * np.maximum(np.abs(x) - .2, 0) ** 2 * 2.0 + .16 * np.maximum(np.abs(y) - .3, 0)) - .011, .01); cr = smax(np.sqrt((x / .275) ** 2 + (y / .29) ** 2) * .275 - .275 + .13 * np.clip(z - .08, 0, 1), z - (.3 - .075 * np.exp(-(x / .05) ** 2)), .06)
        for s in (1, -1): cr = smax(cr, -G.ell((s * .19, -.2, .8), (.07, .1, .1)), .06)
        cr = smax(cr, -z, .01); out.append(G.mesh(smin(brim, cr, .03), 'klobouk', mat('#a5692c', 'plst'), 1)); out.append(G.mesh(np.maximum(cr - .011, np.abs(z - .045) - .026), 'pasek', mat('#3d2412', 'kozenka'), 1)); out.append(G.mesh(np.maximum(star(G, (0, 0, .59), .04, 9), np.maximum(cr - .022, G.y)), 'hvezda', mat(GOLD, 'kov'))); out.append(G.mesh(strands(G, tash(G, base, hr, .125, .212, .032, .055), 44, .002), 'knir', mat(hr, 'vousy'), 1))
    return dict(dress=dress, face=human(dict(top=1.02), hat, skin=sk, iris='#3f7d4a', brow=hr), hand_mat=mat(sk, 'kuze'), legs=mat('#2b3c58', 'latka'), shoe=mat('#5b3314', 'kozenka'), boot=.22)

def host():
    na = mat('#14284a', 'latka'); sat = mat('#0c1830', 'kozenka'); hr = '#3a2212'
    def dress(e, add):
        G, b = e['G'], e['body']; add(smax(np.maximum(b - .005, G.y), -neckline(e, .072), .004), mat('#f4f5f5', 'latka'), 1); gap = np.abs(G.x) - .27 * np.clip(G.z - .2, 0, .42)
        c = smin(b - .017, G.cyl((0, .0, -.05), .205, .13, .03, r2=.195, oval=.72), .06); c = smax(c, -np.maximum(gap, G.y), .008); c = smax(c, -np.maximum(np.abs(G.x + .008) - .003, np.maximum(G.y, G.z - .2)), .005); add(smax(c, -neckline(e, .085), .01), na)
        lap = np.maximum(np.maximum(b - .031, G.y + .01), np.maximum(np.maximum(-(gap + .002), gap - .035 - .16 * np.clip(G.z - .24, 0, .2)), np.maximum(.2 - G.z, G.z - .505))); add(lap, na, 1); add(smax(smax(G.tor((0, .02, .575), .098, .026, flat=1.3), -neckline(e, .075), .008), -(G.y + .035), .01), na)
        add(smax(np.maximum(G.cyl((0, .0, .6), .083, .034, .006), G.y - .06), -neckline(e, .072), .004), mat('#f4f5f5', 'latka'), 1); t = np.maximum(np.maximum(b - .02, G.y), np.maximum(np.abs(G.x) - (.017 + .075 * np.clip(.52 - G.z, 0, .3)), .2 - G.z)); add(t, mat('#c01522', 'vlna'), 1); add(G.ell((0, -.118, .548), (.024, .02, .022)), mat('#c01522', 'vlna')); bt = G.far()
        for z in (.15, .05): bt = np.minimum(bt, G.ell((.012, -.158, z), (.012, .01, .012)))
        add(bt, mat('#0a0f18', 'plast')); add(np.maximum(np.maximum(c - .006, G.y), np.maximum(np.abs(G.x - .125) - .04, np.abs(G.z - .385) - .011)), mat('#f4f5f5', 'latka'), 0); pk = np.maximum(np.maximum(c - .004, G.y), np.maximum(np.abs(np.abs(G.x) - .12) - .05, np.abs(G.z - .06) - .014)); add(pk, na, 1); cuffs(e, add, mat('#f4f5f5', 'latka'), .012, .004, -.012)
        for s, el, wr, dr, hd, hn, kind in e['hands']:
            if kind == 'grip': c0 = wr + A(hd) / np.linalg.norm(hd) * .1; u = A(hd) / np.linalg.norm(hd); n = A(hn, float); n = n - (n @ u) * u; n = n / np.linalg.norm(n); v = np.cross(u, n); add(G.box(c0 + n * .035 + u * .03, (.075, .009, .105), .006, np.stack([v, n, u], 1)), mat('#f7f7f4', 'plast'), 0)
    def hair(G, base, out):
        S = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
        z0 = .565 + .03 * G.x; low = np.where(G.y < -.09, z0, np.where(G.y < .05, .33 + (z0 - .33) * np.clip((-.03 - G.y) / .06, 0, 1), .1)); top = S(G.z, .5, .66)
        thick = .018 + .05 * top + .055 * top * S(-G.y, -.06, .2) * S(G.x, -.2, -.05)          # objem nad čelem, od pěšinky do strany
        u = G.x * .62 + G.y * 1.0 + .35 * (G.z - .6); side = np.arctan2(G.z - .3, G.y + .02)      # směr česání
        ridge = top * (.0085 * np.sin(u * 62 + 2.2 * np.sin(G.x * 9)) + .0045 * np.sin(u * 150 + 3 * np.sin(G.x * 14))) + (1 - top) * .003 * np.sin(side * 60)
        d = smax(base - thick, -(G.z - low), .03) + ridge; d = smax(d, -np.maximum(np.maximum(np.abs(G.x + .135 + .03 * G.y) - .004, .56 - G.z), G.y - .16), .012); out.append(G.mesh(d, 'vlasy', mat(hr, 'vlasy'), 1)); mi = mat('#0d0f12', 'plast'); out.append(G.mesh(np.minimum(G.path([(-.292, .0, .29), (-.28, -.1, .2), (-.21, -.23, .125), (-.12, -.295, .1)], .0085, .01), G.ell((-.29, .02, .3), (.02, .035, .045))), 'mikrofon', mi, 1)); out.append(G.mesh(G.ell((-.11, -.3, .1), (.03, .024, .024)), 'pena', mat('#17191d', 'plst'), 1))
    return dict(dress=dress, face=human(dict(top=.9, jaw=(.19, .195, .175), nose=(.036, .045, .032), brow=.0145), hair, host=True, iris='#2f6ea5', brow=hr, lids=(.5, .68)), hand_mat=mat('#f0b088', 'kuze'), hand_size=.98, legs=na, shoe=mat('#0b0c10', 'lak'), wrinkle=.0022, pev=.86)

def hostka():
    sa = mat('#b3122c', 'latka'); st = mat('#dfe5e8', 'kov'); hr = '#f2cd78'; sk = mat('#f0b088', 'kuze')
    def dress(e, add):
        G, b = e['G'], e['body']; add(np.minimum(smax(smin(b, G.cap((0, .01, .5), (0, -.01, .68), .052, .05), .05) - .001, -(G.z - .3), .01), e['arms'] - .001), sk)                                      # pokožka dekoltu a paží
        t = np.clip((-.02 - G.z) / .4, 0, 1); wd = .2 - .045 * t - .4 * np.clip(G.z, 0, .2); sukne = np.sqrt((G.x / wd) ** 2 + (G.y / (wd * .76)) ** 2) * wd * .84 - wd * .84
        c = smin(b - .014, np.maximum(sukne - .0, np.maximum(G.z - .12, -.42 - G.z)), .07); c = smax(c, -(G.z + .42), .012)
        vy = np.sqrt((G.x / .105) ** 2 + ((G.z - .56) / .105) ** 2) * .105 - .105; c = smax(c, -np.maximum(vy, G.y - .02), .012); c = smax(c, -neckline(e, .078), .01)
        ruka = G.far()                                                                                            # rukáv končí nad loktem u předloktí
        for s, el, wr, dr, *_ in e['hands']: x, y, z = G.x - (el + dr * .05)[0], G.y - (el + dr * .05)[1], G.z - (el + dr * .05)[2]; ruka = np.minimum(ruka, np.maximum(-(x * dr[0] + y * dr[1] + z * dr[2]), G.cap(el, wr + dr * .1, .066, .066)))
        c = smax(c, -ruka, .008); add(c, sa); add(np.maximum(np.maximum(e['core'] - .021, c * 0 - 1), np.abs(G.z - .205) - .02), mat('#1a1416', 'kozenka'), 1); add(G.box((0, -.146, .205), (.026, .01, .024), .006), mat(GOLD, 'kov'), 0)
        for s, el, wr, dr, hd, hn, kind in e['hands']:
            if kind == 'grip': u = A(hd) / np.linalg.norm(hd); c0 = wr + u * .095; n = A(hn, float); n = n - (n @ u) * u; n = n / np.linalg.norm(n); v = np.cross(u, n); add(G.box(c0 + n * .033 + u * .03, (.072, .009, .1), .006, np.stack([v, n, u], 1)), mat('#f7f7f4', 'plast'), 0)
            else: add(G.tor(tuple(wr - dr * .02), .043, .006, _k_ose(dr)), mat(GOLD, 'kov'), 0)
    def hair(G, base, out):
        S = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
        h = G.ell((0, .035, .43), (.305, .3, .285)); h = np.minimum(h, base - .035)
        for s in (1, -1): h = smin(h, G.path([(s * .235, .02, .46), (s * .282, .0, .28), (s * .285, -.03, .12), (s * .235, -.075, .035)], [.085, .078, .07, .034], .05), .06)
        h = smin(h, G.path([(0, .2, .36), (0, .235, .16), (0, .19, .06)], [.17, .15, .09], .06), .09)
        h = smax(h, -np.maximum(np.maximum(np.abs(G.x) - .2, G.z - .13), -.5 - G.z), .03)                              # za bradou nic, krk je v jiné vrstvě
        px = -.085; kr = np.where(G.x > px, .585 - 1.15 * np.clip(G.x - px, 0, .4) ** 1.55, .585 - 3.4 * np.clip(px - G.x, 0, .3) ** 1.5)      # pěšinka na boku, ofina sčesaná do strany
        obl = np.maximum(np.maximum(G.z - kr, np.abs(G.x) - (.232 - .1 * np.clip(.2 - G.z, 0, .3))), G.y + .015); h = smax(h, -obl, .03)
        u = np.where(G.x > px, (G.x - px) * .55 + G.z * -.15, (px - G.x) * .7) + G.y * .8; low = 1 - S(G.z, .42, .6); a = np.arctan2(G.x, G.y - .02)
        h = h + (1 - low) * (.0045 * np.sin(u * 64) + .002 * np.sin(u * 150)) + low * (.005 * np.sin(a * 24 + 2.2 * np.sin(4 * G.z)) + .002 * np.sin(a * 58 + 2 * G.z)); h = smax(h, -np.maximum(np.maximum(np.abs(G.x - px - .04 * G.y) - .004, .6 - G.z), G.y - .1), .012)
        out.append(G.mesh(h, 'vlasy', mat(hr, 'blond'), 1)); mi = mat('#0d0f12', 'plast')
        out.append(G.mesh(G.path([(-.235, -.12, .2), (-.19, -.225, .135), (-.115, -.285, .11)], .008, .01), 'mikrofon', mi, 1)); out.append(G.mesh(G.ell((-.105, -.29, .108), (.027, .022, .022)), 'pena', mat('#17191d', 'plst'), 1))
    return dict(her=True, long=True, dress=dress, face=human(dict(top=.9, her=True, nose=(.026, .036, .024), brow=.0088), hair, host=True, iris='#2f7fb5', brow='#8a5f2c', lids=(.55, .7)), hand_mat=sk, hand_size=.95, legs=sk, shoe=mat('#15161a', 'lak'), sole='#15161a', wrinkle=.0014, pev=.86)
def _k_ose(d):
    d = A(d, float) / np.linalg.norm(d); h = np.cross(d, (0, 0, 1.)); h = h / np.linalg.norm(h); return np.stack([h, np.cross(d, h), d], 1)

KOSTYMY = {0: astronaut, 1: kral, 2: dino, 3: rocker, 4: detektiv, 5: carodejka, 6: robot, 7: pirat, 8: hasic, 9: kuchar, 10: upir, 11: kovboj, 'host': host, 'hostka': hostka}
from kostymy2 import DALSI  # noqa: E402
KOSTYMY.update(DALSI)
