"""Renders every trophy in one fixed studio, so that they can be judged as one family.

Run by the pipeline, not by hand:
  blender --background --factory-startup --python contact_sheet.py -- output.png a.glb b.glb ...
"""

import math
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(__file__))
from studio import set_world  # noqa: E402

COLUMNS = 5
CELL = 1.0
WIDTH = 1600
# Square cells, so every trophy gets the same space.
HEIGHT_PER_ROW = WIDTH // COLUMNS


def main():
    arguments = sys.argv[sys.argv.index("--") + 1 :]
    output, files = arguments[0], arguments[1:]

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    set_world()

    for index, path in enumerate(files):
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=path)
        for obj in set(bpy.data.objects) - before:
            if obj.parent is None:
                # Rows stack in height, so that none hides another from the camera. Add to the
                # position rather than replace it, because compressed files keep an offset there.
                obj.location.x += (index % COLUMNS) * CELL
                obj.location.z += (index // COLUMNS) * -CELL

    rows = math.ceil(len(files) / COLUMNS)
    camera_data = bpy.data.cameras.new("camera")
    camera_data.type = "ORTHO"
    camera_data.ortho_scale = COLUMNS * CELL
    # Always fit the five columns across, however tall the sheet grows.
    camera_data.sensor_fit = "HORIZONTAL"
    camera = bpy.data.objects.new("camera", camera_data)
    scene.collection.objects.link(camera)
    camera.rotation_euler = (math.radians(90), 0, 0)
    centre_x = (COLUMNS - 1) * CELL / 2
    centre_z = CELL / 2 - 0.1 - (rows - 1) * CELL / 2
    camera.location = (centre_x, -8, centre_z)
    scene.camera = camera

    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = WIDTH
    scene.render.resolution_y = HEIGHT_PER_ROW * rows
    scene.render.filepath = output
    scene.render.image_settings.file_format = "PNG"
    bpy.ops.render.render(write_still=True)


main()
