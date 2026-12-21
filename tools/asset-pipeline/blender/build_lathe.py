"""Builds a turned trophy and exports LOD 0 and LOD 1 as GLB files.

Run by the pipeline, not by hand:
  blender --background --factory-startup --python build_lathe.py -- design.json out_dir
"""

import json
import math
import os
import sys

import bpy

# Keep in step with packages/cabinet-viewer/src/materials.ts, which replaces these by name.
MATERIALS = {
    "gold": ((0.83, 0.55, 0.13, 1), 1.0, 0.16),
    "silver": ((0.74, 0.76, 0.80, 1), 1.0, 0.20),
    "enamel": ((0.003, 0.012, 0.09, 1), 0.2, 0.08),
}

LODS = {
    0: {"segments": 40, "samples": 4, "tube_length": 48, "tube_sides": 12},
    1: {"segments": 18, "samples": 2, "tube_length": 8, "tube_sides": 5},
}

EPSILON = 1e-6
CORNER_DEGREES = 50


def split_at_corners(points):
    """Splits a profile wherever it turns sharply, so smoothing can't overshoot a corner."""
    runs = [[points[0]]]
    for index in range(1, len(points) - 1):
        ax, ay = points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1]
        bx, by = points[index + 1][0] - points[index][0], points[index + 1][1] - points[index][1]
        lengths = math.hypot(ax, ay) * math.hypot(bx, by)
        cosine = (ax * bx + ay * by) / lengths if lengths > EPSILON else 1.0
        runs[-1].append(points[index])
        if math.degrees(math.acos(max(-1.0, min(1.0, cosine)))) > CORNER_DEGREES:
            runs.append([points[index]])
    runs[-1].append(points[-1])
    return runs


def catmull_rom(points, samples):
    """Smooths a polyline through its points, keeping the end points exact."""
    if len(points) < 3:
        return [tuple(p) for p in points]
    padded = [points[0], *points, points[-1]]
    result = []
    for i in range(1, len(padded) - 2):
        p0, p1, p2, p3 = padded[i - 1], padded[i], padded[i + 1], padded[i + 2]
        for step in range(samples):
            t = step / samples
            t2 = t * t
            t3 = t2 * t
            result.append(
                tuple(
                    0.5
                    * (
                        2 * p1[k]
                        + (-p0[k] + p2[k]) * t
                        + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2
                        + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3
                    )
                    for k in range(len(p1))
                )
            )
    result.append(tuple(points[-1]))
    return result


class MeshBuilder:
    def __init__(self):
        self.verts = []
        self.faces = []
        self.face_materials = []
        self.flat_faces = set()

    def add_section(self, points, segments, material):
        """Each section has its own vertices, which keeps the edges between sections crisp."""
        rings = []
        for radius, height in points:
            radius = max(radius, 0.0)
            start = len(self.verts)
            if radius < EPSILON:
                self.verts.append((0.0, 0.0, height))
                rings.append([start] * segments)
                continue
            for i in range(segments):
                angle = 2 * math.pi * i / segments
                self.verts.append((radius * math.cos(angle), radius * math.sin(angle), height))
            rings.append(list(range(start, start + segments)))

        for lower, upper in zip(rings, rings[1:]):
            for i in range(segments):
                j = (i + 1) % segments
                face = []
                for vertex in (lower[i], lower[j], upper[j], upper[i]):
                    if vertex not in face:
                        face.append(vertex)
                if len(face) >= 3:
                    self.faces.append(tuple(face))
                    self.face_materials.append(material)

    def add_tube(self, path, radius, sides, rotation, material):
        """Sweeps a circle along a path in the XZ plane, then turns it about the trophy's axis."""
        cos_r, sin_r = math.cos(rotation), math.sin(rotation)
        rings = []
        for index, (x, z) in enumerate(path):
            before = path[max(index - 1, 0)]
            after = path[min(index + 1, len(path) - 1)]
            dx, dz = after[0] - before[0], after[1] - before[1]
            length = math.hypot(dx, dz) or 1.0
            normal = (dz / length, -dx / length)
            start = len(self.verts)
            for side in range(sides):
                angle = 2 * math.pi * side / sides
                px = x + radius * math.cos(angle) * normal[0]
                pz = z + radius * math.cos(angle) * normal[1]
                py = radius * math.sin(angle)
                self.verts.append((px * cos_r - py * sin_r, px * sin_r + py * cos_r, pz))
            rings.append(list(range(start, start + sides)))

        for ring_a, ring_b in zip(rings, rings[1:]):
            for side in range(sides):
                next_side = (side + 1) % sides
                self.faces.append((ring_a[side], ring_b[side], ring_b[next_side], ring_a[next_side]))
                self.face_materials.append(material)


