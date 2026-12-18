"""Shared helpers for DarkLib Blender asset generators."""

import math
import os

import bpy
from mathutils import Vector

DEFAULT_MATERIAL_RGBA = (0.5, 0.5, 0.5, 1.0)


def clear_scene():
    """Resets Blender to an empty factory scene, isolating each asset build."""
    bpy.ops.wm.read_factory_settings(use_empty=True)


def iter_mesh_objects(obj):
    """Yields `obj` and all descendant mesh objects in hierarchy order."""
    if obj is None:
        return
    if obj.type == 'MESH':
        yield obj
    for child in obj.children:
        yield from iter_mesh_objects(child)


def iter_hierarchy_objects(obj):
    """Yields `obj` and all descendant objects in hierarchy order."""
    if obj is None:
        return
    yield obj
    for child in obj.children:
        yield from iter_hierarchy_objects(child)


def apply_flat_shading(obj):
    """Disables smooth shading on every polygon of the object or hierarchy."""
    for mesh_obj in iter_mesh_objects(obj):
        if mesh_obj.data is None:
            continue
        for poly in mesh_obj.data.polygons:
            poly.use_smooth = False


def create_dl_material(name, rgba=DEFAULT_MATERIAL_RGBA):
    """Creates a simple Principled BSDF placeholder material named DL_*."""
    if not name.startswith("DL_"):
        raise ValueError(f"Material name '{name}' must start with 'DL_'")

    mat = bpy.data.materials.new(name=name)
    if mat.node_tree is None:
        mat.use_nodes = True
    mat.diffuse_color = rgba

    bsdf = next(
        (node for node in mat.node_tree.nodes if node.type == 'BSDF_PRINCIPLED'),
        None
    )
    if bsdf is not None:
        base_color = bsdf.inputs.get('Base Color')
        if base_color is not None:
            base_color.default_value = rgba
        roughness = bsdf.inputs.get('Roughness')
        if roughness is not None:
            roughness.default_value = 1.0
        metallic = bsdf.inputs.get('Metallic')
        if metallic is not None:
            metallic.default_value = 0.0
    return mat


def get_or_create_material(name, rgba=DEFAULT_MATERIAL_RGBA):
    """Returns an existing DL_* material or creates it if missing."""
    mat = bpy.data.materials.get(name)
    if mat is None:
        mat = create_dl_material(name, rgba)
    return mat


def assign_material(obj, mat):
    """Assigns a single material to the object, replacing any existing slots."""
    obj.data.materials.clear()
    obj.data.materials.append(mat)


def join_objects(objs, name):
    """Joins objects into the first one, names the result and returns it."""
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objs:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    joined = bpy.context.active_object
    joined.name = name
    if joined.data is not None:
        joined.data.name = name
    return joined


def _world_bbox(obj):
    meshes = list(iter_mesh_objects(obj))
    if not meshes:
        raise ValueError(f"Object '{getattr(obj, 'name', obj)}' has no meshes")
    corners = []
    for mesh_obj in meshes:
        corners.extend(
            mesh_obj.matrix_world @ Vector(corner)
            for corner in mesh_obj.bound_box
        )
    min_v = Vector((
        min(c.x for c in corners),
        min(c.y for c in corners),
        min(c.z for c in corners)
    ))
    max_v = Vector((
        max(c.x for c in corners),
        max(c.y for c in corners),
        max(c.z for c in corners)
    ))
    return min_v, max_v


