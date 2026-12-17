"""Generic secondary campus building asset generator (Tranche 6D.1).

Flat-roofed concrete block with window bands on all four facades and a small
parapet. One joined mesh named "BuildingGeneric".
"""

import bpy

from .common import (
    apply_flat_shading,
    create_box,
    join_objects,
    window_is_lit
)

# Kept smaller than the hero library so node footprints stay clear.
WIDTH = 7.0
DEPTH = 5.0
HEIGHT = 8.0
FLOORS = 4

FRONT_Y = -(DEPTH / 2.0)
BACK_Y = DEPTH / 2.0
SIDE_X = WIDTH / 2.0

FRONT_COLUMNS = [-2.4, -1.2, 0.0, 1.2, 2.4]
SIDE_COLUMNS = [-1.4, 0.0, 1.4]
FLOOR_Z = [1.2 + index * 1.8 for index in range(FLOORS)]

WINDOW_DEPTH = 0.12
WINDOW_WIDTH = 0.8
WINDOW_HEIGHT = 1.15


def _window_material(floor_index, column_index, side_index):
    """Deterministic ~30% lit / 70% dark window choice."""
    return (
        "DL_Window_Lit"
        if window_is_lit(floor_index, column_index, side_index)
        else "DL_Window_Dark"
    )


def _build_window_bands():
    """Thin window boxes embedded in all four facades."""
    parts = []

    for side_index, y in enumerate((FRONT_Y, BACK_Y)):
        for floor_index, z in enumerate(FLOOR_Z):
            for column_index, x in enumerate(FRONT_COLUMNS):
                parts.append(create_box(
                    f"Window_F{side_index}_{floor_index}_{column_index}",
                    (WINDOW_WIDTH, WINDOW_DEPTH, WINDOW_HEIGHT),
                    (x, y, z),
                    _window_material(floor_index, column_index, side_index)
                ))

    for side_index, x in enumerate((-SIDE_X, SIDE_X), start=2):
        for floor_index, z in enumerate(FLOOR_Z):
            for column_index, y in enumerate(SIDE_COLUMNS):
                parts.append(create_box(
                    f"Window_S{side_index}_{floor_index}_{column_index}",
                    (WINDOW_DEPTH, WINDOW_WIDTH, WINDOW_HEIGHT),
                    (x, y, z),
                    _window_material(floor_index, column_index, side_index)
                ))

    return parts


def build_generic():
    """Builds a secondary campus block (mesh "BuildingGeneric")."""
    parts = []

    main_block = create_box(
        "BuildingGeneric_Main",
        (WIDTH, DEPTH, HEIGHT),
        (0.0, 0.0, HEIGHT / 2.0),
        "DL_Concrete"
    )
    # Bake the block scale so joined parts keep correct proportions/normals.
    bpy.ops.object.transform_apply(
        location=False, rotation=False, scale=True
    )
    parts.append(main_block)

    # Flat roof slab plus a small parapet rim.
    parts.append(create_box(
        "BuildingGeneric_RoofSlab",
        (WIDTH, DEPTH, 0.2),
        (0.0, 0.0, HEIGHT + 0.1),
        "DL_Roof"
    ))
    for index, (size, location) in enumerate((
        ((WIDTH, 0.25, 0.4), (0.0, FRONT_Y + 0.125, HEIGHT + 0.4)),
        ((WIDTH, 0.25, 0.4), (0.0, BACK_Y - 0.125, HEIGHT + 0.4)),
        ((0.25, DEPTH, 0.4), (-SIDE_X + 0.125, 0.0, HEIGHT + 0.4)),
        ((0.25, DEPTH, 0.4), (SIDE_X - 0.125, 0.0, HEIGHT + 0.4))
    )):
        parts.append(create_box(
            f"BuildingGeneric_Parapet{index}", size, location, "DL_Roof"
        ))

    parts.extend(_build_window_bands())

    building = join_objects(parts, "BuildingGeneric")
    apply_flat_shading(building)
    return building