def signed_area(outline):
    return sum(ax * bz - bx * az for (ax, az), (bx, bz) in zip(outline, outline[1:] + outline[:1])) / 2


def add_plate(builder, outline, thickness, forward, material):
    """Extrudes a flat outline front to back. Blender's -Y is the trophy's front."""
    if signed_area(outline) < 0:
        outline = outline[::-1]
    count = len(outline)
    start = len(builder.verts)
    for y in (-forward - thickness / 2, -forward + thickness / 2):
        builder.verts.extend((x, y, z) for x, z in outline)
    front = list(range(start, start + count))
    back = list(range(start + count, start + 2 * count))
    faces = [tuple(front), tuple(reversed(back))]
    for i in range(count):
        j = (i + 1) % count
        faces.append((front[i], back[i], back[j], front[j]))
    for face in faces:
        builder.flat_faces.add(len(builder.faces))
        builder.faces.append(face)
        builder.face_materials.append(material)


def make_material(name):
    colour, metallic, roughness = MATERIALS[name]
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    shader = material.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = colour
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Roughness"].default_value = roughness
    return material


def build(design, lod):
    settings = LODS[lod]
    default_material = design["material"]
    builder = MeshBuilder()

    for section in design["sections"]:
        material = section.get("material", default_material)
        for run in split_at_corners(section["points"]):
            builder.add_section(catmull_rom(run, settings["samples"]), settings["segments"], material)

    handles = design.get("handles")
    if handles:
        path = catmull_rom(handles["path"], max(1, settings["tube_length"] // max(1, len(handles["path"]) - 1)))
        for index in range(handles["count"]):
            builder.add_tube(
                path,
                handles["radius"],
                settings["tube_sides"],
                2 * math.pi * index / handles["count"] + handles.get("angle", 0.0),
                handles.get("material", default_material),
            )

    for plate in design.get("plates", []):
        add_plate(
            builder,
            [tuple(p) for p in plate["outline"]],
            plate["thickness"],
            plate.get("forward", 0.0),
            plate.get("material", default_material),
        )

    top = max(vertex[2] for vertex in builder.verts)
    scale = design["height"] / top
    verts = [(x * scale, y * scale, z * scale) for x, y, z in builder.verts]

    mesh = bpy.data.meshes.new(design["id"])
    mesh.from_pydata(verts, [], builder.faces)
    names = sorted(set(builder.face_materials))
    for name in names:
        mesh.materials.append(make_material(name))
    mesh.polygons.foreach_set("material_index", [names.index(m) for m in builder.face_materials])
    smooth = [index not in builder.flat_faces for index in range(len(mesh.polygons))]
    mesh.polygons.foreach_set("use_smooth", smooth)
    mesh.update()

    obj = bpy.data.objects.new(design["id"], mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def main():
    arguments = sys.argv[sys.argv.index("--") + 1 :]
    with open(arguments[0], encoding="utf8") as file:
        design = json.load(file)
    out_dir = arguments[1]

    for lod in LODS:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        build(design, lod)
        bpy.ops.export_scene.gltf(
            filepath=os.path.join(out_dir, f"{design['id']}.lod{lod}.glb"),
            export_format="GLB",
            export_yup=True,
            export_apply=True,
            export_texcoords=False,
            export_tangents=False,
            export_cameras=False,
            export_lights=False,
            export_extras=False,
            export_animations=False,
        )


main()
