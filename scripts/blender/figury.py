"""Postavy: 0–19 soutěžící (pořadí jako AVATARS), 'host' moderátor. Dívají se k -Y, stojí na z=0."""
import numpy as np, bpy
from hlina import Grid, rot, smin, smax, mat, lin

A = np.array
PEV = .5                       # výška pasu soutěžícího
HV = .0075                     # jemnost hlavy

def vec(v): v = np.array(v, float); return v / (np.linalg.norm(v) + 1e-9)
def ik(sh, target, a, b, hint):
    sh, t = A(sh, float), A(target, float); d = t - sh; L = np.linalg.norm(d); m = (a + b) * .995
    if L > m: t = sh + d / L * m; L = m
    u = d / np.linalg.norm(d); c = (a * a + L * L - b * b) / (2 * a * L); h = A(hint, float); h = vec(h - (h @ u) * u)
    return sh + u * a * c + h * a * np.sqrt(max(0, 1 - c * c)), t

# ---------- ruka ----------
def hand(wrist, d, n, side, kind, m, size=1.):
    """d = směr prstů, n = kam kouká dlaň."""
    d = vec(d); n = vec(A(n) - (A(n) @ d) * d); u = np.cross(d, n) * side; w = A(wrist); k = size
    c = w + d * .05 * k; G = Grid(c - .17 * k, c + .17 * k, .0055)
    P = lambda a, b, e: w + (d * a + u * b + n * e) * k
    R = np.stack([u, n, d], 1)
    s = G.ell(P(.052, 0, 0), (.052 * k, .03 * k, .055 * k), R); s = smin(s, G.cap(P(-.05, 0, 0), P(.02, 0, 0), .036 * k, .037 * k), .03)
    curl = {'open': (.12, .2), 'flat': (.02, .05), 'fist': (1.5, 1.7), 'rest': (.5, .55), 'point': (1.5, 1.7), 'grip': (.9, 1.0)}[kind]
    for i, x in enumerate((-.032, -.0, .032)):
        b1, b2 = curl if not (kind == 'point' and i == 0) else (.05, .05)
        spread = (x * (3.4 if kind == 'open' else .8)); L = .046 if i != 1 else .052
        d1 = np.cos(b1) * A([1, spread, 0]) + np.sin(b1) * A([0, 0, 1]); d2 = np.cos(b1 + b2) * A([1, spread, 0]) + np.sin(b1 + b2) * A([0, 0, 1])
        p0 = A([.082 - abs(x) * .25, x, .0]); p1 = p0 + d1 * L; p2 = p1 + d2 * L * .8
        s = smin(s, G.path([P(*p0), P(*p1), P(*p2)], [.0205 * k, .0185 * k, .0165 * k], .008), .012)
    t = {'fist': [(.03, -.045, .012), (.068, -.04, .04), (.085, -.008, .05)], 'grip': [(.025, -.045, .01), (.06, -.06, .035), (.09, -.045, .05)], 'point': [(.03, -.045, .012), (.068, -.04, .04), (.08, -.0, .05)]}.get(kind, [(.022, -.04, .008), (.055, -.072, .02), (.092, -.085, .022)])
    s = smin(s, G.path([P(*q) for q in t], [.022 * k, .019 * k, .0165 * k], .01), .018)
    return G.mesh(s, 'ruka', m, 2)

# ---------- hlava ----------
SKIN = '#f0b088'
def blush(base, host=False):
    b = lin(base); r = np.clip(b * A([1.02, .62, .58]), 0, 1)
    def f(V):
        t = sum(np.exp(-(((V[:, 0] - s * .165) / .075) ** 2 + ((V[:, 2] - .215) / .055) ** 2)) for s in (1, -1)) * .62 * (V[:, 1] < 0)
        t = t + np.exp(-(((V[:, 0]) / .045) ** 2 + ((V[:, 1] + .33) / .045) ** 2 + ((V[:, 2] - .26) / .045) ** 2)) * .5 + .45 * (np.abs(V[:, 0]) > .287)
        t = np.clip(t * (.6 if host else 1), 0, .8)[:, None]; return b * (1 - t) + r * t
    return f
