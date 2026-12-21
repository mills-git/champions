"""The dark disc each trophy stands on in the pipeline's still images."""

import bpy

PLINTH_COLOUR = "#050c1f"


def srgb_to_linear(channel):
    return channel / 12.92 if channel <= 0.04045 else ((channel + 0.055) / 1.055) ** 2.4


def plinth_material():
    material = bpy.data.materials.new("plinth")
    material.use_nodes = True
    shader = material.node_tree.nodes["Principled BSDF"]
    rgb = [srgb_to_linear(int(PLINTH_COLOUR[i : i + 2], 16) / 255) for i in (1, 3, 5)]
    shader.inputs["Base Color"].default_value = (*rgb, 1.0)
    shader.inputs["Metallic"].default_value = 0.2
    shader.inputs["Roughness"].default_value = 0.6
    # The studio's broad overhead light otherwise turns the discs grey at this low angle; the
    # live view's lighting doesn't, so damp the sheen to match it.
    shader.inputs["Specular IOR Level"].default_value = 0.1
    return material
