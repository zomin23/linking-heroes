"""Frame-by-frame animations. Each entry is (ticks held at 12 fps, pose)."""


def pose(base=None, **bones):
    return {**(base or {}), **bones}


def mirrored(p):
    swap = {"L": "R", "R": "L"}
    result = {}
    for bone, (x, y, z) in p.items():
        if bone == "move":
            result[bone] = (-x, y, z)
        else:
            result[bone[:-1] + swap[bone[-1]] if bone[-1] in swap else bone] = (x, -y, -z)
    return result


# Shared ----------------------------------------------------------------------
# Every attack must land on tick 4: that's when the game shows the hit.

STAND = pose(
    armL=(8, 4, 0), foreL=(-22, 0, 0), armR=(-14, 6, 0), foreR=(-38, 0, 0),
    thighL=(-8, -6, 0), shinL=(12, 0, 0), footL=(-4, 0, 0), thighR=(5, 7, 0), shinR=(8, 0, 0), footR=(-10, 0, 0),
    chest=(0, 0, -8), head=(4, 0, 8),
)

_contact = pose(
    move=(0, 0, -0.03), hips=(8, 0, 6), spine=(10, 0, 0), chest=(6, 0, -14), head=(-14, 0, 6),
    thighL=(-58, 0, 0), shinL=(22, 0, 0), footL=(-8, 0, 0), thighR=(34, 0, 0), shinR=(42, 0, 0), footR=(30, 0, 0),
    armL=(48, 8, 0), foreL=(-72, 0, 0), armR=(-44, -4, 0), foreR=(-80, 0, 0),
)
_down = pose(
    move=(0, 0, -0.07), hips=(10, 0, 2), spine=(12, 0, 0), chest=(6, 0, -5), head=(-16, 0, 2),
    thighL=(-38, 0, 0), shinL=(48, 0, 0), thighR=(6, 0, 0), shinR=(96, 0, 0), footR=(25, 0, 0),
    armL=(22, 6, 0), foreL=(-80, 0, 0), armR=(-18, -4, 0), foreR=(-84, 0, 0),
)
_up = pose(
    move=(0, 0, 0.06), hips=(8, 0, -4), spine=(10, 0, 0), chest=(6, 0, 8), head=(-14, 0, -4),
    thighL=(12, 0, 0), shinL=(16, 0, 0), footL=(28, 0, 0), thighR=(-52, 0, 0), shinR=(84, 0, 0),
    armL=(-20, 6, 0), foreL=(-84, 0, 0), armR=(24, -4, 0), foreR=(-76, 0, 0),
)
_stream = dict(hair=(34, 0, 0), cloth=(48, 0, 0))
RUN = [(1, pose(p, **{b: (x + lift, y, z) for b, (x, y, z) in _stream.items()})) for p, lift in
       ((_contact, 0), (_down, 10), (_up, -8), (mirrored(_contact), 0), (mirrored(_down), 10), (mirrored(_up), -8))]

HURT = [
    (3, pose(STAND, move=(0, 0.09, -0.05), spine=(-16, 0, 10), chest=(-20, 0, 14), head=(24, 10, -8), armL=(-46, -30, 0), foreL=(-60, 0, 0), armR=(-40, 34, 0), foreR=(-50, 0, 0), thighL=(-30, -8, 0), shinL=(40, 0, 0))),
    (1, pose(STAND, move=(0, 0.04, -0.03), spine=(-6, 0, 4), chest=(-8, 0, 4), head=(12, 4, 0), armL=(-20, -14, 0), armR=(-24, 18, 0))),
]
_knees = dict(thighL=(-20, -10, 0), shinL=(118, 0, 0), footL=(40, 0, 0), thighR=(-14, 10, 0), shinR=(112, 0, 0), footR=(40, 0, 0))
DOWN = [
    (2, HURT[0][1]),
    (2, pose(move=(0, 0.05, -0.42), **_knees, spine=(12, 0, 0), chest=(14, 0, 0), head=(26, 0, 0), armL=(6, -4, 0), armR=(6, 4, 0))),
    (2, pose(move=(0, -0.1, -0.46), **_knees, hips=(20, 0, 0), spine=(30, 0, 0), chest=(26, 0, 0), head=(30, 0, 0), armL=(-20, -14, 0), armR=(-20, 14, 0))),
    (4, pose(move=(0, -0.1, -0.5), **_knees, hips=(28, 0, 0), spine=(38, 0, 0), chest=(32, 0, 0), head=(24, 14, 10), armL=(-50, -20, 0), foreL=(-20, 0, 0), armR=(-50, 20, 0), foreR=(-20, 0, 0))),
]

