"""Pózy soutěžících a moderátora. Ruka: (kam, směr lokte, směr prstů, kam kouká dlaň, tvar)."""
import math
def R(p, d=None, n=None, k='rest', hint=None): return (p, hint, d, n, k)
def rest(s, dx=0, dz=0): return R((s * .17 + dx, -.27, .23 + dz), (-s * .2, -1, -.1), (0, 0, -1), 'rest')
def up(s, x, z, y=-.08): return R((s * x, y, z), (s * .25, -.15, 1), (0, -1, 0), 'open', (s * 1, .1, -.2))
chin = lambda dz=0: R((-.075, -.3, .5 + dz), (.25, .12, 1), (.6, .8, -.1), 'fist', (-.5, -.3, -1))
SOUTEZICI = [
    dict(R=rest(-1), L=rest(1)),
    dict(R=rest(-1), L=rest(1), face='mrk'),
    dict(R=rest(-1, -.02, .01), L=rest(1, .02, -.01), head=(0, .32, .03), gaze=(.18, 0), lean=(0, .03)),
    dict(R=chin(), L=R((.02, -.25, .2), (-1, -.3, .1), (0, .2, -1), 'rest'), head=(.02, -.2, .1), gaze=(-.2, -.22), lean=(.03, -.03)),
    dict(R=chin(.012), L=R((.02, -.25, .2), (-1, -.3, .1), (0, .2, -1), 'rest'), head=(-.04, .12, -.06), gaze=(.2, -.25), lean=(.03, .02)),
    dict(R=R((-.2, -.3, .82), (.1, -.5, 1), (0, -1, -.4), 'open', (-1, .2, -.3)), L=rest(1), head=(.06, -.1, 0), lean=(-.06, -.02), face='o' if False else 'usmev'),
    dict(R=R((-.02, -.47, .33), (.1, -1, -.25), (0, -.1, -1), 'flat', (-.6, .3, -.3)), L=rest(1), head=(.1, 0, 0), lean=(.1, .02), face='usmev', squat=.02),
    dict(R=up(-1, .42, .84), L=up(1, .34, .93), head=(-.1, -.12, .08), lean=(-.04, -.07), face='radost'),
    dict(R=up(-1, .36, .92), L=up(1, .36, .92), head=(-.13, 0, 0), lean=(-.06, 0), face='radost'),
    dict(R=up(-1, .34, .93), L=up(1, .42, .84), head=(-.1, .12, -.08), lean=(-.04, .07), face='radost'),
    dict(R=up(-1, .4, .86), L=up(1, .4, .86), head=(-.08, 0, 0), lean=(-.02, 0), face='radost', squat=.035),
    dict(R=R((-.27, -.1, .06), (0, -.25, -1), (1, 0, 0), 'rest'), L=R((.27, -.1, .06), (0, -.25, -1), (-1, 0, 0), 'rest'), head=(.09, .1, .05), gaze=(0, .16), lean=(.1, .03), face='smutek'),
    dict(R=R((-.27, -.11, .05), (0, -.25, -1), (1, 0, 0), 'rest'), L=R((.27, -.11, .05), (0, -.25, -1), (-1, 0, 0), 'rest'), head=(.12, -.08, -.04), gaze=(0, .16), lean=(.13, .01), face='smutek'),
    dict(R=R((-.3, -.2, .62), (.15, -.1, 1), (.2, -1, .1), 'open', (-1, .1, -.5)), L=R((.3, -.2, .62), (-.15, -.1, 1), (-.2, -1, .1), 'open', (1, .1, -.5)), head=(.06, 0, 0), gaze=(0, .25), lean=(-.08, 0), face='sok', squat=.03),
    dict(R=R((-.06, -.3, .3), (.75, -.6, .3), (.3, .1, -1), 'rest'), L=R((.07, -.32, .33), (-.75, -.6, .3), (-.3, .1, -1), 'rest'), head=(.1, -.22, .1), gaze=(-.25, 0), lean=(.08, -.03), face='usmev'),
    dict(R=R((-.05, -.31, .33), (.75, -.6, .3), (.3, .1, -1), 'rest'), L=R((.06, -.3, .3), (-.75, -.6, .3), (-.3, .1, -1), 'rest'), head=(.1, .22, -.06), gaze=(.25, 0), lean=(.08, .03), face='usmev'),
]
karty = lambda dx=0, dz=0: R((-.19 + dx, -.29, .2 + dz), (.12, -1, .35), (.2, .3, 1), 'grip')
def mluvi(t):
    a = 2 * math.pi * t; s, c = math.sin(a), math.cos(a)
    return dict(R=karty(.01 * s, .012 * c), L=R((.33 + .07 * s, -.27 - .05 * c, .33 + .1 * c + .03 * s), (.25 + .3 * s, -.8, .55 + .25 * c), (-.35, -.35 * c, .9), 'open', (.8, .3, -.8)), head=(.02 + .035 * math.sin(2 * a), .1 * s, .035 * c), lean=(.03 + .015 * c, .025 * s), spread=.03)
MODERATOR = [
    dict(R=karty(), L=R((.27, -.2, .14), (-.1, -1, -.1), (-.6, 0, -.8), 'rest'), spread=.03),
    dict(R=karty(0, .008), L=R((.28, -.19, .15), (-.1, -1, -.05), (-.6, 0, -.8), 'rest'), head=(.01, .1, .02), lean=(0, .015), spread=.03),
    *[mluvi(i / 8) for i in range(8)],
    dict(R=R((-.5, -.2, .72), (-.35, -.4, 1), (.3, -1, .2), 'grip', (-1, .2, -.6)), L=R((.52, -.2, .7), (.4, -.4, 1), (-.3, -1, .2), 'open', (1, .2, -.6)), head=(-.06, 0, 0), lean=(-.04, 0), spread=.05),
    dict(R=R((-.47, -.22, .77), (-.3, -.4, 1), (.3, -1, .2), 'grip', (-1, .2, -.6)), L=R((.49, -.22, .76), (.35, -.4, 1), (-.3, -1, .2), 'open', (1, .2, -.6)), head=(-.09, .05, .04), lean=(-.05, .01), spread=.05, squat=.0),
    dict(R=karty(-.05, .06), L=R((.36, -.25, .5), (.3, -.35, 1), (-.4, -1, .1), 'open', (1, .2, -.7)), head=(-.05, -.05, -.05), lean=(-.08, 0), spread=.05),
    dict(R=karty(.03, .03), L=R((.1, -.33, .56), (-.15, -.2, 1), (.1, .9, .2), 'point', (.7, .1, -1)), head=(.06, -.08, .05), lean=(.06, -.02), spread=.03),
]
# výrazy podle nálady: zavřená pusa, tři otevření, mrknutí
USTA = {'ok': ('ok', 'pul', 'dokoran', 'o', 'mrk'), 'radost': ('usmev', 'pul', 'radost', 'dokoran', 'mrk'), 'sok': ('sok', 'pul', 'dokoran', 'o', 'mrk')}
def vyraz(i): return USTA['radost' if i in (10, 11) else 'sok' if i == 12 else 'ok']
