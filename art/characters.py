"""What each character looks like. Colors are hex; textures are painted texel by texel."""
import math
from mathutils import Vector
from kit import ANKLE, ARM, CHIN, ELBOW, HIP, INK, KNEE, LEG_X, SHOULDER, WAIST, WRIST, Model, Ring, mix, ramp


def flip(v, sign):
    return Vector((v[0] * sign, v[1], v[2]))


# Shared body -----------------------------------------------------------------

def head(m, skin, eyes, brows, female=False, paint=None):
    jaw = 0.066 if female else 0.076
    rings = [(1.705, .035, .045, .012), (1.68, .078, .09, .01), (1.635, .106, .117, .006), (1.575, .11, .117, 0),
             (1.52, .1, .104, -.006), (1.478, jaw, .078, -.022), (CHIN, .026, .03, -.062)]

    def face(t):
        t.shade(skin, contrast=.55)
        tones = ramp(skin)
        t.band(16, 2, tones[1])
        key = {"K": INK, "W": "ffffff", "I": eyes, "D": mix(eyes, INK, .6), "L": mix(eyes, "ffffff", .45), "B": brows, "p": mix(skin, "ff5a6a", .42)}
        left = [".BBB.", ".....", "KKKKK", ".WDDW", ".WDLW", ".WIIW", "p.KK.", "pp..."] if female else ["BBBB.", "....B", "KKKKK", ".WDDW", ".WILW", "..II.", ".....", "....."]
        t.rows(15, 5, left, key)
        t.rows(24, 5, [line[::-1] for line in left], key)
        t.dot(21, 13, tones[1])
        t.rect(21, 15, 2, 1, mix(skin, "8c1f35", .7))
    m.loft([Ring((0, y, z), rx, ry, "head") for z, rx, ry, y in rings], 10, paint or face, size=(44, 18), by_height=True)
    m.loft([Ring((0, .005, 1.47), .043, .046, "head"), Ring((0, .008, 1.37), .05, .05, "chest")], 6, lambda t: t.shade(mix(skin, "8a4a5a", .25)))


def arms(m, upper, fore, hand, width=1.0, cuff=None):
    for sign, side in ((1, "L"), (-1, "R")):
        a, f, h = f"arm{side}", f"fore{side}", f"hand{side}"
        s, e, w = flip(SHOULDER, sign), flip(ELBOW, sign), flip(WRIST, sign)
        d = flip(ARM, sign)
        m.loft([Ring(s + Vector((-sign * .02, 0, .03)), .036 * width, .04 * width, a), Ring(s + d * .03, .054 * width, .055 * width, a), Ring(s + d * .15, .045 * width, .047 * width, a),
                Ring(e + d * .01, .038 * width, .04 * width, {a: .5, f: .5})], 6, upper)
        out = cuff or .031
        m.loft([Ring(e - d * .015, .038 * width, .04 * width, {a: .5, f: .5}), Ring(e + d * .07, .041 * width, .042 * width, f), Ring(w, out, out, f)], 6, fore)
        m.loft([Ring(w - d * .01, .022, .026, h), Ring(w + d * .035, .026, .038, h), Ring(w + d * .085, .02, .032, h), Ring(w + d * .11, .01, .016, h)], 5, hand)


def legs(m, thigh, shin, boot, width=1.0, flare=None):
    for sign, side in ((1, "L"), (-1, "R")):
        t, s, f = f"thigh{side}", f"shin{side}", f"foot{side}"
        x = sign * LEG_X
        m.loft([Ring((x * .9, .005, HIP + .02), .078 * width, .088 * width, {"hips": .5, t: .5}), Ring((x, 0, .78), .076 * width, .084 * width, t), Ring((x, 0, .62), .06 * width, .066 * width, t),
                Ring((x, 0, KNEE), .05 * width, .054 * width, {t: .5, s: .5})], 7, thigh)
        end = flare or .036 * width
        m.loft([Ring((x, 0, KNEE + .015), .05 * width, .054 * width, {t: .5, s: .5}), Ring((x, .01, .37), .051 * width, .06 * width, s), Ring((x, .005, .2), .5 * (end + .05 * width), .5 * (end + .054 * width), s),
                Ring((x, 0, ANKLE - (.03 if flare else 0)), end, end * 1.15, s)], 7, shin)
        up = dict(ex=(1, 0, 0), ey=(0, 0, -1))
        m.loft([Ring((x, .05, .05), .032, .04, f, **up), Ring((x, .0, .06), .043, .06, f, **up), Ring((x, -.08, .04), .046, .04, f, **up), Ring((x, -.145, .025), .03, .022, f, **up)], 6, boot)


