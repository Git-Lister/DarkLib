"""Tree (model-railway prop) asset generator."""

import bpy

from .common import (
    apply_flat_shading,
    assign_material,
    get_or_create_material,
    join_objects
)


def build_tree():
    """Builds a low-poly model-railway tree with DL_Trunk and DL_Canopy."""
    # Trunk
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=6, radius=0.1, depth=1.0, location=(0, 0, 0.5)
    )
    trunk = bpy.context.active_object
    trunk.name = "Tree_Trunk"
    assign_material(
        trunk,
        get_or_create_material("DL_Trunk", (0.29, 0.21, 0.13, 1.0))
    )

    # Canopy
    bpy.ops.mesh.primitive_cone_add(
        vertices=6, radius1=0.6, radius2=0.0, depth=1.5, location=(0, 0, 1.75)
    )
    canopy = bpy.context.active_object
    canopy.name = "Tree_Canopy"
    assign_material(
        canopy,
        get_or_create_material("DL_Canopy", (0.18, 0.29, 0.18, 1.0))
    )

    tree = join_objects([trunk, canopy], "Tree")
    apply_flat_shading(tree)
    return tree
