"""Library building asset generator."""

import math

import bpy

from .common import (
    apply_flat_shading,
    assign_material,
    get_or_create_material,
    join_objects
)


def build_library():
    """Builds a low-poly library building with DL_Concrete and DL_Roof."""
    # Main block
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 1.5))
    main_block = bpy.context.active_object
    main_block.scale = (4.0, 6.0, 3.0)
    main_block.name = "Library_Main"
    assign_material(
        main_block,
        get_or_create_material("DL_Concrete", (0.42, 0.42, 0.39, 1.0))
    )

    # Roof (Prism)
    bpy.ops.mesh.primitive_cone_add(
        vertices=4, radius1=4.0, radius2=0.0, depth=1.5, location=(0, 0, 3.75)
    )
    roof = bpy.context.active_object
    roof.scale = (1.0, 1.5, 1.0)
    roof.rotation_euler[2] = math.radians(45)  # align with square base
    roof.name = "Library_Roof"
    assign_material(
        roof,
        get_or_create_material("DL_Roof", (0.33, 0.33, 0.30, 1.0))
    )

    lib = join_objects([main_block, roof], "Library")
    apply_flat_shading(lib)
    return lib