def torso(m, paint, chest=.15, waist=.105, hips=.125, depth=.098, bust=0.0):
    m.loft([
        Ring((0, .005, 1.405), .055, .05, "chest"), Ring((0, .005, 1.375), chest * .86, .07, "chest"), Ring((0, -bust * .4, 1.29), chest, depth + bust, "chest"),
        Ring((0, -bust * .3, 1.21), chest * .86, depth * .95 + bust * .7, {"chest": .6, "spine": .4}), Ring((0, 0, WAIST + .01), waist, depth * .8, "spine"),
        Ring((0, .005, .97), hips, depth * .98, "hips"), Ring((0, .005, HIP - .06), hips * .8, depth * .8, "hips"),
    ], 10, paint, size=(48, 30), by_height=True)


def skirt(m, top, bottom, r_top, r_bottom, paint, sides=10):
    middle = (top + bottom) / 2
    m.loft([Ring((0, .004, top), r_top, r_top * .82, "hips"), Ring((0, .004, middle), (r_top + r_bottom) * .53, (r_top + r_bottom) * .46, "hips"), Ring((0, .006, bottom), r_bottom, r_bottom * .88, "hips"),
            Ring((0, .006, bottom + .015), r_bottom * .5, r_bottom * .4, "hips")], sides, paint)


def hair_cap(m, color, front=1.645, back=1.45, side=1.52, puff=1.0):
    """A shell over the skull whose lower edge follows the hairline."""
    center, radii = Vector((0, .008, 1.585)), Vector((.126 * puff, .136 * puff, .142 * puff))
    region_rings, sides = [], 12
    for step in range(5):
        t = step / 4
        region_rings.append(Ring(center + Vector((0, 0, radii.z * math.cos(t * math.pi / 2))), 1, 1, "head"))
    first = len(m.verts)
    m.loft(region_rings, sides, lambda t: t.strands(color), size=(44, 14))
    for step in range(5):
        for s in range(sides):
            angle = ((s + .5) / sides - .5) * 2 * math.pi
            facing = math.cos(angle)
            edge = side + (front - side) * max(0, facing) ** 1.5 + (back - side) * max(0, -facing)
            low = math.asin(max(-.95, min(.95, (edge - center.z) / radii.z)))
            up = math.pi / 2 - (math.pi / 2 - low) * (.12 + .88 * step / 4)
            m.verts[first + step * sides + s] = center + Vector((math.sin(angle) * math.cos(up) * radii.x, -facing * math.cos(up) * radii.y, math.sin(up) * radii.z))


def fringe(m, color, locks):
    """locks: (angle from the front in degrees, length, sideways sweep)."""
    for angle, length, sweep in locks:
        a = math.radians(angle)
        at = lambda r, z, da=0.0: (math.sin(a + da) * r, .005 - math.cos(a + da) * r * 1.05, z)
        m.lock([at(.105, 1.695), at(.132, 1.655, sweep * .4), at(.13, 1.655 - length, sweep)], .036, .014, color)


def solid(color):
    return lambda t: t.shade(color)


def sleeve(color, trim, rows=2):
    def paint(t):
        t.shade(color)
        t.band(t.h - rows, rows, trim)
        t.band(t.h - rows, 1, mix(trim, "ffffff", .3))
    return paint


def boots(color, sole="2a2038"):
    def paint(t):
        t.shade(color)
        t.rect(0, 0, 2, t.h, sole)
        t.rect(t.w - 2, 0, 2, t.h, sole)
    return paint