def nudge(base, **changes):
    """The same pose with a few bones turned a little further."""
    return {**base, **{bone: tuple(a + b for a, b in zip(base.get(bone, (0, 0, 0)), by)) for bone, by in changes.items()}}


def sway(base, hold, *steps):
    """A loop that breathes: base, then each nudge, held for `hold` ticks."""
    return [(hold, base)] + [(hold, nudge(base, **step)) for step in steps]


# Rill: eager swordsman --------------------------------------------------------

_guard = pose(
    move=(0, 0, -0.06), hips=(0, 0, 20), spine=(6, 0, 0), chest=(6, 0, 8), head=(-8, 0, -24),
    thighL=(-34, -10, 0), shinL=(38, 0, 0), footL=(-4, 0, 0), thighR=(18, 12, 0), shinR=(22, 0, 0), footR=(-24, 0, 0),
    armR=(8, 34, 0), foreR=(-26, 0, 0), handR=(34, 0, -34), armL=(-30, -22, 0), foreL=(-80, 0, 30),
)
# Up on his toes, ready to go.
RILL_IDLE = [
    (3, _guard), (2, nudge(_guard, move=(0, 0, .03), chest=(-3, 0, 0), armL=(5, 0, 0))), (1, nudge(_guard, move=(.012, 0, .12), chest=(-8, 0, 0), armL=(10, -4, 0), armR=(0, 6, 0), footL=(16, 0, 0), footR=(14, 0, 0))),
    (1, nudge(_guard, move=(.02, 0, .03), armL=(4, 0, 0))), (3, nudge(_guard, move=(.02, 0, -.045), chest=(6, 0, 4), head=(-2, 4, 0), armL=(-6, 0, 0))), (2, nudge(_guard, move=(.01, 0, .012), chest=(0, 0, 2))),
]
_lunge = dict(thighL=(-62, -8, 0), shinL=(58, 0, 0), footL=(4, 0, 0), thighR=(42, 10, 0), shinR=(18, 0, 0), footR=(-10, 0, 0))
RILL_ATTACK = [
    (1, pose(_guard, move=(0, .06, -.14), chest=(-8, 0, -34), spine=(-6, 0, -12), head=(8, 0, 12), armR=(-120, 20, 0), foreR=(-80, 0, 0))),
    (2, pose(move=(0, -.04, .3), hips=(-8, 0, 0), spine=(-16, 0, 0), chest=(-20, 0, 0), head=(16, 0, 0), armR=(-178, 6, 0), foreR=(-40, 0, 0), armL=(-170, -6, 0), foreL=(-46, 0, 0),
             thighL=(-60, -8, 0), shinL=(96, 0, 0), thighR=(10, 8, 0), shinR=(100, 0, 0), footR=(30, 0, 0))),
    (1, pose(_lunge, move=(0, -.14, .02), hips=(10, 0, 0), spine=(16, 0, 0), chest=(16, 0, 0), head=(-18, 0, 0), armR=(-136, -6, 0), foreR=(-6, 0, 0), handR=(66, 0, 0), armL=(-130, 6, 0), foreL=(-10, 0, 0))),
    (4, pose(_lunge, move=(0, -.18, -.24), hips=(14, 0, 0), spine=(20, 0, 0), chest=(16, 0, 0), head=(-36, 0, 0), armR=(-104, 6, 0), foreR=(-4, 0, 0), handR=(74, 0, 0), armL=(26, -34, 0), foreL=(-12, 0, 0))),
    (2, pose(_guard, move=(0, -.06, -.1))),
]
# Sword propped on his shoulder, hand behind his head, very pleased with himself.
_swagger = pose(
    hips=(0, -5, -14), spine=(-4, 4, 0), chest=(-4, 3, 4), head=(-4, -10, 14), armR=(-14, 26, 0), foreR=(-104, 0, 0), handR=(0, 26, 0), armL=(14, -116, 0), foreL=(16, -112, 0),
    thighL=(-10, -14, -10), shinL=(10, 0, 0), thighR=(2, 6, 0), shinR=(2, 0, 0), footR=(-4, 0, 0),
)
RILL_DONE = sway(_swagger, 4, dict(chest=(2, 0, 0), head=(4, 0, 0), handR=(5, 4, 0)), dict(chest=(3, 0, 0), head=(4, 14, 0), handR=(9, 8, 0)), dict(chest=(1, 0, 0), head=(3, 8, 0), handR=(3, 4, 0)))

