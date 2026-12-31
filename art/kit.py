"""Low-poly modelling kit: lofted parts, a pixel-art atlas, one shared human skeleton and frame-by-frame poses.

Characters face -Y and are about 1.7 units tall. +X is the character's left.
"""
import math
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

ATLAS = 192
FACE_SIZE = (96, 44)
INK_LINE, HAIR_INK, FRINGE_INK = 0.011, 0.007, 0.0035
# The face texture is a strip of these, top to bottom. The game slides it to change expression.
EXPRESSIONS = ("open", "blink", "fierce", "done")
FPS = 12
INK = "1c1030"

HIP, WAIST, CHEST, NECK, CHIN = 0.92, 1.08, 1.24, 1.40, 1.44
SHOULDER = Vector((0.165, 0.0, 1.355))
ARM = Vector((math.sin(math.radians(20)), 0, -math.cos(math.radians(20))))
ELBOW = SHOULDER + ARM * 0.26
WRIST = ELBOW + ARM * 0.235
KNEE, ANKLE, LEG_X = 0.50, 0.09, 0.085

BONES = {  # name: (head, tail, parent)
    "hips": ((0, 0, HIP), (0, 0, WAIST), None),
    "spine": ((0, 0, WAIST), (0, 0, CHEST), "hips"),
    "chest": ((0, 0, CHEST), (0, 0, NECK), "spine"),
    "head": ((0, 0, NECK), (0, 0, 1.7), "chest"),
    # These trail behind the body on their own: see animate().
    "hair": ((0, 0.07, 1.68), (0, 0.12, 1.4), "head"),
    "cloth": ((0, 0.07, 1.39), (0, 0.12, 1.1), "chest"),
}
for side, sign in (("L", 1), ("R", -1)):
    flip = lambda v: (v[0] * sign, v[1], v[2])
    BONES[f"arm{side}"] = (flip(SHOULDER), flip(ELBOW), "chest")
    BONES[f"fore{side}"] = (flip(ELBOW), flip(WRIST), f"arm{side}")
    BONES[f"hand{side}"] = (flip(WRIST), flip(WRIST + ARM * 0.09), f"fore{side}")
    BONES[f"thigh{side}"] = ((sign * LEG_X, 0, HIP), (sign * LEG_X, 0, KNEE), "hips")
    BONES[f"shin{side}"] = ((sign * LEG_X, 0, KNEE), (sign * LEG_X, 0, ANKLE), f"thigh{side}")
    BONES[f"foot{side}"] = ((sign * LEG_X, 0, ANKLE), (sign * LEG_X, -0.12, 0.02), f"shin{side}")


def rgb(value):
    return tuple(int(value[i:i + 2], 16) for i in (0, 2, 4))


def mix(a, b, t):
    a, b = rgb(a), rgb(b)
    return "".join(f"{round(x + (y - x) * t):02x}" for x, y in zip(a, b))


def ramp(base, shadow="2a1458", light="fff3c4"):
    """Dark to light. Shadows lean purple and lights lean warm, like cel paint."""
    return [mix(base, shadow, 0.52), mix(base, shadow, 0.27), base, mix(base, light, 0.2)]


BAYER = ((0, 8, 2, 10), (12, 4, 14, 6), (3, 11, 1, 9), (15, 7, 13, 5))


