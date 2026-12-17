"""Hero library building asset generator (Tranche 6D.2).

John Dalton Building reference (1974, W. Heppell): five storeys — a ground
floor plus four upper floors of continuous slanting ribbon windows separated
by protruding concrete bands; entrance bay/canopy; a short glass-link stub;
rooftop plant boxes and antenna mast. One joined mesh named "Library".
"""

import math

import bpy

from .common import (
    apply_flat_shading,
    create_box,
    create_cylinder,
    join_objects,
    window_is_lit
)

# Footprint tuned against MapData.js node spacing (nodes at +/-10 on X).
WIDTH = 11.0
DEPTH = 7.0
HEIGHT = 12.0

GROUND_FLOOR_HEIGHT = 3.0
UPPER_FLOORS = 4
FLOOR_HEIGHT = (HEIGHT - GROUND_FLOOR_HEIGHT) / UPPER_FLOORS  # 2.25

FRONT_Y = -(DEPTH / 2.0)  # Blender -Y maps to glTF +Z (towards the camera)
BACK_Y = DEPTH / 2.0
SIDE_X = WIDTH / 2.0

# Slanted ribbon glazing parameters.
SLANT_DEGREES = 12.0
FACE_OFFSET = 0.15          # glazing centre sits slightly inside the facade
WINDOW_THICKNESS = 0.12
WINDOW_HEIGHT = 1.8
FRONT_SEGMENTS = 10
SIDE_SEGMENTS = 7

# Protruding concrete horizontal bands between the upper floors.
BAND_THICKNESS = 0.35
BAND_PROTRUSION = 0.2

# Vertical centre of each upper-floor glazing band (first upper floor upward).
FLOOR_CENTRES_Z = [
    GROUND_FLOOR_HEIGHT + (index + 0.5) * FLOOR_HEIGHT
    for index in range(UPPER_FLOORS)
]
BAND_Z = [
    GROUND_FLOOR_HEIGHT + index * FLOOR_HEIGHT
    for index in range(UPPER_FLOORS)
]


def _window_material(floor_index, column_index, side_index):
    """Deterministic ~30% lit / 70% dark window choice."""
    return (
        "DL_Window_Lit"
        if window_is_lit(floor_index, column_index, side_index)
        else "DL_Window_Dark"
    )


def _build_ribbon_windows():
    """Four upper floors of slanted, continuous ribbon glazing on all sides."""
    parts = []
    slant = math.radians(SLANT_DEGREES)
    front_segment_width = WIDTH / FRONT_SEGMENTS
    side_segment_width = DEPTH / SIDE_SEGMENTS

    for floor_index, z in enumerate(FLOOR_CENTRES_Z):
        # Front (-Y) and back (+Y) facades: slanted about the X axis so the
        # glazing leans outward toward the top and reads as slanted windows.
        for side_index, (y, direction) in enumerate((
            (FRONT_Y + FACE_OFFSET, 1.0),
            (BACK_Y - FACE_OFFSET, -1.0)
        )):
            for column_index in range(FRONT_SEGMENTS):
                x = -SIDE_X + (column_index + 0.5) * front_segment_width
                if side_index == 0 and floor_index == 0 and abs(x) < 2.2:
                    # Entrance bay tower rises through the first upper band.
                    continue
                panel = create_box(
                    f"Window_F{side_index}_{floor_index}_{column_index}",
                    (front_segment_width, WINDOW_THICKNESS, WINDOW_HEIGHT),
                    (x, y, z),
                    _window_material(floor_index, column_index, side_index)
                )
                panel.rotation_euler[0] = direction * slant
                parts.append(panel)

        # Left (-X) and right (+X) facades: slanted about the Y axis.
        for side_index, (x, direction) in enumerate((
            (-SIDE_X + FACE_OFFSET, -1.0),
            (SIDE_X - FACE_OFFSET, 1.0)
        ), start=2):
            for column_index in range(SIDE_SEGMENTS):
                y = -DEPTH / 2.0 + (column_index + 0.5) * side_segment_width
                panel = create_box(
                    f"Window_S{side_index}_{floor_index}_{column_index}",
                    (WINDOW_THICKNESS, side_segment_width, WINDOW_HEIGHT),
                    (x, y, z),
                    _window_material(floor_index, column_index, side_index)
                )
                panel.rotation_euler[1] = direction * slant
                parts.append(panel)

    return parts


def _build_bands():
    """Protruding concrete horizontal bands separating the upper floors."""
    parts = []
    for index, z in enumerate(BAND_Z):
        parts.append(create_box(
            f"Library_Band{index}",
            (
                WIDTH + 2.0 * BAND_PROTRUSION,
                DEPTH + 2.0 * BAND_PROTRUSION,
                BAND_THICKNESS
            ),
            (0.0, 0.0, z),
            "DL_Concrete"
        ))
    return parts


def _build_glass_link():
    """Short glass-link stub on the left (-X) side at first-floor level."""
    parts = []
    link_x = -SIDE_X - 0.8
    link_z = FLOOR_CENTRES_Z[0]
    for index, y in enumerate((-0.6, 0.6)):
        parts.append(create_box(
            f"GlassLink_{index}",
            (1.6, 1.15, WINDOW_HEIGHT),
            (link_x, y, link_z),
            _window_material(1, index, 4)
        ))
    parts.append(create_box(
        "GlassLink_Cap",
        (1.8, 2.5, 0.2),
        (link_x - 0.05, 0.0, link_z + WINDOW_HEIGHT / 2.0 + 0.1),
        "DL_Concrete"
    ))
    return parts


def build_library():
    """Builds the five-storey hero library block (mesh "Library")."""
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

    parts.extend(_build_bands())

    # Vertical entrance/stairs bay rising through the first upper band.
    parts.append(create_box(
        "Library_EntranceBay",
        (4.4, 1.5, 5.0),
        (0.0, FRONT_Y - 0.75, 2.5),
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
    for index, x in enumerate((-5.25, 5.25)):
        parts.append(create_box(
            f"Library_Pier{index}",
            (0.45, 0.35, HEIGHT),
            (x, FRONT_Y - 0.15, HEIGHT / 2.0),
            "DL_Concrete"
        ))

    # Blank cream sign plate on the entrance bay (text arrives in 6D.3).
    parts.append(create_box(
        "Library_SignPlate",
        (3.0, 0.12, 0.9),
        (0.0, FRONT_Y - 1.56, 3.9),
        "DL_Sign"
    ))

    parts.extend(_build_glass_link())
    parts.extend(_build_ribbon_windows())

    library = join_objects(parts, "Library")
    apply_flat_shading(library)
    return library