# Nim: never stands still --------------------------------------------------------

_tiptoe = pose(
    move=(.03, 0, -.02), hips=(0, 7, 10), spine=(0, -7, 0), chest=(-4, -5, 6), head=(2, 9, -12), handR=(0, 0, 60), handL=(0, 0, -60), armR=(-20, 48, 0), foreR=(-84, 0, 0), armL=(-20, -48, 0), foreL=(-84, 0, 0),
    thighL=(-30, 2, 0), shinL=(64, 0, 0), footL=(34, 0, 0), thighR=(-2, 2, 0), shinR=(6, 0, 0), footR=(6, 0, 0),
)
_hop = mirrored(_tiptoe)
NIM_IDLE = [
    (2, _tiptoe), (2, nudge(_tiptoe, move=(0, 0, .035), armR=(-14, 8, 0), armL=(-14, -8, 0))), (1, nudge(_tiptoe, move=(-.03, 0, .06))),
    (2, _hop), (2, nudge(_hop, move=(0, 0, .035), armR=(-14, 8, 0), armL=(-14, -8, 0))), (1, nudge(_hop, move=(.03, 0, .06))),
]
_spin = pose(handR=(0, 0, 90), handL=(0, 0, 90), move=(0, 0, .1), chest=(-4, 0, 0), armR=(0, 74, 0), foreR=(0, 10, 0), armL=(0, -74, 0), foreL=(0, -10, 0), thighL=(-52, 0, 0), shinL=(96, 0, 0), footL=(30, 0, 0), thighR=(4, 0, 0), footR=(34, 0, 0))
NIM_ATTACK = [
    (1, pose(_spin, move=(0, .04, -.14), hips=(10, 0, -50), chest=(10, 0, -30), armR=(30, 20, 0), armL=(-60, 10, 0), thighL=(-50, -4, 0), shinL=(70, 0, 0), thighR=(-30, 4, 0), shinR=(64, 0, 0), footR=(-20, 0, 0))),
    (1, pose(_spin, hips=(0, 0, 60))), (1, pose(_spin, hips=(0, 0, 170), move=(0, 0, .18))), (1, pose(_spin, hips=(0, 0, 280), move=(0, 0, .18))),
    (1, pose(_spin, hips=(0, 0, 360), move=(0, -.05, .1))),
    (4, pose(move=(0, -.1, -.12), hips=(8, 0, 20), spine=(8, 0, 0), chest=(6, 0, 10), head=(-14, 0, -28), armR=(-86, 30, 0), foreR=(-6, 0, 0), armL=(30, -60, 0), foreL=(-10, 0, 0),
             thighL=(-60, -8, 0), shinL=(66, 0, 0), footL=(-4, 0, 0), thighR=(30, 10, 0), shinR=(24, 0, 0), footR=(-14, 0, 0))),
    (1, _tiptoe),
]
# Hands behind her back, rocking on her heels.
_rock = pose(
    move=(.03, 0, 0), hips=(0, 9, 10), spine=(-3, -8, 0), chest=(-6, -5, 0), head=(2, 18, -10), armR=(34, -4, 0), foreR=(10, -40, 0), handR=(0, 0, 60), armL=(34, 4, 0), foreL=(10, 40, 0), handL=(0, 0, -60),
    thighL=(-22, -6, 0), shinL=(40, 0, 0), footL=(30, 0, 0), thighR=(-2, -8, 0), shinR=(2, 0, 0),
)
NIM_DONE = [
    (3, _rock), (3, nudge(_rock, move=(0, -.03, .045), hips=(5, 0, 0), footL=(8, 0, 0), footR=(22, 0, 0), head=(0, -6, 0))), (3, nudge(_rock, head=(0, -22, 4))),
    (3, nudge(_rock, move=(0, .03, .008), hips=(-5, 0, 0), chest=(6, 0, 0), footL=(-10, 0, 0), footR=(-18, 0, 0), head=(2, -32, 6))),
]