def finalize_asset(obj):
    """Applies rotation/scale and shifts geometry so the base centre is at the
    origin: bbox XY centre at 0 and min Z at 0 (Blender Z-up). The exported
    glTF (Y-up) therefore has its base at Y ~= 0 with origin at base centre.
    Supports a single mesh or a root Empty with a mesh hierarchy (parts keep
    their local pivot translations)."""
    meshes = list(iter_mesh_objects(obj))
    is_hierarchy = obj.type != 'MESH' or len(meshes) > 1

    if not is_hierarchy:
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj

        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        bpy.context.view_layer.update()

        min_v, max_v = _world_bbox(obj)
        obj.location.x += -((min_v.x + max_v.x) / 2.0)
        obj.location.y += -((min_v.y + max_v.y) / 2.0)
        obj.location.z += -min_v.z
        bpy.context.view_layer.update()

        bpy.ops.object.transform_apply(location=True, rotation=False, scale=False)
        bpy.context.view_layer.update()

        min_v, max_v = _world_bbox(obj)
        return {"min": tuple(min_v), "max": tuple(max_v)}

    # Multi-object hierarchy: bake rotation/scale on each mesh while preserving
    # local pivot locations, then shift direct children to centre at base 0.
    for mesh_obj in meshes:
        bpy.ops.object.select_all(action='DESELECT')
        mesh_obj.select_set(True)
        bpy.context.view_layer.objects.active = mesh_obj
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    bpy.context.view_layer.update()

    min_v, max_v = _world_bbox(obj)
    dx = -((min_v.x + max_v.x) / 2.0)
    dy = -((min_v.y + max_v.y) / 2.0)
    dz = -min_v.z

    if obj.type == 'MESH':
        obj.location.x += dx
        obj.location.y += dy
        obj.location.z += dz
    else:
        for child in obj.children:
            child.location.x += dx
            child.location.y += dy
            child.location.z += dz

    bpy.context.view_layer.update()
    min_v, max_v = _world_bbox(obj)
    return {"min": tuple(min_v), "max": tuple(max_v)}


def count_triangles(obj):
    """Counts triangles in the mesh data of `obj` and all mesh descendants."""
    triangles = 0
    for mesh_obj in iter_mesh_objects(obj):
        mesh = mesh_obj.data
        if mesh is None:
            continue
        triangles += sum(
            max(len(poly.vertices) - 2, 0) for poly in mesh.polygons
        )
    return triangles


def check_budget(obj, cfg, filepath):
    """Enforces triangle and (when the file exists) file-size budgets."""
    asset_id = cfg.get("id", getattr(obj, "name", "asset"))
    triangles = count_triangles(obj)
    max_tris = cfg.get("max_tris")
    if max_tris is not None and triangles > max_tris:
        raise ValueError(
            f"Asset '{asset_id}' exceeds triangle budget: {triangles} > {max_tris}"
        )

    file_kb = 0.0
    max_kb = cfg.get("max_kb")
    if filepath and os.path.exists(filepath):
        file_kb = os.path.getsize(filepath) / 1024.0
        if max_kb is not None and file_kb > max_kb:
            raise ValueError(
                f"Asset '{asset_id}' exceeds file-size budget: "
                f"{file_kb:.1f} KB > {max_kb} KB"
            )

    return {
        "triangles": triangles,
        "max_tris": max_tris,
        "file_kb": file_kb,
        "max_kb": max_kb,
    }


def export_glb(obj, path):
    """Exports the given object (or its full hierarchy) to a binary .glb."""
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    for item in iter_hierarchy_objects(obj):
        item.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        use_selection=True
    )
    return path