def tall_boot(leg, color, trim, share=.35):
    def paint(t):
        top = round(t.h * share)
        t.shade(leg, bottom=top)
        t.shade(color, top=top)
        t.band(top, 2, trim)
        t.rect(t.w // 2 - 1, top + 4, 2, 1, trim)
        t.rect(t.w // 2 - 1, top + 8, 2, 1, trim)
    return paint


def along_hand(distance, forward=0.0, side=0.0):
    """A point near the right hand, where weapons are held pointing forward."""
    grip = flip(WRIST + ARM * .06, -1)
    return grip + Vector((side, -distance, forward))


# Heroes ----------------------------------------------------------------------

def rill():
    m = Model("rill")
    skin, hair, coat, shirt, pants, gold, red = "ffd0ab", "ff7326", "2c4a9e", "fff2dc", "394067", "ffcb45", "e63b3b"
    head(m, skin, "d8391f", "b8400f")
    hair_cap(m, hair, puff=1.04)
    fringe(m, hair, [(-58, .1, -.15), (-32, .075, -.2), (-8, .095, .12), (16, .07, .2), (38, .085, .2), (62, .1, .15)])
    for points, w in [(((0, -.03, 1.70), (.01, -.05, 1.80), (.05, -.06, 1.875)), .06), (((.05, .0, 1.69), (.12, .0, 1.77), (.19, .01, 1.81)), .055), (((-.05, .0, 1.69), (-.12, .0, 1.77), (-.18, .02, 1.83)), .055),
                      (((.0, .06, 1.69), (.0, .13, 1.78), (.02, .2, 1.83)), .06), (((.09, .05, 1.63), (.16, .08, 1.66), (.225, .11, 1.66)), .05), (((-.09, .05, 1.63), (-.16, .08, 1.66), (-.225, .11, 1.67)), .05),
                      (((.05, .1, 1.56), (.07, .17, 1.54), (.08, .22, 1.5)), .055), (((-.05, .1, 1.56), (-.07, .17, 1.54), (-.08, .22, 1.5)), .055)]:
        m.lock(points, w, .03, hair)

    def jacket(t):
        t.shade(coat)
        c = t.w // 2
        t.rect(c - 5, 2, 10, 16, shirt)
        for y in range(3, 18, 3):
            t.rect(c - 5, y, 10, 1, mix(shirt, "9a7fb0", .35))
        t.rect(c - 6, 2, 1, 17, gold)
        t.rect(c + 5, 2, 1, 17, gold)
        t.rect(c + 9, 8, 4, 1, gold)
        t.band(18, 3, "5a3222")
        t.rect(c - 2, 18, 4, 3, gold)
        t.shade(pants, top=21)
    torso(m, jacket, chest=.158, waist=.112)
    arms(m, sleeve(coat, gold), lambda t: (t.shade(skin), t.band(t.h - 6, 5, "5a3222"), t.band(t.h - 6, 1, gold)), solid(skin), 1.06)
    legs(m, solid(pants), tall_boot(pants, "7a4426", gold), boots("7a4426"), 1.04)
    m.loft([Ring((0, 0, 1.445), .07, .072, "chest"), Ring((0, 0, 1.415), .098, .095, "chest"), Ring((0, 0, 1.375), .092, .09, "chest")], 8, solid(red))
    m.lock([(.03, .09, 1.41), (.07, .17, 1.3), (.09, .22, 1.14), (.08, .27, .98)], .05, .012, red, bone="chest", center=(0, 0, 1.2))
    m.lock([(-.02, .09, 1.41), (-.03, .18, 1.32), (-.02, .24, 1.2)], .045, .012, red, bone="chest", center=(0, 0, 1.2))
    up = dict(ex=(1, 0, 0), ey=(0, 0, -1))
    m.loft([Ring(along_hand(-.09), .014, .014, "handR", **up), Ring(along_hand(.07), .014, .014, "handR", **up)], 4, solid("5a3222"))
    m.loft([Ring(along_hand(.07), .02, .075, "handR", **up), Ring(along_hand(.1), .02, .075, "handR", **up)], 4, solid(gold))
    m.loft([Ring(along_hand(.1), .01, .036, "handR", **up), Ring(along_hand(.58), .01, .034, "handR", **up), Ring(along_hand(.68), .003, .004, "handR", **up)], 4,
           lambda t: (t.shade("cfe4ff"), t.rect(0, 0, t.w // 2, t.h, "f7fbff")))
    return m


def nim():
    m = Model("nim")
    skin, hair, top, blue, pink = "ffdcc6", "46b8ff", "fbfbff", "2f7fe0", "ff5f9e"
    head(m, skin, "1f6fe0", "2f86d0", female=True)
    hair_cap(m, hair, puff=1.03)
    fringe(m, hair, [(-66, .17, -.05), (-40, .085, -.1), (-14, .07, -.1), (12, .09, .1), (38, .08, .1), (66, .17, .05)])
    for x in (-1, 1):
        m.loft([Ring((x * .115, .05, 1.69), .03, .03, "head"), Ring((x * .14, .055, 1.665), .036, .036, "head")], 6, solid(pink))
        m.lock([(x * .13, .05, 1.68), (x * .235, .07, 1.64), (x * .27, .09, 1.42), (x * .25, .1, 1.2), (x * .28, .09, 1.02)], .062, .045, hair, center=(0, .05, 1.4), sides=5)

    def blouse(t):
        t.shade(top)
        c = t.w // 2
        for i in range(7):
            t.rect(c - 7 + i, 1 + i, 2, 1, blue)
            t.rect(c + 5 - i, 1 + i, 2, 1, blue)
        t.rows(c - 3, 7, ["PP..PP", "PPPPPP", ".P..P.", ".P..P."], {"P": pink})
        t.rect(c, 13, 1, 5, mix(top, "8a7fc0", .4))
        t.band(18, 3, blue)
    torso(m, blouse, chest=.128, waist=.088, hips=.12, depth=.088, bust=.014)

    def pleats(t):
        t.shade(blue)
        for x in range(0, t.w, 4):
            t.rect(x, 0, 1, t.h, ramp(blue)[0])
        t.band(t.h - 5, 1, top)
    skirt(m, 1.05, .74, .1, .215, pleats)
    arms(m, lambda t: (t.shade(skin), t.shade(top, bottom=t.h // 2), t.band(t.h // 2, 1, blue)), lambda t: (t.shade(skin), t.shade(blue, top=t.h // 2), t.band(t.h // 2, 1, pink)), solid(skin), .84)
    legs(m, lambda t: (t.shade(skin), t.shade(top, top=t.h * .6), t.band(round(t.h * .6), 1, pink)), solid(top), boots(blue), .88)
    # A ring blade in each hand.
    for sign, hand in ((1, "handL"), (-1, "handR")):
        grip = flip(WRIST + ARM * .06, sign)
        for i in range(8):
            a, b = i * math.pi / 4, (i + 1) * math.pi / 4
            spot = lambda q, r: grip + Vector((0, -math.sin(q) * r, math.cos(q) * r))
            radial = lambda q: dict(ex=(1, 0, 0), ey=(0, -math.sin(q), math.cos(q)))
            m.loft([Ring(spot(a, .125), .012, .024, hand, **radial(a)), Ring(spot(b, .125), .012, .024, hand, **radial(b))], 4, solid("ffd84f" if i % 2 else "fff0a8"))
    return m


def moss():
    m = Model("moss")
    skin, hair, tunic, cream, brown, leaf = "c98656", "6fc23c", "3f7a3a", "ffe9b8", "6b3f26", "b9f25a"
    head(m, skin, "2f8a3a", "3a6a22")
    hair_cap(m, hair, front=1.65, puff=1.06)
    fringe(m, hair, [(-60, .09, -.1), (-34, .07, .15), (-10, .06, .15), (14, .07, .15), (40, .08, .1), (64, .1, .1)])
    for x, y, z, r in [(.09, .03, 1.69, .06), (-.09, .03, 1.69, .06), (0, .02, 1.73, .068), (.06, .1, 1.64, .065), (-.06, .1, 1.64, .065), (0, .12, 1.55, .06), (.115, .05, 1.59, .045), (-.115, .05, 1.59, .045)]:
        m.loft([Ring((x, y, z + r), r * .4, r * .4, "head"), Ring((x, y, z + r * .4), r, r, "head"), Ring((x, y, z - r * .5), r * .9, r * .9, "head"), Ring((x, y, z - r), r * .3, r * .3, "head")], 6, lambda t: t.strands(hair))
    for x in (-1, 1):
        m.lock([(0, .02, 1.78), (x * .06, .01, 1.85), (x * .14, 0, 1.86)], .035, .01, leaf, center=(0, .02, 1.7))

    def apron(t):
        t.shade(tunic)
        c = t.w // 2
        t.rect(c - 7, 5, 14, 14, brown)
        t.rect(c - 6, 6, 12, 12, mix(brown, "ffcf8a", .25))
        t.rect(c - 3, 9, 6, 5, brown)
        t.rows(c - 2, 10, [".LL.", "LLL.", "L..."], {"L": leaf})
        t.band(18, 3, brown)
        t.rect(c - 2, 18, 4, 3, cream)
        t.shade(brown, top=21)
    torso(m, apron, chest=.178, waist=.135, hips=.138, depth=.112)
    arms(m, lambda t: (t.shade(skin), t.shade(tunic, bottom=t.h * .45), t.band(round(t.h * .45), 1, leaf)), lambda t: (t.shade(skin), t.shade(cream, top=t.h * .55)), solid(skin), 1.24, cuff=.04)
    legs(m, solid(brown), tall_boot(brown, "9a6a3a", leaf, .45), boots("9a6a3a"), 1.14)
    up = dict(ex=(1, 0, 0), ey=(0, 0, -1))
    m.loft([Ring(along_hand(-.22), .017, .017, "handR", **up), Ring(along_hand(.48), .017, .017, "handR", **up)], 5, solid("8a5a30"))
    wood = lambda t: (t.shade("b8783c"), t.band(1, 2, leaf), t.band(t.h - 3, 2, leaf))
    m.loft([Ring(along_hand(.48, .16), .085, .085, "handR", ey=(0, 1, 0)), Ring(along_hand(.48, -.16), .085, .085, "handR", ey=(0, 1, 0))], 8, wood)
    return m


def sable():
    m = Model("sable")
    skin, hair, coat, pink, gold, black = "f7dcd9", "4a3a86", "35265f", "ff5cc4", "ffd35a", "241a3e"
    head(m, skin, "d42fa0", "2d2058", female=True)
    hair_cap(m, hair, puff=1.03)
    fringe(m, hair, [(-72, .24, 0), (-46, .1, -.05), (-18, .075, 0), (6, .075, 0), (30, .08, .05), (52, .1, .05), (74, .24, 0)])
    for x, w in ((-.09, .06), (-.03, .065), (.03, .065), (.09, .06)):
        m.lock([(x, .1, 1.6), (x * 1.3, .15, 1.4), (x * 1.5, .15, 1.15), (x * 1.8, .17, .92)], w, .022, hair, center=(0, 0, 1.3))
    for x in (-1, 1):
        m.lock([(x * .07, -.02, 1.69), (x * .115, -.03, 1.765), (x * .1, -.045, 1.83)], .028, .026, gold)

    def bodice(t):
        t.shade(coat)
        c = t.w // 2
        t.rect(c - 4, 1, 8, 4, skin)
        t.rect(c - 5, 5, 10, 1, pink)
        for y in range(7, 17, 3):
            t.rows(c - 2, y, ["P..P", ".PP."], {"P": pink})
        t.rect(c - 1, 5, 2, 2, gold)
        t.band(18, 2, pink)
    torso(m, bodice, chest=.13, waist=.086, hips=.122, depth=.09, bust=.018)

    def coat_tail(t):
        t.shade(coat)
        t.band(t.h - 3, 2, pink)
        for x in range(2, t.w, 6):
            t.rect(x, 4, 1, t.h - 8, ramp(coat)[0])
    skirt(m, 1.04, .6, .1, .225, coat_tail)
    arms(m, sleeve(coat, pink, 1), sleeve(coat, pink), solid(black), .88, cuff=.05)
    legs(m, solid(black), tall_boot(black, "4a3478", pink, .2), boots("4a3478"), .88)
    up = dict(ex=(1, 0, 0), ey=(0, 0, -1))
    m.loft([Ring(along_hand(-.42), .014, .014, "handR", **up), Ring(along_hand(.62), .014, .014, "handR", **up)], 5, solid("6a4fae"))
    blade = [(.62, .03, .05), (.68, .14, .055), (.64, .28, .045), (.52, .40, .03), (.4, .46, .004)]
    m.loft([Ring(along_hand(d, z), .009, w, "handR", ex=(1, 0, 0), ey=(0, -.6, .8)) for d, z, w in blade], 4, lambda t: (t.shade(pink), t.rect(0, 0, t.w // 2, t.h, "ffd0f0")))
    return m


# Enemies ---------------------------------------------------------------------

def disco_zombie():
    m = Model("disco-zombie")
    skin, suit, shirt, gold, afro = "8ccf6e", "fff0d6", "ff4a94", "ffc62e", "7d35d6"

    def face(t):
        t.shade(skin, contrast=.6)
        t.rect(15, 7, 14, 1, INK)
        t.rows(15, 7, ["KKKKK....KKKKK", "KYYYK....KPPPK", "KYWYK....KPWPK", ".KYK......KPK."], {"K": INK, "Y": "ffe14d", "P": "ff5fb0", "W": "ffffff"})
        t.rows(19, 13, ["KKKKKK", "KKWKKK", ".KKKK."], {"K": "4a1530", "W": "ffffff"})
        t.rows(28, 11, ["S.S", "SSS", "S.S"], {"S": "3f7a45"})
    head(m, skin, "000000", "000000", paint=face)
    curls = [(0, .03, 1.75, .15), (.12, .04, 1.72, .1), (-.12, .04, 1.72, .1), (.165, .06, 1.61, .085), (-.165, .06, 1.61, .085), (0, .13, 1.63, .125), (.07, -.03, 1.77, .09), (-.07, -.03, 1.77, .09)]
    for x, y, z, r in curls:
        def curl(t):
            t.shade(afro)
            for py in range(t.h):
                for px in range(t.w):
                    if (px * 3 + py * 5) % 7 == 0:
                        t.dot(px, py, ramp(afro)[3 if py < t.h / 2 else 0])
        m.loft([Ring((x, y, z + r), r * .45, r * .45, "head"), Ring((x, y, z + r * .5), r * .92, r * .92, "head"), Ring((x, y, z - r * .4), r * .95, r * .95, "head"), Ring((x, y, z - r * .9), r * .4, r * .4, "head")], 7, curl, density=34)

    def jacket(t):
        t.shade(suit)
        c = t.w // 2
        for y in range(1, 13):
            w = max(1, 6 - y // 2)
            t.rect(c - w, y, w * 2, 1, skin)
            t.rect(c - w - 2, y, 2, 1, shirt)
            t.rect(c + w, y, 2, 1, shirt)
        t.rows(c - 2, 8, [".GG.", "GWGG", ".GG."], {"G": gold, "W": "fff6c0"})
        t.rect(c + 8, 9, 4, 2, "6fae5a")
        t.band(18, 3, shirt)
        t.rect(c - 3, 17, 6, 4, gold)
        t.shade(suit, top=21)
    torso(m, jacket, chest=.158, waist=.108, hips=.122)
    for x in (-1, 1):
        m.lock([(x * .03, -.075, 1.385), (x * .1, -.09, 1.375), (x * .185, -.075, 1.35)], .035, .012, shirt, bone="chest", center=(0, 0, 1.3))
    arms(m, solid(suit), sleeve(suit, shirt), solid(skin), 1.0, cuff=.066)
    legs(m, solid(suit), lambda t: (t.shade(suit), t.band(t.h - 3, 2, shirt), t.rect(t.w // 2, 0, 1, t.h - 3, gold)), boots(shirt), 1.0, flare=.1)
    return m


HEROES = {"rill": rill, "nim": nim, "moss": moss, "sable": sable}
ENEMIES = {"disco-zombie": disco_zombie}
