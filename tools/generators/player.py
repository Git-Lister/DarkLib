"""Low-poly 1970s/80s protagonist generator (Tranche 6G).

A ~1.8 m stylised institutional figure built from flat-shaded tapered boxes:
long brown coat with flared hem, off-white shirt insert and tie, slate trousers,
dark shoes, hair cap/sideburns and a thin dark glasses bar. The figure is split
into a root Empty "Player" with six child meshes whose origins sit at the
shoulder and hip pivots so Three.js can swing limbs for the procedural walk:

    Player
      Player_Body   (coat torso/hem, shirt, tie, neck) ~ origin at ground
      Player_Head   (head, hair, glasses)              ~ origin at neck
      Player_ArmL   (sleeve + hand)                    ~ origin at shoulder
      Player_ArmR
      Player_LegL   (trouser + shoe)                   ~ origin at hip
      Player_LegR

Faces -Y in Blender (glTF +Z forward), feet at Z=0, exported as one
player.glb with the root hierarchy and five DL_* character materials.
"""

import bmesh
import bpy

from .common import (
    apply_flat_shading,
    assign_material,
    join_objects,
    material_for
)

# Character proportions (metres, Blender Z-up, facing -Y).
GROUND_Z = 0.0
HIP_Z = 0.86
SHOULDER_Z = 1.44
HEAD_PIVOT_Z = 1.50

ARM_X = 0.34
LEG_X = 0.14


def _tapered_box(
    name,
    bottom_size,
    top_size,
    z0,
    z1,
    material_name,
    cx=0.0,
    cy=0.0
):
    """Creates a closed flat-shaded tapered box between `z0` and `z1`."""
    bw, bd = bottom_size
    tw, td = top_size
    vertices = [
        (cx - bw / 2.0, cy - bd / 2.0, z0),
        (cx + bw / 2.0, cy - bd / 2.0, z0),
        (cx + bw / 2.0, cy + bd / 2.0, z0),
        (cx - bw / 2.0, cy + bd / 2.0, z0),
        (cx - tw / 2.0, cy - td / 2.0, z1),
        (cx + tw / 2.0, cy - td / 2.0, z1),
        (cx + tw / 2.0, cy + td / 2.0, z1),
        (cx - tw / 2.0, cy + td / 2.0, z1)
    ]
    faces = [
        (0, 3, 2, 1),  # bottom
        (4, 5, 6, 7),  # top
        (0, 1, 5, 4),  # front (-Y)
        (1, 2, 6, 5),  # right (+X)
        (2, 3, 7, 6),  # back (+Y)
        (3, 0, 4, 7)   # left (-X)
    ]

    mesh = bpy.data.meshes.new(f"{name}Mesh")
    mesh.from_pydata(vertices, [], faces)
    mesh.update()

    # Guarantee consistent outward normals for flat-shaded toon rendering.
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    assign_material(obj, material_for(material_name))
    return obj


def _attach_part(root, name, sub_objects, pivot):
    """Joins sub-objects into one named part, moves its origin to `pivot` and
    parents it under the Player root Empty."""
    part = join_objects(sub_objects, name)

    bpy.ops.object.select_all(action='DESELECT')
    part.select_set(True)
    bpy.context.view_layer.objects.active = part
    bpy.context.scene.cursor.location = pivot
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.context.scene.cursor.location = (0.0, 0.0, 0.0)

    # Root sits at world origin with identity transform; parenting keeps the
    # part's local location equal to its pivot, which becomes the joint origin.
    part.parent = root
    return part