class _Body: pass
def rty(f, e, opened):
    def g(V):
        c = f(V); p = _Body(); p.x, p.y, p.z = V[:, 0], V[:, 1], V[:, 2]; cut = mouth_shape(p, e)[0]; w = .0165 * np.clip(1.08 - (p.x / (.09 if not opened else .125)) ** 2, .1, 1)
        t = (1 / (1 + np.exp((cut - w) / .0022)) * (V[:, 1] < -.12))[:, None]; return c * (1 - t) + lin('#c8475c') * t
    return g
EYE = dict(x=.108, y=-.222, z=.345, r=.076)

def mouth_shape(G, e):
    """Ústa v rovině XZ: (řez, je otevřená)."""
    x, z = G.x, G.z; zz = .158
    if e in ('ok', 'mrk', 'zavreno'): c = zz - .002 + 3.6 * x * x; return np.sqrt((z - c) ** 2 + np.maximum(np.abs(x) - .076, 0) ** 2) - .0062, False
    if e == 'smutek': c = zz - .004 - 3.0 * x * x; return np.sqrt((z - c) ** 2 + np.maximum(np.abs(x) - .06, 0) ** 2) - .0066, False
    if e == 'usmev': c = zz - .004 + 4.2 * x * x; return np.sqrt((z - c) ** 2 + np.maximum(np.abs(x) - .092, 0) ** 2) - .0068, False
    if e in ('radost',): return smax(np.sqrt((x / .108) ** 2 + ((z - .186) / .098) ** 2) * .098 - .098, z - (.176 + 2.0 * x * x), .012), True
    if e == 'pul': return np.sqrt((x / .062) ** 2 + ((z - .158) / .026) ** 2) * .026 - .026, True
    if e == 'dokoran': return smax(np.sqrt((x / .076) ** 2 + ((z - .16) / .062) ** 2) * .062 - .062, z - .192, .02), True
    if e == 'o': return np.sqrt((x / .043) ** 2 + ((z - .155) / .047) ** 2) * .043 - .043, True
    if e == 'sok': return np.sqrt((x / .05) ** 2 + ((z - .145) / .062) ** 2) * .05 - .05, True
    if e == 'zuby': return np.maximum(np.abs(x) - .075, np.abs(z - .158) - .027) , True
def lidsup(G, d, c, r, up, low, tilt=0.):
    x, y, z = G.loc(c); L = G.ell(c, r + .0085)
    zz = z - .42 * (y + r) + tilt * x                      # víčko kopíruje oblouk oka
    d = smin(d, smax(L, -(zz - up * r), .006), .012)
    return smin(d, smax(L, (zz + low * r), .006), .012)

