"""What each character looks like. Colors are hex; textures are painted texel by texel."""
import math
from mathutils import Vector
from kit import FRINGE_INK, INK_LINE, ANKLE, ARM, CHIN, ELBOW, HIP, INK, KNEE, LEG_X, SHOULDER, WAIST, WRIST, Model, Ring, mix, ramp


def flip(v, sign):
    return Vector((v[0] * sign, v[1], v[2]))


# Shared body -----------------------------------------------------------------

# Eyes, seen on the left of the picture: the outer corner is on the left. The other eye is mirrored.
# K lash, k crease and lower lid, W white, D dark iris, I iris, L light iris, P pupil, H highlight.
EYES = {
    "round": ["...kkkkk..", "K.KKKKKKK.", "KKKKKKKKKK", ".KDDDDDDDK", ".WDHHDDDDW", ".WDHHDPDDW", ".WIIDPPIIW", ".WIIIPPIIW", "..IILLLHI.", "..ILLLLLI.", "...LLLLL..", "...kkkkk.."],
    "sharp": ["K.........", "KKKK......", "KKKKKKKK..", ".KKKKKKKKK", "..DHHDDDKK", "..DHHDPDW.", "..IIDPPIW.", "..IIIPPIW.", "..ILLLHI..", "...LLLL...", "...kkkk...", ".........."],
    "sleepy": ["..........", "..........", "...kkkkk..", ".kk....kk.", "KKKKKKKKKK", "K.DHHDDDDW", "..DHHPPDDW", "..IIIPPIIW", "..IILLLHI.", "...LLLLL..", "...kkkkk..", ".........."],
    "sultry": ["K.........", "KKK.......", ".KKKKKKKK.", "KKKKKKKKKK", "K.DDDDDDDK", "..DHHDDDW.", "..DHHPPDW.", "..IIIPPIW.", "..IILLLHI.", "..ILLLLLI.", "...LLLL...", "...kkkk..."],
    "shut": ["..........", "..........", "..........", "..........", "..........", "..........", "..........", "K........K", "KK......KK", ".KKKKKKKK.", "K..KKKK...", ".........."],
    "smile": ["..........", "..........", "..........", "..........", "...KKKK...", "..KKKKKK..", ".KKK..KKK.", "KKK....KKK", "KK......KK", "..........", "..........", ".........."],
    "wide": [".KKKKKKKK.", "KKKKKKKKKK", ".KWWWWWWWK", ".KWWDDDWW.", "..WDHHDWW.", "..WDHPDWW.", "..WDPPDWW.", "..WWIIIWW.", "..WWWWWWW.", "...WWWWW..", "...kkkkk..", ".........."],
    "lidded": ["..........", "..........", "..kkkkkk..", "K.........", "KKK.......", "KKKKKKKKKK", ".KKKKKKKKK", "..DHHPPDW.", "..IIIPPIW.", "..ILLLLI..", "...LLLL...", "...kkkk..."],
}
# Brows: rows above the eye, same direction as the eyes.
BROWS = {
    "calm": ["..BBBBB...", ".B.....BB."], "bold": [".BBBB.....", "..BBBBBBB.", "......BBBB"], "angry": ["BBB.......", ".BBBBBB...", "....BBBBBB", ".......BBB"],
    "soft": ["....BBBB..", "..BBB....."], "arched": ["..BBBB....", "BB....BBB."],
}
# Mouths, centered. M line, R inside, T teeth, F fang.
MOUTHS = {
    "small": ["M....M", ".MMMM."], "flat": [".MMMM."], "grin": ["M......M", "MTTTTTTM", ".MRRRRM.", "..MMMM.."], "cat": ["M..MM..M", ".MM..MM."],
    "shout": ["MMMMMMMM", "MTTTTTTM", "MRRRRRRM", ".MRRRRM.", "..MMMM.."], "smirk": ["......M", "MMMMMM."], "sleepy": ["..MM..", ".MRRM.", "..MM.."], "fang": ["MMMMMMMM", "MFTTTTFM", ".MRRRRM.", "..MMMM.."],
}