def render_preview(obj, path, asset_cfg):
    """Renders a 512x512 orthographic 3/4 preview PNG. Tries Workbench first,
    then Cycles CPU with low samples. Never raises: warns and returns False."""
    scene = bpy.context.scene
    camera_obj = None
    light_obj = None
    asset_id = asset_cfg.get("id", getattr(obj, "name", "asset"))

    try:
        os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)

        min_v, max_v = _world_bbox(obj)
        center = (min_v + max_v) / 2.0
        size = max((max_v - min_v).length, 0.001)

        cam_data = bpy.data.cameras.new("DL_PreviewCamera")
        cam_data.type = 'ORTHO'
        cam_data.ortho_scale = size * 1.3
        camera_obj = bpy.data.objects.new("DL_PreviewCamera", cam_data)
        bpy.context.collection.objects.link(camera_obj)

        direction = Vector((1.0, -1.0, 0.85)).normalized()
        camera_obj.location = center + direction * (size * 4.0)
        look = center - camera_obj.location
        camera_obj.rotation_euler = look.to_track_quat('-Z', 'Y').to_euler()
        scene.camera = camera_obj

        light_data = bpy.data.lights.new("DL_PreviewSun", type='SUN')
        light_data.energy = 3.0
        light_obj = bpy.data.objects.new("DL_PreviewSun", light_data)
        bpy.context.collection.objects.link(light_obj)
        light_obj.rotation_euler = (math.radians(55), 0.0, math.radians(35))

        scene.render.resolution_x = 512
        scene.render.resolution_y = 512
        scene.render.resolution_percentage = 100
        scene.render.image_settings.file_format = 'PNG'
        scene.render.film_transparent = False
        scene.render.filepath = path

        # Prefer Workbench; fall back to Cycles CPU if Workbench fails headless.
        try:
            scene.render.engine = 'BLENDER_WORKBENCH'
            bpy.ops.render.render(write_still=True)
            return True
        except Exception as wb_exc:
            print(f"Preview Workbench render failed for {asset_id}: {wb_exc}")

        try:
            scene.render.engine = 'CYCLES'
            scene.cycles.device = 'CPU'
            scene.cycles.samples = 8
            bpy.ops.render.render(write_still=True)
            return True
        except Exception as cyc_exc:
            print(f"Preview Cycles render failed for {asset_id}: {cyc_exc}")
            return False
    except Exception as exc:
        print(f"Preview render unavailable for {asset_id}: {exc}")
        return False
    finally:
        try:
            if camera_obj is not None:
                bpy.data.objects.remove(camera_obj, do_unlink=True)
            if light_obj is not None:
                bpy.data.objects.remove(light_obj, do_unlink=True)
        except Exception:
            pass


def write_preview_index_html(previews_dir, assets_stats):
    """Writes previews/index.html summarizing previews, budgets and materials."""
    os.makedirs(previews_dir, exist_ok=True)

    rows = []
    for stat in assets_stats:
        asset_id = stat.get("id", "asset")
        preview = stat.get("preview")
        if preview:
            preview_cell = (
                f'<a href="{preview}"><img src="{preview}" alt="{asset_id} preview" '
                f'width="256" height="256" /></a>'
            )
        else:
            preview_cell = '<span class="missing">preview unavailable</span>'

        output = stat.get("output", "")
        if output:
            output_link = (
                f'<a href="../{os.path.basename(output)}">{asset_id}</a>'
            )
        else:
            output_link = asset_id

        materials = ", ".join(stat.get("materials", []))
        rows.append(
            "<tr>"
            f"<td>{output_link}</td>"
            f"<td>{preview_cell}</td>"
            f"<td>{stat.get('triangles', 0)} / {stat.get('max_tris', 0)}</td>"
            f"<td>{stat.get('file_kb', 0.0):.1f} / {stat.get('max_kb', 0)} KB</td>"
            f"<td>{materials}</td>"
            "</tr>"
        )
    rows_html = "\n".join(rows)

    html = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>DarkLib — Asset Previews</title>