def head(par, spec, e='ok', gaze=(0, 0), skin=SKIN, host=False, extra=None, eyes=True, iris='#4a3018', brow='#3a2114', lids=(.5, .7)):
    G = Grid((-.56, -.55, -.12) if not spec.get('her') else (-.4, -.37, -.12), (.56, .56, spec.get('top', .95)) if not spec.get('her') else (.4, .4, .78), HV if not spec.get('her') else .0056); out = []
    EY = (dict(x=.1, y=-.218, z=.335, r=.06) if spec.get('her') else dict(x=.1, y=-.226, z=.335, r=.058)) if host else EYE
    k = .07; jaw = spec.get('jaw', (.215, .205, .17))
    d = G.ell((0, .015, .385), (.285, .275, .285)); d = smin(d, G.ell((0, -.045, .19), jaw), .13)
    for s in (1, -1): d = smin(d, G.ell((s * .145, -.165, .22), (.095, .085, .08)), .06)
    her = spec.get('her')
    if her:  # moderátorka: užší brada, plnější tváře, bez výrazných lícních kostí a nadočnicových oblouků
        d = G.ell((0, .02, .395), (.255, .262, .262)); d = smin(d, G.ell((0, -.045, .205), (.174, .187, .163)), .14); d = smin(d, G.ell((0, -.16, .078), (.066, .058, .045)), .09)
        for s in (1, -1): d = smin(d, G.ell((s * .13, -.165, .235), (.075, .065, .06)), .07)
    elif host:
        d = G.ell((0, .02, .4), (.258, .265, .262)); d = smin(d, G.ell((0, -.03, .2), (.205, .195, .175)), .12); d = smin(d, G.ell((0, -.165, .05), (.078, .06, .05)), .08)
        for s in (1, -1): d = smin(d, G.ell((s * .115, -.03, .115), (.06, .1, .06)), .1); d = smin(d, G.ell((s * .15, -.16, .245), (.07, .06, .045)), .07); d = smin(d, G.ell((s * .09, -.235, .425), (.075, .03, .022)), .05)
    if e in ('radost', 'usmev'):
        for s in (1, -1): d = smin(d, G.ell((s * .155, -.185, .245), (.066, .05, .046)), .04)
    cut, opened = mouth_shape(G, e); front = G.y + .06
    d = d if spec.get('her') else smin(d, G.ell((0, -.257, .135 if not opened else .1), (.05, .022, .016)), .03)
    if eyes:
        for s in (1, -1): d = smax(d, -G.ell((s * EY['x'], EY['y'] - .012, EY['z']), EY['r'] + .007), .035 if not spec.get('her') else .016)
    if her: d = d - .0075 * np.exp(-(np.maximum(cut, 0) / .0125) ** 2) * np.clip(1.15 - (G.x / (.092 if not opened else .13)) ** 2, 0, 1) * (G.y < -.12)      # plné rty
    base = d
    d = smax(d, -np.maximum(cut, front), .008)
    n = spec.get('nose', (.041, .046, .036)); d = smin(d, G.ell((0, -.3, .262), n), .035)
    if host: d = smin(d, G.cap((0, -.24, .36), (0, -.3, .268),   .017 if not her else .009, .027 if not her else .015), .035)
    for s in (() if spec.get('noears') else (1, -1)):
        q_ = .025 if host else 0; ear = G.ell((s * (.29 - q_), .03, .3), (.03, .056, .075), rot(0, 0, s * -.35)); ear = smax(ear, -G.ell((s * (.312 - q_), .012, .302), (.02, .034, .05)), .012); d = smin(d, ear, .025)
    up, low = {'mrk': (-.75, .72), 'zavreno': (-.75, .72), 'smutek': (.26, .74), 'radost': (.4, .42), 'usmev': (.42, .5), 'sok': (.8, .9), 'o': (.55, .75)}.get(e, lids)
    if her and up > 0: up, low = {'ok': .6, 'usmev': .56, 'radost': .54}.get(e, max(up, .66)), 1.3
    if eyes:
        for s in (1, -1): d = lidsup(G, d, (s * EY['x'], EY['y'], EY['z']), EY['r'], up, low, (.34 * s if e == 'smutek' else -.05 * s))
    out.append(G.mesh(d, 'hlava', mat(skin, 'kuze', True), 2, rty(blush(skin), e, opened) if her else blush(skin, host)))
    if opened:
        out.append(G.mesh(np.maximum(np.maximum(cut - .005, base + .02), front), 'pusa', mat('#4a0c14', 'kuze')))
        top = {'radost': .176, 'pul': .176, 'dokoran': .192, 'o': .19, 'sok': .197, 'zuby': .2}[e]
        teeth = np.maximum(np.maximum(cut - .002, base + .009), np.maximum(front, top - .03 - G.z)) if e != 'zuby' else np.maximum(np.maximum(cut - .002, base + .009), front)
        if e in ('zuby',): teeth = np.maximum(teeth, -(np.abs(G.z - .158) - .0018))
        if e not in ('o', 'sok'): out.append(G.mesh(teeth, 'zuby', mat('#f5f3ec', 'plast'), 1))
        if e != 'zuby': out.append(G.mesh(np.maximum(np.maximum(G.ell((0, -.2, .108 if e != 'pul' else .132), (.055, .06, .028)), cut - .001), base + .012), 'jazyk', mat('#c9434e', 'kuze'), 2))
    if her:  # linka s řasami podél horního víčka, na vlastní jemné mřížce
        for s in (1, -1):
            c = A([s * EY['x'], EY['y'], EY['z']]); R_ = EY['r'] + .0108; g = Grid(c - A([.095, .1, .095]), c + A([.095, .09, .095]), .0032); pts = []
            for a in np.linspace(-1.02, 1.2, 12):   # úhel od vnitřního koutku k vnějšímu
                zz = up * EY['r'] * (1 if up > 0 else 1.)
                for _ in range(12): q = np.sqrt(max(R_ ** 2 - zz ** 2, 1e-5)); y = -np.cos(a) * q; zz = up * EY['r'] + .42 * (y + EY['r']) + .05 * s * (s * np.sin(a) * q); zz = np.clip(zz, -R_ * .95, R_ * .95)
                q = np.sqrt(max(R_ ** 2 - zz ** 2, 1e-5)); pts.append(c + A([s * np.sin(a) * q, -np.cos(a) * q, zz]))
            ln = g.path(pts, list(np.linspace(.0032, .0068, 12)), .004); e_ = pts[-1]; ln = np.minimum(ln, g.path([pts[-2], e_ + A([s * .008, -.004, .006 if up > 0 else -.001]), e_ + A([s * .024, -.004, .02 if up > 0 else .003])], [.0066, .0055, .0016], .004))
            for i_, l in ((6, .013), (8, .017), (10, .018)): p = pts[i_]; u = vec(p - c); ln = np.minimum(ln, g.cap(p, p + u * l * .8 + A([s * l * .35, 0, l * .7 if up > 0 else -l * .35]), .0048, .0014))
            out.append(g.mesh(ln, 'rasy', mat('#1f140f', 'plst'), 1))
    if eyes:
        for s in (1, -1):
            if spec.get('patch') == s: continue
            bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=32, radius=EY['r']); o = bpy.context.object; bpy.ops.object.shade_smooth(); o.location = (s * EY['x'], EY['y'], EY['z']); o.rotation_euler = (gaze[1] + .03, 0, gaze[0] - s * .045); o.data.materials.append(mat(iris, 'oko')); out.append(o)
        if brow:
            lift, ang = {'radost': (.022, .1), 'usmev': (.014, .05), 'smutek': (.012, -.42), 'sok': (.05, .1), 'o': (.02, 0)}.get(e, (0, .05)); b = G.far(); th = spec.get('brow', .015)
            if host: lift -= .035 if not her else .026
            for s in (1, -1):
                q = [(s * .05, .474 + lift + (.022 if ang < -.2 else 0)), (s * .11, .487 + lift + (.0 if ang < -.2 else 0)), (s * .172, .458 + lift - (.02 if ang < -.2 else 0))]
                for (a0, a1), (r0, r1) in zip(zip(q, q[1:]), ((th, th * 1.15), (th * 1.15, th * .5))):
                    dx, dz = a1[0] - a0[0], a1[1] - a0[1]; tt = np.clip(((G.x - a0[0]) * dx + (G.z - a0[1]) * dz) / (dx * dx + dz * dz), 0, 1); b = np.minimum(b, np.sqrt((G.x - a0[0] - tt * dx) ** 2 + (G.z - a0[1] - tt * dz) ** 2) - (r0 + (r1 - r0) * tt))
            b = smax(smax(b, base - .015, .012), G.y + .05, .01); out.append(G.mesh(b, 'oboci', mat(brow, 'vlasy'), 2))
    if extra: extra(G, base, out)
    for o in out:
        if o: o.parent = par
    return out

