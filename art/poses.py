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


# Heroes --------------------------------------------------------------------

STAND = pose(
    armL=(8, 4, 0), foreL=(-22, 0, 0), armR=(-14, 6, 0), foreR=(-38, 0, 0),
    thighL=(-8, -6, 0), shinL=(12, 0, 0), footL=(-4, 0, 0), thighR=(5, 7, 0), shinR=(8, 0, 0), footR=(-10, 0, 0),
    chest=(0, 0, -8), head=(4, 0, 8),
)
IDLE = [
    (4, STAND),
    (3, pose(STAND, move=(0, 0, -0.012), chest=(2, 0, -8), armL=(6, 1, 0), armR=(-16, 9, 0))),
    (4, pose(STAND, move=(0, 0, -0.022), chest=(4, 0, -8), head=(1, 0, 8), armL=(4, -1, 0), armR=(-18, 11, 0))),
    (3, pose(STAND, move=(0, 0, -0.012), chest=(2, 0, -8), armL=(6, 1, 0), armR=(-16, 9, 0))),
]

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
RUN = [(1, _contact), (1, _down), (1, _up), (1, mirrored(_contact)), (1, mirrored(_down)), (1, mirrored(_up))]

_wide = dict(thighL=(-46, -12, 0), shinL=(52, 0, 0), footL=(-6, 0, 0), thighR=(24, 14, 0), shinR=(26, 0, 0), footR=(-20, 0, 0))
ATTACK = [
    (1, pose(STAND, **_wide, move=(0, 0.03, -0.09), chest=(-4, 0, -30), spine=(0, 0, -14), head=(6, 0, 34), armR=(-150, 24, 0), foreR=(-60, 0, 0), armL=(-50, -14, 0))),
    (2, pose(STAND, **_wide, move=(0, 0.05, -0.11), chest=(-10, 0, -38), spine=(-4, 0, -18), head=(8, 0, 44), armR=(-172, 26, 0), foreR=(-74, 0, 0), armL=(-60, -18, 0))),
    (1, pose(STAND, **_wide, move=(0, -0.08, -0.11), chest=(14, 0, 14), spine=(10, 0, 8), head=(-6, 0, -14), armR=(-96, 6, 0), foreR=(-14, 0, 0), armL=(30, -26, 0))),
    (4, pose(STAND, **_wide, move=(0, -0.12, -0.14), chest=(20, 0, 34), spine=(14, 0, 18), head=(-14, 0, -40), armR=(-52, -22, 0), foreR=(-6, 0, 0), armL=(52, -30, 0))),
    (1, pose(STAND, **_wide, move=(0, -0.05, -0.07), chest=(10, 0, 12), spine=(6, 0, 6), head=(-6, 0, -12), armR=(-32, 0, 0), foreR=(-30, 0, 0))),
]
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
SPENT = [
    (6, pose(STAND, move=(0, 0, -0.05), spine=(10, 0, 0), chest=(10, 0, 0), head=(16, 0, 0), armL=(-6, 6, 0), foreL=(-8, 0, 0), armR=(-6, 0, 0), foreR=(-14, 0, 0), thighL=(-14, -6, 0), shinL=(24, 0, 0))),
    (6, pose(STAND, move=(0, 0, -0.065), spine=(12, 0, 0), chest=(13, 0, 0), head=(19, 0, 0), armL=(-9, 6, 0), foreL=(-8, 0, 0), armR=(-9, 0, 0), foreR=(-14, 0, 0), thighL=(-16, -6, 0), shinL=(28, 0, 0))),
]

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