def _build_body(root):
    sub_objects = [
        _tapered_box(
            "Body_CoatHem", (0.68, 0.42), (0.60, 0.36), 0.72, 0.94, "DL_Coat"
        ),
        _tapered_box(
            "Body_CoatTorso", (0.62, 0.36), (0.56, 0.32), 0.80, 1.49, "DL_Coat"
        ),
        _tapered_box(
            "Body_Shirt", (0.12, 0.03), (0.18, 0.03), 1.22, 1.47, "DL_Shirt",
            cy=-0.176
        ),
        _tapered_box(
            "Body_Collar", (0.26, 0.24), (0.22, 0.20), 1.48, 1.54, "DL_Shirt"
        ),
        _tapered_box(
            "Body_Tie", (0.07, 0.02), (0.04, 0.02), 1.20, 1.46, "DL_Trousers",
            cy=-0.190
        ),
        _tapered_box(
            "Body_TieKnot", (0.06, 0.025), (0.05, 0.025), 1.44, 1.50,
            "DL_Trousers", cy=-0.180
        ),
        _tapered_box(
            "Body_Neck", (0.13, 0.13), (0.12, 0.12), 1.46, 1.56, "DL_Skin"
        )
    ]
    return _attach_part(root, "Player_Body", sub_objects, (0.0, 0.0, 0.0))


def _build_head(root):
    sub_objects = [
        _tapered_box(
            "Head_Skull", (0.22, 0.23), (0.26, 0.25), 1.51, 1.76, "DL_Skin"
        ),
        _tapered_box(
            "Head_HairCap", (0.28, 0.27), (0.27, 0.26), 1.72, 1.79,
            "DL_Hair", cy=0.005
        ),
        _tapered_box(
            "Head_SideburnL", (0.035, 0.22), (0.035, 0.22), 1.60, 1.74,
            "DL_Hair", cx=0.126, cy=0.015
        ),
        _tapered_box(
            "Head_SideburnR", (0.035, 0.22), (0.035, 0.22), 1.60, 1.74,
            "DL_Hair", cx=-0.126, cy=0.015
        ),
        _tapered_box(
            "Head_Fringe", (0.25, 0.035), (0.26, 0.035), 1.71, 1.76,
            "DL_Hair", cy=-0.125
        ),
        _tapered_box(
            "Head_Glasses", (0.22, 0.025), (0.22, 0.025), 1.665, 1.70,
            "DL_Hair", cy=-0.132
        ),
        _tapered_box(
            "Head_Nose", (0.045, 0.05), (0.05, 0.05), 1.60, 1.66, "DL_Skin",
            cy=-0.140
        )
    ]
    return _attach_part(root, "Player_Head", sub_objects, (0.0, 0.0, HEAD_PIVOT_Z))


def _build_arm(root, name, x_sign):
    x = x_sign * ARM_X
    suffix = "L" if x_sign > 0 else "R"
    sub_objects = [
        _tapered_box(
            f"Arm{suffix}_Sleeve", (0.13, 0.15), (0.16, 0.18), 0.88, 1.44,
            "DL_Coat", cx=x
        ),
        _tapered_box(
            f"Arm{suffix}_Hand", (0.12, 0.13), (0.12, 0.13), 0.78, 0.89,
            "DL_Skin", cx=x, cy=-0.01
        )
    ]
    return _attach_part(root, name, sub_objects, (x, 0.0, SHOULDER_Z))


def _build_leg(root, name, x_sign):
    x = x_sign * LEG_X
    suffix = "L" if x_sign > 0 else "R"
    sub_objects = [
        _tapered_box(
            f"Leg{suffix}_Trouser", (0.17, 0.20), (0.20, 0.23), 0.12, 0.86,
            "DL_Trousers", cx=x
        ),
        _tapered_box(
            f"Leg{suffix}_Shoe", (0.22, 0.32), (0.21, 0.30), 0.0, 0.12,
            "DL_Hair", cx=x, cy=-0.05
        )
    ]
    return _attach_part(root, name, sub_objects, (x, 0.0, HIP_Z))


def build_player():
    """Builds the multi-part protagonist hierarchy under root Empty "Player"."""
    root = bpy.data.objects.new("Player", None)
    root.empty_display_size = 0.5
    bpy.context.collection.objects.link(root)

    # Facing -Y; character-left is +X.
    _build_body(root)
    _build_head(root)
    _build_arm(root, "Player_ArmL", 1)
    _build_arm(root, "Player_ArmR", -1)
    _build_leg(root, "Player_LegL", 1)
    _build_leg(root, "Player_LegR", -1)

    apply_flat_shading(root)
    return root