# ---------- tělo ----------
def torso(par, c, pose, dress=None, host=False):
    big = c.get('fat', 1.); top = .62 if host else .5
    G = Grid((-.72, -.72, -.5 if c.get('long') else -.14), (.72, .62, 1.62), .0088 if not host else .0085)
    if host:
        d = G.ell((0, 0, .1), (.2, .135, .2)); d = smin(d, G.ell((0, 0, .38), (.235, .15, .21)), .12); d = smin(d, G.cap((-.2, .01, .535), (.2, .01, .535), .075), .09)
        SH, a, b, r = (.245, .01, .53), .285, .265, (.07, .056, .051)
        if c.get('her'):  # užší ramena, pas, boky, sukně ke kolenům
            d = G.ell((0, 0, .0), (.198, .15, .17)); d = smin(d, G.cap((0, 0, .14), (0, 0, .26), .118, .125), .11); d = smin(d, G.ell((0, .005, .37), (.178, .128, .16)), .1); d = smin(d, G.cap((-.145, .01, .52), (.145, .01, .52), .062), .09)
            for s in (1, -1): d = smin(d, G.ell((s * .072, -.09, .385), (.08, .066, .074)), .06)
            SH, a, b, r = (.192, .01, .522), .285, .265, (.054, .043, .037)
    else:
        d = G.ell((0, 0, .13), (.225 * big, .185 * big, .22)); d = smin(d, G.ell((0, 0, .34), (.205, .16, .2)), .12); d = smin(d, G.cap((-.155, .005, .455), (.155, .005, .455), .078), .1)
        SH, a, b, r = (.2, 0, .44), .235, .215, (.085, .074, .07)
    core = d; ar = G.far(); hands = []
    for s, key in ((-1, 'R'), (1, 'L')):
        t = pose[key]; tgt = A(t[0], float); hint = t[1] if len(t) > 1 and t[1] is not None else (s * .42, .45, -.8)
        sh = A([SH[0] * s, SH[1], SH[2]]); el, wr = ik(sh, tgt, a, b, hint)
        q = smin(G.cap(sh, el, r[0], r[1]), G.cap(el, wr, r[1], r[2]), .035); ar = np.minimum(ar, q)
        dr = vec(wr - el); hd = t[2] if len(t) > 2 and t[2] is not None else dr; hn = t[3] if len(t) > 3 and t[3] is not None else (-s * .3, -.4, -1)
        hands.append((s, el, wr, dr, hd, hn, t[4] if len(t) > 4 else 'rest'))
    amp = c.get('wrinkle', .0032); wr = amp * np.sin(46 * G.z + 5 * np.sin(13 * G.x) + 3 * np.sin(17 * G.y)) * (.5 + .5 * np.sin(9 * G.x + 7 * G.z))
    body = smin(core, ar, .055) + wr
    env = dict(G=G, core=core, arms=ar, body=body, hands=hands, r=r)
    out = []
    add = lambda f, m, sm=2, attr=None: (lambda o: out.append(o) if o else None)(G.mesh(f, 'dil', m, sm, attr))
    dress(env, add)
    k = 1.0 if not host else .98 if not c.get('her') else .92
    for s, el, wr_, dr, hd, hn, kind in hands: out.append(hand(wr_ + vec(hd) * .012, hd, hn, s, kind, c['hand_mat'], c.get('hand_size', 1.12) * k))
    for o in out:
        if o: o.parent = par
    return env

