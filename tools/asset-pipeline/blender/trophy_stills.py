"""Renders one still image per trophy, for pages that show a trophy without live 3D.

Run by the pipeline, not by hand:
  blender --background --factory-startup --python trophy_stills.py -- jobs.json

jobs.json is a list of {"file": model.glb, "output": still.webp}. The camera frames each model by
its own size, so a tall cup and a small medal both fill the picture.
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

WIDTH, HEIGHT = 480, 560
FOV = math.radians(20)  # vertical
ELEVATION = math.radians(10)
MARGIN = 1.12


def bounds(objects):
    corners = [obj.matrix_world @ Vector(corner) for obj in objects if obj.type == "MESH" for corner in obj.bound_box]
    low = Vector(min(c[axis] for c in corners) for axis in range(3))
    high = Vector(max(c[axis] for c in corners) for axis in range(3))
    return low, high


def foot_radius(objects, low, height):
    """How far the base reaches from the trophy's axis, so the disc always shows around it."""
    points = [obj.matrix_world @ v.co for obj in objects if obj.type == "MESH" for v in obj.data.vertices]
    return max(math.hypot(p.x, p.y) for p in points if p.z <= low.z + height * 0.05)


def render(model, output):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    set_world()

    bpy.ops.import_scene.gltf(filepath=model)
    bpy.context.view_layer.update()
    low, high = bounds(scene.objects)
    radius = foot_radius(scene.objects, low, high.z - low.z) * 1.35

    bpy.ops.mesh.primitive_circle_add(vertices=48, radius=radius, fill_type="NGON")
    disc = bpy.context.active_object
    # Under the axis, not the middle of the bounds: a lopsided handle must not drag the disc off the base.
    disc.location = (0, 0, low.z - 0.005)
    disc.data.materials.append(plinth_material())
    bpy.context.view_layer.update()
    low, high = bounds(scene.objects)
    centre = (low + high) / 2

    half = math.tan(FOV / 2)
    tall = (high.z - low.z) * MARGIN / (2 * half)
    wide = (high.x - low.x) * MARGIN / (2 * half * WIDTH / HEIGHT)
    distance = max(tall, wide) + (high.y - low.y) / 2

    camera_data = bpy.data.cameras.new("camera")
    camera_data.sensor_fit = "VERTICAL"
    camera_data.angle_y = FOV
    camera = bpy.data.objects.new("camera", camera_data)
    scene.collection.objects.link(camera)
    camera.location = centre + Vector((0, -math.cos(ELEVATION), math.sin(ELEVATION))) * distance
    camera.rotation_euler = (centre - camera.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = camera

    scene.render.engine = "BLENDER_EEVEE"
    scene.render.film_transparent = True
    # Matches the live view's tone mapping, as the homepage still does.
    scene.view_settings.view_transform = "ACES 1.3"
    scene.render.resolution_x = WIDTH
    scene.render.resolution_y = HEIGHT
    scene.render.filepath = output
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.quality = 82
    bpy.ops.render.render(write_still=True)


with open(sys.argv[sys.argv.index("--") + 1], encoding="utf8") as handle:
    for job in json.load(handle):
        render(job["file"], job["output"])