# Moss: big, calm, always a little sleepy ------------------------------------------

# Leaning on his hammer, nodding off and catching himself.
_lumber = pose(
    move=(0, 0, -.03), hips=(0, 0, -8), spine=(5, 3, 0), chest=(5, 3, 4), head=(-4, 0, 6), armR=(-30, 14, 0), foreR=(-34, 0, 0), handR=(144, 0, 0), armL=(-4, -18, 0), foreL=(-18, 0, 0),
    thighL=(-12, -12, 0), shinL=(16, 0, 0), footL=(-4, 0, 0), thighR=(2, 12, 0), shinR=(12, 0, 0), footR=(-12, 0, 0),
)
MOSS_IDLE = [
    (6, _lumber), (5, nudge(_lumber, head=(3, 3, 0), chest=(2, 0, 0), handR=(-2, 0, 0))), (5, nudge(_lumber, head=(6, 7, 0), chest=(5, 2, 0), handR=(-5, 0, 0), move=(0, 0, -.01))), (4, nudge(_lumber, head=(10, 12, 0), chest=(7, 4, 0), handR=(-8, 0, 0), move=(0, 0, -.02))),
    (2, nudge(_lumber, head=(-14, 0, 0), chest=(-8, 0, 0), handR=(8, 0, 0), move=(0, 0, .015), armL=(-14, -12, 0))), (3, nudge(_lumber, head=(-6, -10, 0), chest=(-4, 0, 0), handR=(4, 0, 0))), (3, nudge(_lumber, head=(-3, 8, 0), chest=(-2, 0, 0), handR=(2, 0, 0))),
]
_heave = dict(thighL=(-40, -22, 0), shinL=(60, 0, 0), footL=(-14, 0, 0), thighR=(-30, 24, 0), shinR=(56, 0, 0), footR=(-20, 0, 0))
MOSS_ATTACK = [
    (1, pose(_heave, move=(0, .05, -.16), spine=(-6, 0, -10), chest=(-10, 0, -20), head=(4, 0, 20), armR=(-110, 16, 0), foreR=(-90, 0, 0), armL=(-100, 20, 0), foreL=(-80, 0, 0))),
    (2, pose(_heave, move=(0, .08, -.06), spine=(-18, 0, 0), chest=(-22, 0, 0), head=(18, 0, 0), armR=(-176, -4, 0), foreR=(-66, 0, 0), armL=(-176, 4, 0), foreL=(-66, 0, 0))),
    (1, pose(_heave, move=(0, -.06, -.1), spine=(16, 0, 0), chest=(16, 0, 0), head=(-10, 0, 0), armR=(-140, -10, 0), foreR=(-8, 0, 0), handR=(60, 0, 0), armL=(-140, 10, 0), foreL=(-8, 0, 0))),
    (5, pose(_heave, move=(0, -.1, -.3), thighL=(-74, -24, 0), shinL=(100, 0, 0), thighR=(-62, 26, 0), shinR=(96, 0, 0), spine=(28, 0, 0), chest=(20, 0, 0), head=(-34, 0, 0),
             armR=(-96, -12, 0), foreR=(-4, 0, 0), handR=(80, 0, 0), armL=(-92, 14, 0), foreL=(-6, 0, 0))),
    (2, pose(_lumber, move=(0, 0, -.12), chest=(16, 0, 0))),
]
# Sits down for a nap.
_nap = pose(
    move=(0, .1, -.79), hips=(-8, 0, 0), spine=(16, 0, 0), chest=(16, 0, 0), head=(6, 10, 0), thighL=(-116, -16, 0), shinL=(118, 0, 0), footL=(6, 0, 0), thighR=(-116, 16, 0), shinR=(118, 0, 0), footR=(6, 0, 0),
    armL=(-62, -10, 0), foreL=(-30, 0, 30), armR=(-58, 22, 0), foreR=(-24, 0, 0), handR=(40, 0, 70),
)
MOSS_DONE = sway(_nap, 6, dict(chest=(-4, 0, 0), head=(-6, 0, 0)), dict(chest=(-6, 0, 0), head=(-10, 2, 0)), dict(chest=(-2, 0, 0), head=(4, 0, 0)))