def legs(par, c, host=False, spread=0., bend=0.):
    h = c.get('pev', PEV) ; G = Grid((-.42, -.4, -.01), (.42, .34, h + .16), .008)
    m = c['legs']; r = ((.068, .043) if c.get('her') else (.088, .073)) if host else (.108, .094); x = (.075 if c.get('her') else .098) if host else .112; d = G.ell((0, .0, h + .02), (.185 if host else .21, .13 if host else .165, .12))
    for s in (1, -1): d = smin(d, smin(G.cap((s * x, 0, h - .02), (s * (x + spread * .5), -bend, h * .52), r[0], r[0] * .9), G.cap((s * (x + spread * .5), -bend, h * .52), (s * (x + spread), .01, .1), r[0] * .9, r[1]), .03), .05)
    d = smax(d + (.003 if not c.get('her') else 0) * np.sin(60 * G.z + 6 * np.sin(20 * G.x)) * np.exp(-((G.z - .17) / .12) ** 2), -(G.z - .075), .01)
    o = [G.mesh(d, 'nohy', m, 2)]
    sh, so = G.far(), G.far()
    for s in (1, -1):
        X = s * (x + spread); R = rot(0, 0, s * .16)
        if c.get('her'): f = smin(G.ell((X, -.075, .045), (.056, .11, .045), R), G.ell((X, .035, .085), (.05, .06, .065)), .05); f = np.minimum(f, G.cap((X, .065, .0), (X, .055, .08), .016, .026))
        elif c.get('boot'): f = smin(G.ell((X, -.065, .06), (.082, .15, .075), R), G.cap((X, .015, .08), (X, .01, c['boot']), .088, .1), .05); f = smax(f, G.z - c['boot'], .01)
        else: f = smin(G.ell((X, -.06, .055), (.078, .155, .068), R), G.ell((X, .035, .08), (.074, .085, .075)), .05)
        sh = np.minimum(sh, smax(f, -(G.z - .022), .006)); so = np.minimum(so, np.maximum(f - .009, np.abs(G.z - .014) - .013))
    o += [G.mesh(sh, 'boty', c['shoe'], 2), G.mesh(so, 'podrazky', mat(c.get('sole', '#141414'), 'plst'), 1)]
    for q in o:
        if q: q.parent = par