<style>
  body {{ background: #111; color: #d8d4c8; font-family: "Courier New", Courier, monospace; margin: 24px; }}
  h1 {{ font-size: 20px; letter-spacing: 1px; }}
  table {{ border-collapse: collapse; width: 100%; }}
  th, td {{ border: 1px solid #444; padding: 8px; vertical-align: top; text-align: left; }}
  th {{ background: #1c1c1c; }}
  img {{ display: block; background: #000; border: 1px solid #333; }}
  a {{ color: #c9b458; }}
  .missing {{ color: #a55; }}
</style>
</head>
<body>
<h1>DARKLIB — ASSET PREVIEWS</h1>
<table>
<thead>
<tr><th>Asset</th><th>Preview (512x512)</th><th>Triangles</th><th>File size</th><th>Materials</th></tr>
</thead>
<tbody>
{rows_html}
</tbody>
</table>
</body>
</html>
"""

    index_path = os.path.join(previews_dir, "index.html")
    with open(index_path, "w", encoding="utf-8") as handle:
        handle.write(html)
    return index_path


# --- Tranche 6D.1 shared material contract and primitive helpers -------------

DL_MATERIAL_COLORS = {
    "DL_Concrete": (0.42, 0.42, 0.39, 1.0),
    "DL_Roof": (0.33, 0.33, 0.30, 1.0),
    "DL_Trunk": (0.29, 0.21, 0.13, 1.0),
    "DL_Canopy": (0.18, 0.29, 0.18, 1.0),
    "DL_Window_Dark": (0.10, 0.12, 0.13, 1.0),
    "DL_Window_Lit": (0.78, 0.69, 0.29, 1.0),
    "DL_Entrance": (0.17, 0.15, 0.13, 1.0),
    "DL_Entrance_Glass": (0.25, 0.59, 0.59, 1.0),
    "DL_Sign": (0.85, 0.82, 0.74, 1.0),
    "DL_Mast": (0.24, 0.24, 0.24, 1.0),
    "DL_Grass": (0.17, 0.23, 0.13, 1.0),
    "DL_Coat": (0.29, 0.26, 0.21, 1.0),
    "DL_Trousers": (0.17, 0.18, 0.20, 1.0),
    "DL_Skin": (0.72, 0.56, 0.43, 1.0),
    "DL_Hair": (0.15, 0.12, 0.10, 1.0),
    "DL_Shirt": (0.73, 0.70, 0.63, 1.0),
    "DL_Carpet": (0.35, 0.24, 0.17, 1.0),
    "DL_Wall": (0.79, 0.77, 0.72, 1.0),
    "DL_Accent_Green": (0.31, 0.42, 0.32, 1.0),
    "DL_Ceiling": (0.72, 0.71, 0.65, 1.0),
    "DL_Desk": (0.29, 0.22, 0.16, 1.0),
    "DL_Metal": (0.23, 0.24, 0.25, 1.0),
    "DL_Screen": (0.48, 0.60, 0.35, 1.0),
    "DL_Door": (0.27, 0.37, 0.28, 1.0),
}


def material_for(name):
    """Returns (or creates) a DL_* material using the shared contract colours."""
    rgba = DL_MATERIAL_COLORS.get(name, DEFAULT_MATERIAL_RGBA)
    return get_or_create_material(name, rgba)


def create_box(name, size, location, material_name, rotation_z=0.0):
    """Adds a cube primitive scaled to `size` (X, Y, Z) with a DL_* material."""
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=location)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    if rotation_z:
        obj.rotation_euler[2] = rotation_z
    assign_material(obj, material_for(material_name))
    return obj


def create_cylinder(
    name,
    radius,
    depth,
    location,
    material_name,
    vertices=8,
    rotation=(0.0, 0.0, 0.0)
):
    """Adds a cylinder primitive with a DL_* material."""
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=vertices, radius=radius, depth=depth, location=location
    )
    obj = bpy.context.active_object
    obj.name = name
    obj.rotation_euler = rotation
    assign_material(obj, material_for(material_name))
    return obj


def create_tapered_limb(
    name,
    start,
    end,
    radius_start,
    radius_end,
    material_name,
    vertices=6
):
    """Adds a tapered limb (truncated cone) spanning `start` to `end`."""
    start_v = Vector(start)
    end_v = Vector(end)
    delta = end_v - start_v
    length = delta.length
    if length <= 0:
        raise ValueError(f"Limb '{name}' has zero length")

    bpy.ops.mesh.primitive_cone_add(
        vertices=vertices,
        radius1=radius_start,
        radius2=radius_end,
        depth=length,
        location=(start_v + end_v) / 2.0
    )
    obj = bpy.context.active_object
    obj.name = name
    obj.rotation_euler = delta.to_track_quat('Z', 'Y').to_euler()
    assign_material(obj, material_for(material_name))
    return obj


def window_is_lit(floor_index, column_index, side_index, lit_percent=30):
    """Deterministic pseudo-random lit/dark window choice (~30% lit).

    No `random` module: the same (floor, column, side) always yields the same
    result, so regenerating assets produces identical lit-window patterns.
    """
    value = (
        (floor_index + 1) * 2654435761
        + (column_index + 1) * 40503
        + (side_index + 1) * 2246822519
    ) % 100
    return value < lit_percent