# Sable: unhurried and above it all --------------------------------------------------

_poise = pose(
    hips=(0, 9, 14), spine=(-2, -8, 0), chest=(-5, -6, 6), head=(-6, 9, -18), armR=(-8, 34, 0), foreR=(-44, 0, 0), handR=(-46, 6, -100), armL=(18, -46, 0), foreL=(-10, 112, 0),
    thighL=(-14, 4, 0), shinL=(18, 0, 0), footL=(-4, 0, 0), thighR=(2, 5, 0), shinR=(2, 0, 0), footR=(-4, 0, 0),
)
# Shifts her weight and looks down her nose; her hair drifts after her.
SABLE_IDLE = [
    (5, pose(_poise, hair=(2, 0, 0), cloth=(0, 0, 0))), (4, pose(nudge(_poise, chest=(3, 0, 0), hips=(0, -2, 0)), hair=(6, 4, 0), cloth=(5, 3, 0))), (4, pose(nudge(_poise, move=(-.015, 0, 0), hips=(0, -9, 0), spine=(0, 8, 0), chest=(4, 5, 0), head=(-4, -10, 0)), hair=(12, 14, 0), cloth=(14, 10, 0))),
    (5, pose(nudge(_poise, move=(-.02, 0, 0), hips=(0, -13, 0), spine=(0, 11, 0), chest=(2, 6, 0), head=(-5, -18, 12)), hair=(7, 3, 0), cloth=(5, 1, 0))), (4, pose(nudge(_poise, move=(-.01, 0, 0), hips=(0, -3, 0), chest=(1, 1, 0), head=(-2, -5, 4)), hair=(4, -4, 0), cloth=(2, -3, 0))),
]
_reap = dict(thighL=(-48, -14, 0), shinL=(54, 0, 0), footL=(-6, 0, 0), thighR=(30, 16, 0), shinR=(20, 0, 0), footR=(-20, 0, 0))
SABLE_ATTACK = [
    (2, pose(_reap, move=(0, .06, -.08), hips=(0, 0, -50), spine=(0, 0, -26), chest=(-4, 0, -30), head=(0, 0, 80), armR=(-50, 66, 0), foreR=(-30, 0, 0), armL=(-70, 30, 0), foreL=(-50, 0, 0))),
    (1, pose(_reap, move=(0, .06, -.12), hips=(0, 0, -64), spine=(0, 0, -30), chest=(-6, 0, -36), head=(0, 0, 96), armR=(-56, 78, 0), foreR=(-24, 0, 0), armL=(-76, 34, 0), foreL=(-50, 0, 0))),
    (1, pose(_reap, move=(0, -.08, -.14), hips=(6, 0, 10), spine=(8, 0, 10), chest=(8, 0, 12), head=(-8, 0, -20), armR=(-84, 10, 0), foreR=(-8, 0, 0), handR=(50, 0, 0), armL=(20, -40, 0))),
    (5, pose(_reap, move=(0, -.1, -.16), hips=(8, 0, 50), spine=(10, 0, 30), chest=(8, 0, 34), head=(-10, 0, -76), armR=(-96, -20, 0), foreR=(-6, 0, 0), handR=(56, 0, -20), armL=(40, -50, 0), foreL=(-20, 0, 0))),
    (2, pose(_poise, move=(0, 0, -.05))),
]
# Turns away and glances back over her shoulder, one hand flicking her hair.
_aloof = pose(
    hips=(0, 6, -128), spine=(-2, -5, 12), chest=(-4, -4, 18), head=(-2, 4, 52), armR=(-6, 24, 0), foreR=(-46, 0, 0), handR=(-48, 0, 0), armL=(-40, -60, 0), foreL=(-126, 0, 0),
    thighL=(-10, 0, 0), shinL=(16, 0, 0), thighR=(2, 5, 0), shinR=(2, 0, 0),
)
SABLE_DONE = sway(_aloof, 5, dict(chest=(2, 0, 0), foreL=(14, 0, 0)), dict(chest=(3, 0, 0), foreL=(34, 0, 0), armL=(0, -10, 0), head=(-2, 0, 4)), dict(chest=(2, 0, 0), foreL=(20, 0, 0), head=(-1, 0, 2)))