class Region:
    """A rectangle of the atlas. (0, 0) is its top left texel; the middle column faces forward."""

    def __init__(self, atlas, x, y, w, h):
        self.atlas, self.x, self.y, self.w, self.h = atlas, x, y, w, h

    def dot(self, x, y, color):
        if 0 <= y < self.h:
            self.atlas.pixels[self.y + int(y)][self.x + int(x) % self.w] = rgb(color)

    def rect(self, x, y, w, h, color):
        for row in range(int(y), int(y + h)):
            for col in range(int(x), int(x + w)):
                self.dot(col, row, color)

    def band(self, y, h, color):
        self.rect(0, y, self.w, h, color)

    def rows(self, x, y, lines, colors):
        for r, line in enumerate(lines):
            for c, key in enumerate(line):
                if key in colors:
                    self.dot(x + c, y + r, colors[key])

    def shade(self, base, top=0, bottom=None, contrast=1.0):
        """Fills rows with dithered light: bright at the front and top, dark at the back and bottom."""
        tones = ramp(base)
        bottom = self.h if bottom is None else bottom
        for y in range(int(top), int(bottom)):
            fall = (y - top) / max(1, bottom - top - 1)
            for x in range(self.w):
                front = math.cos(((x + 0.5) / self.w - 0.42) * 2 * math.pi)
                level = 1.75 + contrast * (front * 0.75 - fall * 0.9 + 0.3)
                level += (BAYER[y % 4][x % 4] / 16 - 0.5) * 0.45
                self.dot(x, y, tones[max(0, min(3, round(level)))])

    def strands(self, base, tip=None, shine=(0.2, 0.36)):
        """Hair: clean clumps with a jagged band of shine, fading into the tip color."""
        for y in range(self.h):
            t = (y + 0.5) / self.h
            for x in range(self.w):
                fade = max(0.0, min(1.0, (t - 0.45) / 0.5 + (BAYER[y % 4][x % 4] / 16 - 0.5) * 0.3))
                tones = ramp(mix(base, tip, round(fade * 3) / 3) if tip else base)
                seed = (x * 5 + x // 4 * 3) % 9
                level = 1 if seed == 0 else 2
                if shine[0] < t - (x % 4) * 0.025 < shine[1] and seed != 0:
                    level = 3
                color = mix(tones[3], "ffffff", 0.35) if level == 3 else tones[level]
                self.dot(x, y, color)


class Atlas:
    def __init__(self, width=ATLAS, height=ATLAS):
        self.width, self.height = width, height
        self.pixels = [[(255, 0, 255)] * width for _ in range(height)]
        self.x = self.y = self.shelf = 0

    def region(self, w, h):
        w, h = max(2, round(w)), max(2, round(h))
        if self.x + w > self.width:
            self.x, self.y, self.shelf = 0, self.y + self.shelf, 0
        assert self.y + h <= self.height, "atlas is full"
        spot = Region(self, self.x, self.y, w, h)
        self.x += w
        self.shelf = max(self.shelf, h)
        return spot

    def image(self, name):
        image = bpy.data.images.new(name, self.width, self.height)
        flat = []
        for row in reversed(self.pixels):
            for r, g, b in row:
                flat += (r / 255, g / 255, b / 255, 1)
        image.pixels = flat
        image.pack()
        return image


class Ring:
    def __init__(self, at, rx, ry, weights, ex=(1, 0, 0), ey=(0, 1, 0)):
        self.at, self.rx, self.ry = Vector(at), rx, ry
        self.weights = {weights: 1.0} if isinstance(weights, str) else weights
        self.ex, self.ey = Vector(ex), Vector(ey)


class Model:
    def __init__(self, name, size=1.0):
        self.name, self.size = name, size
        self.inks = []
        self.atlas = Atlas()
        self.face_atlas = Atlas(FACE_SIZE[0], FACE_SIZE[1] * len(EXPRESSIONS))
        self.verts, self.weights, self.faces, self.uvs, self.materials = [], [], [], [], []

    # Parts ---------------------------------------------------------------

    def loft(self, rings, sides, paint, density=52, size=None, by_height=False, face=False, ink=INK_LINE):
        """A closed tube through the rings, first ring at the top of its texture."""
        first_face = len(self.faces)
        length = [0.0]
        for a, b in zip(rings, rings[1:]):
            length.append(length[-1] + (abs(a.at.z - b.at.z) if by_height else max((a.at - b.at).length, abs(a.rx - b.rx))))
        around = 2 * math.pi * max((r.rx + r.ry) / 2 for r in rings)
        atlas = self.face_atlas if face else self.atlas
        region = atlas.region(*(size or (max(4, around * density), max(2, length[-1] * density))))
        paint(region)
        start = len(self.verts)
        for ring in rings:
            for s in range(sides):
                angle = ((s + 0.5) / sides - 0.5) * 2 * math.pi
                self.verts.append(ring.at + ring.ex * (math.sin(angle) * ring.rx) - ring.ey * (math.cos(angle) * ring.ry))
                self.weights.append(ring.weights)
                self.inks.append(ink)

        def uv(s, r):
            u = (region.x + 0.02 + (s + 0.5) / sides * (region.w - 0.04)) / atlas.width
            v = 1 - (region.y + 0.02 + length[r] / max(1e-6, length[-1]) * (region.h - 0.04)) / atlas.height
            return u, v
        for r in range(len(rings) - 1):
            for s in range(sides):
                n = (s + 1) % sides
                a, b = start + r * sides, start + (r + 1) * sides
                if s + 1 == sides:  # The seam: split so the texture wraps cleanly.
                    left, right = uv(s, r), uv(s, r + 1)
                    edge = (region.x + region.w - 0.02) / atlas.width
                    self._face([a + s, a + n, b + n, b + s], [left, (edge, left[1]), (edge, right[1]), right])
                else:
                    self._face([a + s, a + n, b + n, b + s], [uv(s, r), uv(n, r), uv(n, r + 1), uv(s, r + 1)])
        for r in (0, len(rings) - 1):
            ids = [start + r * sides + s for s in range(sides)]
            self._face(ids, [uv(sides // 2, r)] * sides)
        if face:
            for i in range(first_face, len(self.faces)):
                self.materials[i] = 1

    def lock(self, points, width, thickness, color, bone="head", center=(0, 0.01, 1.58), sides=4, tip=None, ink=HAIR_INK, paint=None, blunt=False):
        """A tapering lock of hair (or horn, or ribbon) through the points."""
        points = [Vector(p) for p in points]
        rings = []
        for i, point in enumerate(points):
            along = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
            out = (point - Vector(center))
            out = (out - along * out.dot(along)).normalized()
            share = i / (len(points) - 1)
            taper = 0.8 + share if share < 0.2 else (1 - share) ** 0.62 * 1.1
            if blunt:
                taper = max(taper, 0.92)
            rings.append(Ring(point, max(0.004, width * taper), max(0.004, thickness * taper), bone, ex=along.cross(out), ey=-out))
        self.loft(rings, sides, paint or (lambda t: t.strands(color, tip)), density=48, ink=ink)

    def plate(self, outline, at, thickness, color, bone="head", yaw=0.0):
        """A flat extruded shape facing forward."""
        region = self.atlas.region(2, 2)
        region.rect(0, 0, 2, 2, color)
        spot = ((region.x + 1) / ATLAS, 1 - (region.y + 1) / ATLAS)
        turn = Matrix.Rotation(yaw, 3, "Z")
        start, n = len(self.verts), len(outline)
        for depth in (0, thickness):
            for x, z in outline:
                self.verts.append(Vector(at) + turn @ Vector((x, depth, z)))
                self.weights.append({bone: 1.0})
                self.inks.append(INK_LINE * .7)
        self._face([start + i for i in range(n)], [spot] * n)
        self._face([start + n + i for i in range(n)], [spot] * n)
        for i in range(n):
            j = (i + 1) % n
            self._face([start + i, start + j, start + n + j, start + n + i], [spot] * 4)

    def _face(self, ids, uvs):
        self.faces.append(ids)
        self.uvs.append(uvs)
        self.materials.append(0)

    # Blender objects -----------------------------------------------------

    def build(self, head_scale=1.17):
        # Slightly large heads keep faces readable from the board camera.
        for i, weights in enumerate(self.weights):
            if "head" in weights or "hair" in weights:
                pivot = Vector((0, 0, 1.42))
                self.verts[i] = pivot + (self.verts[i] - pivot) * head_scale
        self.verts = [v * self.size for v in self.verts]
        rig = make_rig(self.name, self.size)
        skin = textured("skin", self.atlas.image(self.name))
        face = textured("face", self.face_atlas.image(f"{self.name}-face"))
        body = self._object("body", [skin, face], rig, False)
        self._object("ink", [bpy.data.materials.new("ink")], rig, True)
        return rig, body

    def _object(self, name, materials, rig, inflate):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts, [], self.faces)
        layer = mesh.uv_layers.new(name="uv")
        loop = 0
        for uvs in self.uvs:
            for uv in uvs:
                layer.data[loop].uv = uv
                loop += 1
        for material in materials:
            mesh.materials.append(material)
        if len(materials) > 1:
            mesh.polygons.foreach_set("material_index", self.materials)
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if inflate:  # An inside-out, slightly bigger copy: only its far side shows, as an ink line.
            bm.normal_update()
            normals = [v.normal.copy() for v in bm.verts]
            for v, normal, ink in zip(bm.verts, normals, self.inks):
                v.co += normal * ink
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bm.to_mesh(mesh)
        bm.free()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        for bone in BONES:
            obj.vertex_groups.new(name=bone)
        for i, weights in enumerate(self.weights):
            for bone, weight in weights.items():
                obj.vertex_groups[bone].add([i], weight, "REPLACE")
        obj.parent = rig
        obj.modifiers.new("rig", "ARMATURE").object = rig
        return obj


def textured(name, image):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    texture = nodes.new("ShaderNodeTexImage")
    texture.image, texture.interpolation = image, "Closest"
    links.new(texture.outputs["Color"], nodes["Principled BSDF"].inputs["Base Color"])
    return material


def make_rig(name, size=1.0):
    armature = bpy.data.armatures.new(name)
    rig = bpy.data.objects.new(name, armature)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for bone, (head, tail, parent) in BONES.items():
        edit = armature.edit_bones.new(bone)
        edit.head, edit.tail = Vector(head) * size, Vector(tail) * size
        if parent:
            edit.parent = armature.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    for bone in rig.pose.bones:
        bone.rotation_mode = "QUATERNION"
    return rig


def trailing(frames):
    """Hair and cloth lag one pose behind the body, unless a pose sets them itself."""
    result = []
    for i, (hold, pose) in enumerate(frames):
        before = frames[i - 1][1]
        turn = lambda p: sum(p.get(b, (0, 0, 0))[2] for b in ("hips", "spine", "chest"))
        lean = lambda p: sum(p.get(b, (0, 0, 0))[0] for b in ("hips", "spine", "chest"))
        rise = pose.get("move", (0, 0, 0))[2] - before.get("move", (0, 0, 0))[2]
        spin = (turn(before) - turn(pose) + 180) % 360 - 180
        clamp = lambda v, most: max(-most, min(most, v))
        # Hang from the body's lean, then swing with its movement.
        x = clamp(-lean(pose) * 0.7 - rise * 160 + abs(spin) * 0.25, 48)
        z = clamp(spin * 0.4, 40)
        auto = {"hair": (x - pose.get("head", (0, 0, 0))[0] * 0.6, clamp(spin * 0.2, 16), z), "cloth": (max(-6, x * 1.1), clamp(spin * 0.2, 16), z)}
        result.append((hold, {**auto, **pose}))
    return result


def animate(rig, name, frames, size=1.0):
    """frames: [(how many ticks it is held, {bone: (x, y, z) degrees, "move": (x, y, z)})].

    Angles are in the character's own axes: -x swings a limb forward, +x leans the body forward.
    """
    action = bpy.data.actions.new(name)
    rig.animation_data_create()
    rig.animation_data.action = action
    tick = 0
    frames = trailing(frames)
    for hold, pose in frames + [(1, frames[-1][1])]:
        for bone in rig.pose.bones:
            rest = bone.bone.matrix_local.to_3x3()
            turn = Euler([math.radians(a) for a in pose.get(bone.name, (0, 0, 0))]).to_matrix()
            bone.rotation_quaternion = (rest.inverted() @ turn @ rest).to_quaternion()
            bone.keyframe_insert("rotation_quaternion", frame=tick)
        hips = rig.pose.bones["hips"]
        hips.location = hips.bone.matrix_local.to_3x3().inverted() @ Vector(pose.get("move", (0, 0, 0))) * size
        hips.keyframe_insert("location", frame=tick)
        tick += hold
    curves = [c for layer in action.layers for strip in layer.strips for bag in strip.channelbags for c in bag.fcurves]
    for curve in curves:
        for key in curve.keyframe_points:
            key.interpolation = "CONSTANT"
    track = rig.animation_data.nla_tracks.new()
    track.name = name
    track.strips.new(name, 0, action)
    rig.animation_data.action = None