from kostymy import KOSTYMY  # noqa: E402

_c = {}
def build(kind, pose, heads=None):
    """Postaví postavu v dané póze a vrátí kořen i s prázdným kloubem hlavy."""
    c = _c.setdefault(kind, None) or _c.__setitem__(kind, KOSTYMY[kind]()) or _c[kind]; host = str(kind).startswith('host'); h = c.setdefault('pev', .88 if host else PEV)
    root = bpy.data.objects.new('postava', None); bpy.context.collection.objects.link(root)
    pel = bpy.data.objects.new('pas', None); bpy.context.collection.objects.link(pel); pel.parent = root; pel.location = (0, 0, h - pose.get('squat', 0)); lx, lz = pose.get('lean', (0, 0)); pel.rotation_euler = (-lx * -1, lz, pose.get('turn', 0))
    legs(root, c, host, pose.get('spread', .015), pose.get('squat', 0) * 1.2)
    torso(pel, c, pose, c['dress'], host)
    neck = bpy.data.objects.new('krk', None); bpy.context.collection.objects.link(neck); neck.parent = pel; neck.location = (0, 0, .6 if host else .515); hx, hz, hr = pose.get('head', (0, 0, 0)); neck.rotation_euler = (hx, hr, hz)
    if host: neck.scale = (.8,) * 3
    key = (pose.get('face', 'ok'), pose.get('gaze', (0, 0)))
    if heads is None: c['face'](neck, *key)
    else:  # hlavy se mezi pózami nemění, stačí je přendat
        if key not in heads: heads[key] = [o for o in c['face'](neck, *key) if o]
        for k, list_ in heads.items():
            for o in list_: o.hide_render = k != key; o.parent = neck if k == key else None
    root['krk'] = neck.name
    return root
