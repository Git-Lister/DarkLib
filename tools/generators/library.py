"""Hero library building asset generator (Tranche 6D.1).

1970s concrete-and-glass institutional block: window bands on all four
facades, protruding entrance/stairs bay, canopy, parapet, rooftop plant boxes,
antenna mast and a blank sign plate. One joined mesh named "Library".
"""

import bpy

from .common import (
    apply_flat_shading,
    create_box,
    create_cylinder,
    join_objects,
    window_is_lit
)

# Footprint tuned against MapData.js node spacing (nodes at +/-10 on X) so the
# hero block does not overlap the secondary buildings.
WIDTH = 11.0
DEPTH = 7.0
HEIGHT = 12.0
FLOORS = 7

FRONT_Y = -(DEPTH / 2.0)  # Blender -Y maps to glTF +Z (towards the camera)
BACK_Y = DEPTH / 2.0
SIDE_X = WIDTH / 2.0

FRONT_COLUMNS = [-4.2, -3.0, -1.8, -0.6, 0.6, 1.8, 3.0, 4.2]
SIDE_COLUMNS = [-2.4, -0.8, 0.8, 2.4]
FLOOR_Z = [1.5 + index * 1.55 for index in range(FLOORS)]

WINDOW_DEPTH = 0.12
WINDOW_WIDTH = 0.7
WINDOW_HEIGHT = 0.8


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

    # Front (-Y) and back (+Y) facades.
    for side_index, y in enumerate((FRONT_Y, BACK_Y)):
        for floor_index, z in enumerate(FLOOR_Z):
            for column_index, x in enumerate(FRONT_COLUMNS):
                if side_index == 0 and floor_index < 3 and abs(x) < 3.1:
                    # Entrance bay, canopy and sign plate own the front centre.
                    continue
                parts.append(create_box(
                    f"Window_F{side_index}_{floor_index}_{column_index}",
                    (WINDOW_WIDTH, WINDOW_DEPTH, WINDOW_HEIGHT),
                    (x, y, z),
                    _window_material(floor_index, column_index, side_index)
                ))

    # Left (-X) and right (+X) facades.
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


def build_library():
    """Builds the hero library block (mesh "Library")."""
    parts = []

    main_block = create_box(
        "Library_Main",
        (WIDTH, DEPTH, HEIGHT),
        (0.0, 0.0, HEIGHT / 2.0),
        "DL_Concrete"
    )
    # Bake the block scale so joined parts keep correct proportions/normals.
    bpy.ops.object.transform_apply(
        location=False, rotation=False, scale=True
    )
    parts.append(main_block)

    # Vertical entrance/stairs bay protruding from the front centre.
    parts.append(create_box(
        "Library_EntranceBay",
        (4.4, 1.5, 4.6),
        (0.0, FRONT_Y - 0.75, 2.3),
        "DL_Concrete"
    ))

    # Flat entrance canopy above the doors.
    parts.append(create_box(
        "Library_Canopy",
        (6.0, 2.4, 0.25),
        (0.0, FRONT_Y - 1.2, 2.55),
        "DL_Roof"
    ))

    # Dark door recess under the canopy.
    parts.append(create_box(
        "Library_Door",
        (2.6, 0.12, 2.2),
        (0.0, FRONT_Y - 1.54, 1.1),
        "DL_Entrance"
    ))

    # Two shallow steps down to the forecourt.
    parts.append(create_box(
        "Library_Step0",
        (3.4, 0.6, 0.2),
        (0.0, FRONT_Y - 1.8, 0.1),
        "DL_Concrete"
    ))
    parts.append(create_box(
        "Library_Step1",
        (3.8, 0.7, 0.1),
        (0.0, FRONT_Y - 2.35, 0.05),
        "DL_Concrete"
    ))

    # Roof parapet rim.
    for index, (size, location) in enumerate((
        ((WIDTH, 0.3, 0.5), (0.0, FRONT_Y + 0.15, HEIGHT + 0.25)),
        ((WIDTH, 0.3, 0.5), (0.0, BACK_Y - 0.15, HEIGHT + 0.25)),
        ((0.3, DEPTH, 0.5), (-SIDE_X + 0.15, 0.0, HEIGHT + 0.25)),
        ((0.3, DEPTH, 0.5), (SIDE_X - 0.15, 0.0, HEIGHT + 0.25))
    )):
        parts.append(create_box(
            f"Library_Parapet{index}", size, location, "DL_Roof"
        ))

    # Rooftop plant boxes.
    parts.append(create_box(
        "Library_Plant0", (2.8, 2.0, 1.0), (-2.6, 1.0, 12.5), "DL_Roof"
    ))
    parts.append(create_box(
        "Library_Plant1", (1.8, 1.6, 0.8), (2.9, 0.6, 12.4), "DL_Roof"
    ))
    parts.append(create_box(
        "Library_Plant2", (1.4, 1.2, 0.7), (0.8, -1.9, 12.35), "DL_Roof"
    ))

    # Antenna mast: stacked thin cylinders plus a short cross-arm.
    mast_x, mast_y = -3.4, -1.6
    parts.append(create_cylinder(
        "Library_Mast0", 0.16, 2.0, (mast_x, mast_y, 13.0), "DL_Mast"
    ))
    parts.append(create_cylinder(
        "Library_Mast1", 0.11, 1.6, (mast_x, mast_y, 14.8), "DL_Mast"
    ))
    parts.append(create_cylinder(
        "Library_Mast2", 0.07, 1.2, (mast_x, mast_y, 16.2), "DL_Mast"
    ))
    parts.append(create_box(
        "Library_MastArm",
        (1.6, 0.08, 0.08),
        (mast_x, mast_y, 16.4),
        "DL_Mast"
    ))

    # Vertical concrete piers for facade rhythm.
    for index, x in enumerate((-4.9, 4.9)):
        parts.append(create_box(
            f"Library_Pier{index}",
            (0.5, 0.35, HEIGHT),
            (x, FRONT_Y - 0.1, HEIGHT / 2.0),
            "DL_Concrete"
        ))

    # Blank cream sign plate on the entrance bay (text arrives in 6D.2).
    parts.append(create_box(
        "Library_SignPlate",
        (3.0, 0.12, 0.9),
        (0.0, FRONT_Y - 1.56, 3.9),
        "DL_Sign"
    ))

    parts.extend(_build_window_bands())

    library = join_objects(parts, "Library")
    apply_flat_shading(library)
    return library