# Disco zombie ----------------------------------------------------------------

_legs = dict(thighL=(-16, -16, 0), shinL=(26, 0, 0), footL=(-8, 0, 0), thighR=(2, 12, 0), shinR=(8, 0, 0), footR=(-8, 0, 0))
_point = pose(_legs, move=(0.05, 0, -0.03), hips=(0, 9, 0), spine=(0, -8, 0), chest=(0, -10, -8), head=(4, 12, 10),
              armR=(0, 150, 0), foreR=(0, 8, 0), armL=(24, -30, 0), foreL=(-96, 0, 40))
_cross = pose(_legs, move=(0.03, 0, -0.07), hips=(4, 4, 0), spine=(4, -4, 0), chest=(8, 2, 14), head=(10, 4, -6),
              armR=(-60, 60, 0), foreR=(-50, 0, 0), armL=(24, -30, 0), foreL=(-96, 0, 40))
_low = pose(_legs, move=(0.05, 0, -0.04), hips=(0, 8, 0), spine=(2, -6, 0), chest=(6, 8, 24), head=(14, -4, -16),
            armR=(-34, -34, 0), foreR=(-10, 0, 0), armL=(24, -30, 0), foreL=(-96, 0, 40))
DANCE = []
for _p in (_point, _cross, _low, _cross):
    DANCE += [(2, _p), (1, pose(_p, move=(_p["move"][0], 0, _p["move"][2] - 0.035), head=(_p["head"][0] + 12, _p["head"][1], _p["head"][2])))]
DANCE += [(hold, mirrored(p)) for hold, p in DANCE]

GRAB = [
    (2, pose(_legs, move=(0, 0.05, -0.05), spine=(-10, 0, 0), chest=(-12, 0, 0), head=(-10, 14, 0), armL=(-120, -20, 0), foreL=(-50, 0, 0), armR=(-120, 20, 0), foreR=(-50, 0, 0))),
    (1, pose(_legs, move=(0, -0.08, -0.06), spine=(16, 0, 0), chest=(14, 0, 0), head=(-20, -8, 0), armL=(-96, -8, 0), foreL=(-10, 0, 0), armR=(-96, 8, 0), foreR=(-10, 0, 0))),
    (4, pose(_legs, move=(0, -0.12, -0.1), spine=(24, 0, 0), chest=(20, 0, 0), head=(-26, -14, 0), armL=(-70, 8, 0), foreL=(-24, 0, 0), armR=(-70, -8, 0), foreR=(-24, 0, 0))),
]

CLIPS = {
    "rill": {"idle": RILL_IDLE, "attack": RILL_ATTACK, "done": RILL_DONE},
    "nim": {"idle": NIM_IDLE, "attack": NIM_ATTACK, "done": NIM_DONE},
    "moss": {"idle": MOSS_IDLE, "attack": MOSS_ATTACK, "done": MOSS_DONE},
    "sable": {"idle": SABLE_IDLE, "attack": SABLE_ATTACK, "done": SABLE_DONE},
    "disco-zombie": {"idle": DANCE, "attack": GRAB},
}
for _clips in CLIPS.values():
    _clips.update(run=RUN, hurt=HURT, down=DOWN)