def draw_face(t, top, skin, iris, brow, eye, brows, mouth):
    """One expression: a 96x44 picture whose middle columns are the front of the face."""
    tones = ramp(skin, shadow="b0406a")
    warm = mix(skin, "ff6a78", .3)
    middle = t.w // 2
    t.rect(0, top, t.w, 44, skin)
    t.rect(0, top, t.w, 13, mix(skin, "c0507a", .16))  # Shadow cast by the hair.
    for x in range(0, t.w, 6):
        t.rect(x, top + 13, 3, 2, mix(skin, "c0507a", .16))
    t.rect(0, top + 41, t.w, 3, tones[1])
    lash = mix(INK, brow, .22)
    key = {"K": lash, "k": mix(skin, brow, .5), "W": "fffdfa", "D": mix(iris, INK, .55), "I": iris, "L": mix(iris, "ffffff", .34), "P": mix(iris, INK, .82), "H": "ffffff",
           "B": brow, "M": mix("7a2036", skin, .1), "R": "d8485e", "T": "ffffff", "F": "ffffff"}
    rows, brow_rows, lips = EYES[eye], BROWS[brows], MOUTHS[mouth]
    for flip_row, left in ((lambda r: r, middle - 12), (lambda r: r[::-1], middle + 2)):
        t.rows(left, top + 20, [flip_row(r) for r in rows], key)
        t.rows(left, top + 19 - len(brow_rows), [flip_row(r) for r in brow_rows], key)
    for x in (middle - 13, middle + 9):
        t.rect(x, top + 33, 4, 2, warm)
        t.rect(x + 1, top + 33, 1, 2, mix(warm, "ff4a68", .35))
    t.dot(middle, top + 34, tones[1])
    t.rows(middle - len(lips[0]) // 2, top + 36, lips, key)


def head(m, skin, iris, brow, faces, slim=1.0):
    """faces: one (eye, brows, mouth) per expression, in the order of EXPRESSIONS."""
    rings = [(1.715, .03, .04, .012), (1.698, .07, .08, .01), (1.655, .108, .117, .006), (1.60, .119, .124, 0), (1.55, .116, .118, -.003), (1.51, .103, .104, -.011),
             (1.478, .08 * slim, .082, -.026), (1.452, .05 * slim, .054, -.05), (1.433, .016, .02, -.08)]

    def paint(t):
        for i, (eye, brows, mouth) in enumerate(faces):
            draw_face(t, i * 44, skin, iris, brow, eye, brows, mouth)
    start = len(m.uvs)
    m.loft([Ring((0, y, z), rx, ry, "head") for z, rx, ry, y in rings], 14, paint, size=(96, 176), by_height=True, face=True)
    # Use the first expression; the game moves the texture to show the others.
    for i in range(start, len(m.uvs)):
        m.uvs[i] = [(u, 1 - (1 - v) / len(faces)) for u, v in m.uvs[i]]
    for x in (-1, 1):
        m.loft([Ring((x * .112, .012, 1.578), .012, .02, "head"), Ring((x * .124, .016, 1.55), .012, .024, "head"), Ring((x * .11, .008, 1.518), .008, .012, "head")], 5, lambda t: t.shade(skin, contrast=.4))
    m.loft([Ring((0, .005, 1.47), .04, .043, "head"), Ring((0, .008, 1.37), .05, .05, "chest")], 6, lambda t: t.shade(mix(skin, "a04a6a", .3), contrast=.4))


def arms(m, upper, fore, hand, width=1.0, cuff=None, spread=0.0):
    for sign, side in ((1, "L"), (-1, "R")):
        a, f, h = f"arm{side}", f"fore{side}", f"hand{side}"
        s, e, w = flip(SHOULDER, sign), flip(ELBOW, sign), flip(WRIST, sign)
        s, e, w = (v + Vector((sign * spread, 0, 0)) for v in (s, e, w))
        d = flip(ARM, sign)
        m.loft([Ring(s + Vector((-sign * .02, 0, .03)), .036 * width, .04 * width, a), Ring(s + d * .03, .054 * width, .055 * width, a), Ring(s + d * .15, .045 * width, .047 * width, a),
                Ring(e + d * .01, .038 * width, .04 * width, {a: .5, f: .5})], 6, upper)
        out = cuff or .031
        m.loft([Ring(e - d * .015, .038 * width, .04 * width, {a: .5, f: .5}), Ring(e + d * .07, .041 * width, .042 * width, f), Ring(w, out, out, f)], 6, fore)
        m.loft([Ring(w - d * .01, .022, .026, h), Ring(w + d * .035, .026 * width, .038 * width, h), Ring(w + d * .085, .02 * width, .032 * width, h), Ring(w + d * .11, .01, .016, h)], 5, hand)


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
        m.loft([Ring((x, .05, .05), .032, .04, f, **up), Ring((x, .0, .06), .043 * width, .06, f, **up), Ring((x, -.08, .04), .046 * width, .04 * width, f, **up), Ring((x, -.145, .025), .03, .022, f, **up)], 6, boot)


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


def hair_cap(m, color, front=1.66, back=1.45, side=1.52, puff=1.0):
    """A shell over the skull whose lower edge follows the hairline."""
    center, radii = Vector((0, .008, 1.585)), Vector((.126 * puff, .136 * puff, .142 * puff))
    region_rings, sides = [], 12
    for step in range(5):
        t = step / 4
        region_rings.append(Ring(center + Vector((0, 0, radii.z * math.cos(t * math.pi / 2))), 1, 1, "head"))
    first = len(m.verts)
    m.loft(region_rings, sides, lambda t: t.strands(color), size=(64, 18))
    for step in range(5):
        for s in range(sides):
            angle = ((s + .5) / sides - .5) * 2 * math.pi
            facing = math.cos(angle)
            edge = side + (front - side) * max(0, facing) ** 1.5 + (back - side) * max(0, -facing)
            low = math.asin(max(-.95, min(.95, (edge - center.z) / radii.z)))
            up = math.pi / 2 - (math.pi / 2 - low) * (.12 + .88 * step / 4)
            m.verts[first + step * sides + s] = center + Vector((math.sin(angle) * math.cos(up) * radii.x, -facing * math.cos(up) * radii.y, math.sin(up) * radii.z))


def fringe(m, color, part, locks, tip=None, blunt=False):
    """Clumps that fall from a parting. locks: (tip angle, tip height, width). Later clumps lie on top.

    Keep tips over the eyes above 1.60, so the lids stay visible.
    """
    root = math.radians(part)
    for i, (angle, end, width) in enumerate(locks):
        a, lift = math.radians(angle), .0035 * i
        near = root + (a - root) * .4
        at = lambda q, r, z: (math.sin(q) * (r + lift), .003 - math.cos(q) * (r + lift) * 1.05, z)
        top = 1.70 - abs(a - root) * .012
        m.lock([at(near, .062, 1.735), at(root + (a - root) * .62, .115, top + .012), at(root + (a - root) * .88, .137, top - .05), at(a, .138, (top - .05 + end) / 2 - .01), at(a * 1.03, .131, end)],
               width, .012, color, tip=tip, ink=FRINGE_INK, blunt=blunt)


def drape(color, trim=None):
    def paint(t):
        t.shade(color)
        if trim:
            t.band(t.h - 4, 2, trim)
    return paint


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
    tip = "ffc23d"
    head(m, skin, "e0531f", "a8380f", [("sharp", "bold", "small"), ("shut", "bold", "small"), ("sharp", "angry", "shout"), ("smile", "bold", "grin")])
    hair_cap(m, hair, puff=1.04)
    # Off-center part with one big swept clump.
    fringe(m, hair, -20, [(-88, 1.50, .05), (88, 1.49, .05), (-62, 1.55, .045), (66, 1.54, .05), (-40, 1.60, .036), (44, 1.605, .06), (12, 1.60, .062), (-14, 1.575, .026)], tip)
    for points, w in [(((0, .0, 1.70), (-.01, -.03, 1.79), (.03, -.05, 1.86), (.09, -.05, 1.9)), .06), (((.06, .0, 1.69), (.12, .0, 1.76), (.18, .01, 1.79), (.235, .02, 1.79)), .058), (((-.06, .0, 1.69), (-.11, .0, 1.77), (-.16, .02, 1.82), (-.215, .03, 1.835)), .058),
                      (((.0, .06, 1.69), (-.01, .12, 1.77), (.01, .19, 1.81), (.04, .25, 1.81)), .062), (((.09, .05, 1.64), (.155, .07, 1.67), (.2, .1, 1.665), (.245, .12, 1.64)), .052), (((-.09, .05, 1.64), (-.155, .07, 1.67), (-.2, .1, 1.67), (-.24, .13, 1.655)), .052),
                      (((.07, .1, 1.6), (.1, .16, 1.58), (.115, .2, 1.53), (.11, .225, 1.47)), .058), (((-.07, .1, 1.6), (-.1, .16, 1.58), (-.115, .2, 1.53), (-.11, .225, 1.47)), .058), (((0, .12, 1.58), (0, .18, 1.55), (0, .21, 1.49), (.01, .22, 1.42)), .06)]:
        m.lock(points, w, .03, hair, tip=tip)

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
    for x, end in ((.05, .84), (-.04, .98)):
        m.lock([(x, .08, 1.41), (x * 1.6, .15, 1.36), (x * 2, .19, 1.2), (x * 3, .22, 1.0), (x * 4.4, .28, end - .06)], .088, .012, red, bone="cloth", center=(0, 0, 1.2), ink=INK_LINE, paint=drape(red, gold))
    # Open jacket flaps.
    for x in (-1, 1):
        m.lock([(x * .075, -.085, 1.04), (x * .115, -.095, .96), (x * .165, -.085, .82), (x * .2, -.07, .66)], .085, .012, coat, bone="hips", center=(0, 0, .95), ink=INK_LINE, paint=drape(coat, gold))
        m.lock([(x * .06, .085, 1.04), (x * .08, .11, .95), (x * .13, .14, .78), (x * .18, .17, .54)], .1, .012, coat, bone="hips", center=(0, 0, .95), ink=INK_LINE, paint=drape(coat, gold))
    up = dict(ex=(1, 0, 0), ey=(0, 0, -1))
    m.loft([Ring(along_hand(-.09), .014, .014, "handR", **up), Ring(along_hand(.07), .014, .014, "handR", **up)], 4, solid("5a3222"))
    m.loft([Ring(along_hand(.07), .02, .075, "handR", **up), Ring(along_hand(.1), .02, .075, "handR", **up)], 4, solid(gold))
    m.loft([Ring(along_hand(.1), .01, .036, "handR", **up), Ring(along_hand(.58), .01, .034, "handR", **up), Ring(along_hand(.68), .003, .004, "handR", **up)], 4,
           lambda t: (t.shade("cfe4ff"), t.rect(0, 0, t.w // 2, t.h, "f7fbff")))
    return m


def nim():
    m = Model("nim")
    skin, hair, top, blue, pink = "ffdcc6", "46b8ff", "fbfbff", "2f7fe0", "ff5f9e"
    tip = "ff9ad8"
    head(m, skin, "2f8cff", "2a78c8", [("round", "soft", "cat"), ("shut", "soft", "cat"), ("round", "angry", "shout"), ("smile", "arched", "grin")], .92)
    hair_cap(m, hair, puff=1.04)
    # Airy gap in the middle, long curved clumps framing the face.
    fringe(m, hair, 3, [(-86, 1.42, .045), (86, 1.42, .045), (-64, 1.50, .036), (64, 1.50, .036), (-36, 1.60, .056), (40, 1.60, .056), (-12, 1.615, .03), (17, 1.625, .024)], tip)
    m.lock([(0, .01, 1.72), (.02, -.03, 1.79), (.07, -.06, 1.8), (.1, -.08, 1.76)], .016, .01, hair, center=(0, .05, 1.6))
    for x in (-1, 1):
        m.loft([Ring((x * .115, .05, 1.70), .034, .034, "head"), Ring((x * .145, .055, 1.67), .04, .04, "head")], 6, solid(pink))
        for y in (-1, 1):
            m.lock([(x * .125, .03, 1.70), (x * .15, .02 + y * .03, 1.73 + y * .02), (x * .19, .02 + y * .055, 1.75 + y * .03)], .026, .01, pink, center=(0, .05, 1.6))
        m.lock([(x * .115, .05, 1.69), (x * .22, .06, 1.69), (x * .275, .08, 1.56), (x * .27, .1, 1.38), (x * .25, .1, 1.2), (x * .275, .09, 1.05), (x * .33, .07, .95)], .07, .048, hair, bone="hair", center=(0, .05, 1.4), sides=5, tip=tip)
        m.lock([(x * .13, .07, 1.68), (x * .2, .11, 1.62), (x * .235, .14, 1.45), (x * .21, .15, 1.28), (x * .2, .16, 1.14)], .045, .035, hair, bone="hair", center=(0, .05, 1.4), tip=tip)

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
    arms(m, lambda t: (t.shade(skin), t.shade(top, bottom=t.h // 2), t.band(t.h // 2, 1, blue)), lambda t: (t.shade(skin), t.shade(top, top=t.h * .3), t.band(t.h - 3, 2, blue), t.band(round(t.h * .3), 1, pink)), solid(skin), .84, cuff=.078)
    # Oversized bow at the back.
    for x in (-1, 1):
        m.lock([(x * .01, .1, 1.09), (x * .11, .14, 1.18), (x * .23, .15, 1.2), (x * .3, .15, 1.13)], .075, .025, pink, bone="cloth", center=(0, 0, 1.1), ink=INK_LINE, paint=drape(pink))
        m.lock([(x * .01, .1, 1.08), (x * .07, .16, .96), (x * .12, .19, .8), (x * .16, .21, .66)], .05, .014, pink, bone="cloth", center=(0, 0, 1.0), ink=INK_LINE, paint=drape(pink, top))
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
    m = Model("moss", 1.06)
    skin, hair, tunic, cream, brown, leaf = "c98656", "6fc23c", "3f7a3a", "ffe9b8", "6b3f26", "b9f25a"
    tip = "d4ee62"
    head(m, skin, "3fa348", "3c6a1e", [("sleepy", "soft", "small"), ("shut", "calm", "small"), ("sharp", "angry", "shout"), ("shut", "soft", "sleepy")], 1.2)
    hair_cap(m, hair, front=1.66, puff=1.06)
    # Loose, fluffy layers that flick outwards.
    for angle, z, length, w in [(180, 1.64, .2, .065), (150, 1.63, .19, .06), (-150, 1.63, .19, .06), (120, 1.62, .16, .055), (-120, 1.62, .16, .055), (96, 1.62, .14, .05), (-96, 1.62, .14, .05), (165, 1.70, .13, .06), (-165, 1.70, .13, .06), (110, 1.70, .12, .055), (-110, 1.70, .12, .055)]:
        a = math.radians(angle)
        out = lambda r, h: (math.sin(a) * r, .01 - math.cos(a) * r, h)
        m.lock([out(.09, z + .03), out(.15, z), out(.168, z - length * .5), out(.165, z - length * .8), out(.2, z - length)], w, .026, hair, tip=tip)
    # Shaggy: one heavy clump leans over an eye.
    fringe(m, hair, 24, [(84, 1.51, .055), (-84, 1.52, .055), (58, 1.56, .05), (-58, 1.555, .056), (36, 1.622, .044), (-34, 1.606, .058), (-6, 1.628, .05), (14, 1.634, .034)], tip)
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
    torso(m, apron, chest=.222, waist=.176, hips=.165, depth=.142)
    m.loft([Ring((0, .005, 1.47), .07, .07, "head"), Ring((0, .01, 1.37), .095, .085, "chest")], 7, solid(skin))
    # A mantle of leaves over the shoulders.
    for row, (z, out, drop, count) in enumerate(((1.39, .235, .2, 9), (1.42, .19, .13, 8))):
        for i in range(count):
            a = math.radians(38 + (i + row * .5) * 284 / (count - 1))
            at = lambda r, h: (math.sin(a) * r * 1.2, .01 - math.cos(a) * r * .8, h)
            green = leaf if (i + row) % 3 == 0 else "6fae3a"
            m.lock([at(.07, z + .02), at(out * .75, z), at(out, z - drop * .5), at(out * 1.06, z - drop)], .062, .012, green, bone="chest", center=(0, 0, 1.2), ink=INK_LINE * .7, paint=drape(green))
    arms(m, lambda t: (t.shade(skin), t.shade(tunic, bottom=t.h * .45), t.band(round(t.h * .45), 1, leaf)), lambda t: (t.shade(skin), t.shade(cream, top=t.h * .55)), solid(skin), 1.6, cuff=.06, spread=.05)
    legs(m, solid(brown), tall_boot(brown, "9a6a3a", leaf, .45), boots("9a6a3a"), 1.42)
    up = dict(ex=(1, 0, 0), ey=(0, 0, -1))
    m.loft([Ring(along_hand(-.16, side=-.05), .022, .022, "handR", **up), Ring(along_hand(.62, side=-.05), .022, .022, "handR", **up)], 5, solid("a87440"))
    def wood(t):
        t.shade("c98a48")
        t.band(1, 3, leaf)
        t.band(t.h - 4, 3, leaf)
    m.loft([Ring(along_hand(.62, .235, -.05), .125, .125, "handR", ey=(0, 1, 0)), Ring(along_hand(.62, -.235, -.05), .125, .125, "handR", ey=(0, 1, 0))], 8, wood)
    return m


def sable():
    m = Model("sable")
    skin, hair, coat, pink, gold, black, pale = "f7dcd9", "54409a", "4b3890", "ff5cc4", "ffd35a", "2f2352", "e6dcff"
    tip = "e65cc8"
    head(m, skin, "e23aa8", "3a2a70", [("sultry", "arched", "flat"), ("shut", "arched", "flat"), ("sultry", "angry", "fang"), ("lidded", "arched", "smirk")], .9)
    hair_cap(m, hair, puff=1.04)
    # Straight-cut and high, with long blunt sidelocks.
    fringe(m, hair, 0, [(-86, 1.36, .042), (86, 1.36, .042), (-64, 1.44, .034), (64, 1.44, .034), (-38, 1.607, .04), (38, 1.607, .04), (-13, 1.603, .042), (13, 1.603, .042)], tip, blunt=True)
    for x, w, end in ((-.1, .06, 1.0), (-.055, .065, .88), (0, .07, .82), (.055, .065, .88), (.1, .06, 1.0)):
        m.lock([(x * .9, .1, 1.66), (x * 1.2, .15, 1.52), (x * 1.3, .165, 1.3), (x * 1.5, .16, 1.1), (x * 1.9, .2, end)], w, .024, hair, bone="hair", center=(0, 0, 1.3), tip=tip)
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
        for x in range(2, t.w, 6):
            t.rect(x, 4, 1, t.h - 8, ramp(coat)[0])
        # A pale front panel that widens downwards keeps her readable on the dark floor.
        for y in range(t.h):
            w = 4 + y // 4
            t.rect(t.w // 2 - w, y, w * 2, 1, pale if (y + 1) % 7 else mix(pale, coat, .3))
            t.dot(t.w // 2 - w - 1, y, gold)
            t.dot(t.w // 2 + w, y, gold)
        t.band(t.h - 5, 4, pink)
    skirt(m, 1.04, .6, .1, .225, coat_tail)
    arms(m, sleeve(coat, pink, 1), sleeve(coat, pink), solid(black), .88, cuff=.05)
    legs(m, solid(pale), tall_boot(pale, "6a4fb8", pink, .2), boots("6a4fb8"), .88)
    # A short cape off one shoulder.
    for i, angle in enumerate((60, 88, 116, 144, 172)):
        a = math.radians(angle)
        at = lambda r, h: (math.sin(a) * r * 1.15, -math.cos(a) * r * .85, h)
        m.lock([at(.06, 1.42), at(.17, 1.37), at(.235, 1.2), at(.27, 1.0 + (i % 2) * .05)], .085, .012, pink, bone="cloth", center=(0, 0, 1.2), ink=INK_LINE * .8, paint=drape(pink, pale))
    up = dict(ex=(1, 0, 0), ey=(0, 0, -1))
    m.loft([Ring(along_hand(-.42), .017, .017, "handR", **up), Ring(along_hand(.62), .017, .017, "handR", **up)], 5, solid("bda6f5"))
    blade = [(.6, -.04, .06), (.69, .14, .085), (.66, .34, .075), (.52, .52, .05), (.34, .62, .004)]
    m.loft([Ring(along_hand(d, z), .012, w, "handR", ex=(1, 0, 0), ey=(0, -.6, .8)) for d, z, w in blade], 4, lambda t: (t.shade(pink), t.rect(0, 0, t.w // 2, t.h, "ffd0f0")))
    return m


# Enemies ---------------------------------------------------------------------

def disco_zombie():
    m = Model("disco-zombie")
    skin, suit, shirt, gold, afro = "8ccf6e", "fff0d6", "ff4a94", "ffc62e", "7d35d6"

    head(m, skin, "e8c21f", "3f7a45", [("wide", "calm", "fang"), ("shut", "calm", "small"), ("wide", "angry", "shout"), ("shut", "calm", "fang")])
    # Star shades pushed down the nose, so the eyes still show.
    frame = [(math.sin(i * math.pi / 5) * (.05 if i % 2 == 0 else .024), math.cos(i * math.pi / 5) * (.05 if i % 2 == 0 else .024)) for i in range(10)]
    for x, color in ((-1, "ffe14d"), (1, "ff5fb0")):
        m.plate(frame, (x * .058, -.128, 1.665), .01, color, yaw=x * .3)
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
