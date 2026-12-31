"""Builds every character and exports it to src/assets. Run: blender --background --python art/build.py"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True

import bpy
import characters
import poses
from kit import FPS, animate

OUT = os.path.join(HERE, "..", "src", "assets")
HERO_CLIPS = {"idle": poses.IDLE, "run": poses.RUN, "attack": poses.ATTACK, "hurt": poses.HURT, "down": poses.DOWN, "spent": poses.SPENT}
ENEMY_CLIPS = {"idle": poses.DANCE, "attack": poses.GRAB, "hurt": poses.HURT, "down": poses.DOWN}


def export(make, clips):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS
    model = make()
    rig, body = model.build()
    for name, frames in clips.items():
        animate(rig, name, frames)
    path = os.path.join(OUT, f"{model.name}.glb")
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", export_animation_mode="NLA_TRACKS", export_force_sampling=True,
        export_optimize_animation_size=True, export_skins=True, export_yup=True,
    )
    print(f"BUILT {model.name}: {len(body.data.polygons)} faces, {os.path.getsize(path) // 1024} KB")


for make in characters.HEROES.values():
    export(make, HERO_CLIPS)
for make in characters.ENEMIES.values():
    export(make, ENEMY_CLIPS)
