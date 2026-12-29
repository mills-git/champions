"""Renders every trophy in one fixed studio, so that they can be judged as one family.

Run by the pipeline, not by hand:
  blender --background --factory-startup --python contact_sheet.py -- output.png models.json

models.json is a list of {"file": model.glb, "lines": [caption, ...]}. The first line names the trophy.
"""

import json
import math
import os
import sys
import textwrap

import bpy

sys.path.insert(0, os.path.dirname(__file__))
from studio import set_world  # noqa: E402

COLUMNS = 5
CELL = 1.0
# Each row is a trophy with room underneath for the longest caption, about seven lines.
ROW = 1.5
WIDTH = 2400
TEXT_SIZE = 0.055
TITLE_SIZE = 0.065
LINE_HEIGHT = 1.25
# Characters that fit across a cell at TEXT_SIZE.
WRAP = 34


def flat_material(name, grey):
    """Unlit, so captions read the same whatever the studio lights do."""
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    nodes = material.node_tree.nodes
    emission = nodes.new("ShaderNodeEmission")
    emission.inputs["Color"].default_value = (grey, grey, grey, 1.0)
    material.node_tree.links.new(emission.outputs["Emission"], nodes["Material Output"].inputs["Surface"])
    return material


def add_caption(lines, x, top, title_material, material):
    z = top
    for index, line in enumerate(lines):
        size = TITLE_SIZE if index == 0 else TEXT_SIZE
        for part in textwrap.wrap(line, int(WRAP * TEXT_SIZE / size)):
            z -= size * LINE_HEIGHT
            curve = bpy.data.curves.new("caption", "FONT")
            curve.body = part
            curve.size = size
            curve.align_x = "CENTER"
            curve.materials.append(title_material if index == 0 else material)
            text = bpy.data.objects.new("caption", curve)
            bpy.context.scene.collection.objects.link(text)
            # In front of the trophies, facing the camera.
            text.location = (x, -1, z)
            text.rotation_euler = (math.radians(90), 0, 0)


def main():
    output, models_file = sys.argv[sys.argv.index("--") + 1 :]
    with open(models_file, encoding="utf8") as handle:
        models = json.load(handle)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    set_world()
    title_material = flat_material("title", 1.0)
    material = flat_material("caption", 0.45)

    for index, model in enumerate(models):
        x = (index % COLUMNS) * CELL
        # Rows stack in height, so that none hides another from the camera.
        floor = (index // COLUMNS) * -ROW
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=model["file"])
        for obj in set(bpy.data.objects) - before:
            if obj.parent is None:
                # Add to the position rather than replace it, because compressed files keep an offset there.
                obj.location.x += x
                obj.location.z += floor
        add_caption(model["lines"], x, floor - 0.02, title_material, material)

    rows = math.ceil(len(models) / COLUMNS)
    camera_data = bpy.data.cameras.new("camera")
    camera_data.type = "ORTHO"
    camera_data.ortho_scale = COLUMNS * CELL
    # Always fit the five columns across, however tall the sheet grows.
    camera_data.sensor_fit = "HORIZONTAL"
    camera = bpy.data.objects.new("camera", camera_data)
    scene.collection.objects.link(camera)
    camera.rotation_euler = (math.radians(90), 0, 0)
    centre_x = (COLUMNS - 1) * CELL / 2
    top = CELL - 0.1
    camera.location = (centre_x, -8, top - rows * ROW / 2)
    scene.camera = camera

    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = WIDTH
    scene.render.resolution_y = round(WIDTH / (COLUMNS * CELL) * ROW * rows)
    scene.render.filepath = output
    scene.render.image_settings.file_format = "PNG"
    bpy.ops.render.render(write_still=True)


main()
