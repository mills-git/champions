"""Renders the homepage's trophy line-up as a still image, for screens that don't get live 3D.

Run by the pipeline, not by hand:
  blender --background --factory-startup --python hero_poster.py -- output.webp scene.json

scene.json carries the line-up, camera and size from @champions/cabinet-layout, plus the file
for each design, so this always matches the live hero.
"""

import json
import math
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(__file__))
from hero_materials import plinth_material  # noqa: E402
from studio import set_world  # noqa: E402

def main():
    output, scene_file = sys.argv[sys.argv.index("--") + 1 :][:2]
    with open(scene_file, encoding="utf8") as handle:
        spec = json.load(handle)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    set_world()
    plinth = plinth_material()

    # The web uses Y-up and Blender Z-up: web (x, y, z) is Blender (x, -z, y), and turning about
    # the web's Y axis is turning about Blender's Z.
    for item in spec["lineup"]:
        holder = bpy.data.objects.new(item["design"], None)
        scene.collection.objects.link(holder)
        holder.location = (item["x"], 0, 0)
        holder.scale = (item["scale"],) * 3

        turntable = bpy.data.objects.new(f"{item['design']}-turn", None)
        scene.collection.objects.link(turntable)
        turntable.parent = holder
        turntable.rotation_euler = (0, 0, item["phase"])

        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=item["file"])
        for obj in set(bpy.data.objects) - before:
            if obj.parent is None:
                # Parenting without an inverse keeps each file's own offset, as three.js does.
                obj.parent = turntable

        bpy.ops.mesh.primitive_circle_add(vertices=48, radius=spec["plinthRadius"], fill_type="NGON")
        disc = bpy.context.active_object
        disc.parent = holder
        disc.location = (0, 0, -0.01)
        disc.data.materials.append(plinth)

    camera_spec = spec["camera"]
    camera_data = bpy.data.cameras.new("camera")
    camera_data.sensor_fit = "VERTICAL"
    camera_data.angle_y = math.radians(camera_spec["fov"])
    camera_data.clip_start = 0.1
    camera_data.clip_end = 30
    camera = bpy.data.objects.new("camera", camera_data)
    scene.collection.objects.link(camera)
    camera.location = (0, -camera_spec["distance"], camera_spec["height"])
    target = camera_spec["target"]
    aim = Vector((target["x"], -target["z"], target["y"])) - camera.location
    camera.rotation_euler = aim.to_track_quat("-Z", "Y").to_euler()
    scene.camera = camera

    scene.render.engine = "BLENDER_EEVEE"
    scene.render.film_transparent = True
    # The live view tone-maps with ACES Filmic; Blender's default (AgX) lifts dark colours.
    scene.view_settings.view_transform = "ACES 1.3"
    scene.render.resolution_x = spec["size"]["width"]
    scene.render.resolution_y = spec["size"]["height"]
    scene.render.filepath = output
    # WebP with transparency: small enough to send to phones as it is.
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.quality = 82
    bpy.ops.render.render(write_still=True)


main()
