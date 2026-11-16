"""The fixed studio every pipeline render uses, so trophies always look the same."""

import bpy


def softbox(u, v, centre_u, centre_v, half_u, half_v):
    du = min(abs(u - centre_u), 1 - abs(u - centre_u))
    dv = abs(v - centre_v)
    return 1.0 if du < half_u and dv < half_v else 0.0


def studio_image():
    """A generated environment, so the sheet never depends on a downloaded HDRI."""
    width, height = 512, 256
    image = bpy.data.images.new("studio", width, height, float_buffer=True)
    pixels = []
    for row in range(height):
        v = row / height
        for column in range(width):
            u = column / width
            base = 0.03 + 0.05 * v
            light = (
                14 * softbox(u, v, 0.5, 0.95, 0.5, 0.08)
                + 9 * softbox(u, v, 0.15, 0.6, 0.03, 0.3)
                + 9 * softbox(u, v, 0.85, 0.6, 0.03, 0.3)
                + 4 * softbox(u, v, 0.75, 0.55, 0.1, 0.2)
            )
            pixels.extend((base + light, base + light * 0.95, base * 1.5 + light * 0.85, 1.0))
    image.pixels.foreach_set(pixels)
    return image


def set_world():
    world = bpy.data.worlds.new("studio")
    world.use_nodes = True
    nodes = world.node_tree.nodes
    texture = nodes.new("ShaderNodeTexEnvironment")
    texture.image = studio_image()
    world.node_tree.links.new(texture.outputs["Color"], nodes["Background"].inputs["Color"])
    bpy.context.scene.world = world
