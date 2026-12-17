"""Hero library building asset generator (Tranche 6D.5).

John Dalton Building reference (1974, W. Heppell): a 15 x 13 perimeter block
around a central 7 x 5 open courtyard (4 m wings), five storeys (3.2 m ground
floor + four 2.45 m upper floors, ~13.0 m total). All four outer facades and
all four inner courtyard facades carry tall slanted ribbon glazing on the
upper four floors, separated by slim protruding concrete bands and slender
vertical mullions, with deterministic tilted hopper panes as detail. A
projecting teal glass entrance portal sits on the +Z (Blender -Y, Chester
Street) front. Flat roof ring with parapet/plants/antenna mast. One joined
mesh named "Library".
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
WIDTH = 15.0
DEPTH = 13.0
COURTYARD_WIDTH = 7.0
COURTYARD_DEPTH = 5.0
WING_DEPTH_X = (WIDTH - COURTYARD_WIDTH) / 2.0   # 4.0
WING_DEPTH_Y = (DEPTH - COURTYARD_DEPTH) / 2.0   # 4.0

GROUND_FLOOR_HEIGHT = 3.2
UPPER_FLOORS = 4
FLOOR_HEIGHT = 2.45
HEIGHT = GROUND_FLOOR_HEIGHT + UPPER_FLOORS * FLOOR_HEIGHT  # 13.0

OUTER_X = WIDTH / 2.0                 # 7.5
OUTER_Y = DEPTH / 2.0                 # 6.5
INNER_X = COURTYARD_WIDTH / 2.0       # 3.5
INNER_Y = COURTYARD_DEPTH / 2.0       # 2.5

# Tall ribbon glazing: bottom/sill recessed only 0.08 m inside the facade,
# with the top edge recessed a further 0.21 m (slant ~6.4°), so the glass
# faces upward/outward and stays visible from the 32° fixed 3/4 camera.
PANEL_HEIGHT = 1.86
PANEL_RECESS = 0.08
TOP_RECESS = 0.21
SLANT_ANGLE = math.atan2(TOP_RECESS, PANEL_HEIGHT)
PANEL_CENTER_RECESS = PANEL_RECESS + TOP_RECESS / 2.0
PANEL_THICKNESS = 0.06
PANEL_WIDTH_MARGIN = 0.10

# Deterministic tilted hopper panes (~1 in 8), swung outward ~12°.
HOPPER_ANGLE = math.radians(12.0)
HOPPER_CENTER_RECESS = PANEL_RECESS + 0.02
HOPPER_EVERY = 8
HOPPER_OFFSET = 3

OUTER_FB_SEGMENTS = 8
OUTER_SIDE_SEGMENTS = 6
INNER_FB_SEGMENTS = 2
INNER_SIDE_SEGMENTS = 2

BAND_PROTRUSION = 0.13
BAND_HEIGHT = 0.50

# Vertical centre of each upper-floor glazing band (floor index 0 = first
# upper floor above the ground floor).
FLOOR_CENTRES_Z = [
    GROUND_FLOOR_HEIGHT + (index + 0.5) * FLOOR_HEIGHT
    for index in range(UPPER_FLOORS)
]

# Floor boundaries at which concrete bands sit (ground/upper + upper/upper
# + roof parapet line).
BAND_Z = [
    GROUND_FLOOR_HEIGHT + index * FLOOR_HEIGHT
    for index in range(UPPER_FLOORS + 1)
]

UPPER_BASE_Z = GROUND_FLOOR_HEIGHT
UPPER_TOP_Z = HEIGHT
UPPER_MULLION_CENTRE_Z = (UPPER_BASE_Z + UPPER_TOP_Z) / 2.0
UPPER_MULLION_HEIGHT = UPPER_TOP_Z - UPPER_BASE_Z


def _window_material(floor_index, column_index, side_index):
    """Deterministic ~30% lit / 70% dark window choice."""
    return (
        "DL_Window_Lit"
        if window_is_lit(floor_index, column_index, side_index)
        else "DL_Window_Dark"
    )


def _slanted_panel(
    name,
    centre,
    width,
    thickness,
    length,
    axis,
    inward_sign,
    material_name,
    hopper=False
):
    """Creates a slanted glazing panel.

    `axis` is 'x' for facades normal to Y (front/back), or 'y' for facades
    normal to X (left/right). `inward_sign` is +1/-1 along the inward normal.
    Regular panes slant their top edge inward; hopper panes tilt their top
    edge outward by HOPPER_ANGLE instead.
    """
    if axis == 'x':
        size = (width, thickness, length)
    else:
        size = (thickness, width, length)
    panel = create_box(name, size, centre, material_name)
    if axis == 'x':
        # Facades facing +/-Y: tilt about X so the top recedes inward (+/-Y).
        angle = (
            inward_sign * HOPPER_ANGLE
            if hopper
            else -inward_sign * SLANT_ANGLE
        )
        panel.rotation_euler[0] = angle
    else:
        # Facades facing +/-X: tilt about Y so the top recedes inward (+/-X).
        angle = (
            -inward_sign * HOPPER_ANGLE
            if hopper
            else inward_sign * SLANT_ANGLE
        )
        panel.rotation_euler[1] = angle
    return panel


def _build_ribbon_windows():
    """Tall slanted continuous ribbon glazing on outer and courtyard walls."""
    parts = []
    slope_length = PANEL_HEIGHT / math.cos(SLANT_ANGLE)
    pane_counter = 0

    def next_hopper():
        nonlocal pane_counter
        hopper = (pane_counter % HOPPER_EVERY) == HOPPER_OFFSET
        pane_counter += 1
        return hopper

    # --- Outer facades -----------------------------------------------------
    # Front (Blender -Y = glTF +Z, Chester Street) and back (+Y).
    front_back_segment = WIDTH / OUTER_FB_SEGMENTS
    for floor_index, z in enumerate(FLOOR_CENTRES_Z):
        for side_index, (y_face, inward_sign) in enumerate((
            (-OUTER_Y, 1.0),   # front faces -Y; inward is +Y
            (OUTER_Y, -1.0)    # back faces +Y; inward is -Y
        )):
            for column_index in range(OUTER_FB_SEGMENTS):
                x = -OUTER_X + (column_index + 0.5) * front_back_segment
                hopper = next_hopper()
                recess = HOPPER_CENTER_RECESS if hopper else PANEL_CENTER_RECESS
                parts.append(_slanted_panel(
                    f"Window_OuterFB_{side_index}_{floor_index}_{column_index}",
                    (x, y_face + inward_sign * recess, z),
                    front_back_segment - PANEL_WIDTH_MARGIN,
                    PANEL_THICKNESS,
                    slope_length,
                    'x',
                    inward_sign,
                    (
                        "DL_Window_Dark"
                        if hopper
                        else _window_material(floor_index, column_index, side_index)
                    ),
                    hopper=hopper
                ))

    # Left (-X) and right (+X) outer facades.
    left_right_segment = DEPTH / OUTER_SIDE_SEGMENTS
    for floor_index, z in enumerate(FLOOR_CENTRES_Z):
        for side_index, (x_face, inward_sign) in enumerate((
            (-OUTER_X, 1.0),   # left faces -X; inward is +X
            (OUTER_X, -1.0)    # right faces +X; inward is -X
        ), start=2):
            for column_index in range(OUTER_SIDE_SEGMENTS):
                y = -OUTER_Y + (column_index + 0.5) * left_right_segment
                hopper = next_hopper()
                recess = HOPPER_CENTER_RECESS if hopper else PANEL_CENTER_RECESS
                parts.append(_slanted_panel(
                    f"Window_OuterLR_{side_index}_{floor_index}_{column_index}",
                    (x_face + inward_sign * recess, y, z),
                    left_right_segment - PANEL_WIDTH_MARGIN,
                    PANEL_THICKNESS,
                    slope_length,
                    'y',
                    inward_sign,
                    (
                        "DL_Window_Dark"
                        if hopper
                        else _window_material(floor_index, column_index, side_index)
                    ),
                    hopper=hopper
                ))

    # --- Inner courtyard facades ------------------------------------------
    # Inner front (wall at y=-INNER_Y faces +Y into courtyard; inward is -Y)
    # and inner back (wall at y=+INNER_Y faces -Y; inward is +Y).
    inner_fb_segment = COURTYARD_WIDTH / INNER_FB_SEGMENTS
    for floor_index, z in enumerate(FLOOR_CENTRES_Z):
        for side_index, (y_face, inward_sign) in enumerate((
            (-INNER_Y, -1.0),
            (INNER_Y, 1.0)
        ), start=4):
            for column_index in range(INNER_FB_SEGMENTS):
                x = -INNER_X + (column_index + 0.5) * inner_fb_segment
                hopper = next_hopper()
                recess = HOPPER_CENTER_RECESS if hopper else PANEL_CENTER_RECESS
                parts.append(_slanted_panel(
                    f"Window_InnerFB_{side_index}_{floor_index}_{column_index}",
                    (x, y_face + inward_sign * recess, z),
                    inner_fb_segment - PANEL_WIDTH_MARGIN,
                    PANEL_THICKNESS,
                    slope_length,
                    'x',
                    inward_sign,
                    (
                        "DL_Window_Dark"
                        if hopper
                        else _window_material(floor_index, column_index, side_index)
                    ),
                    hopper=hopper
                ))

    # Inner left (wall at x=-INNER_X faces +X into courtyard; inward is -X)
    # and inner right (wall at x=+INNER_X faces -X; inward is +X).
    inner_lr_segment = COURTYARD_DEPTH / INNER_SIDE_SEGMENTS
    for floor_index, z in enumerate(FLOOR_CENTRES_Z):
        for side_index, (x_face, inward_sign) in enumerate((
            (-INNER_X, -1.0),
            (INNER_X, 1.0)
        ), start=6):
            for column_index in range(INNER_SIDE_SEGMENTS):
                y = -INNER_Y + (column_index + 0.5) * inner_lr_segment
                hopper = next_hopper()
                recess = HOPPER_CENTER_RECESS if hopper else PANEL_CENTER_RECESS
                parts.append(_slanted_panel(
                    f"Window_InnerLR_{side_index}_{floor_index}_{column_index}",
                    (x_face + inward_sign * recess, y, z),
                    inner_lr_segment - PANEL_WIDTH_MARGIN,
                    PANEL_THICKNESS,
                    slope_length,
                    'y',
                    inward_sign,
                    (
                        "DL_Window_Dark"
                        if hopper
                        else _window_material(floor_index, column_index, side_index)
                    ),
                    hopper=hopper
                ))

    return parts


def _build_bands():
    """Slim protruding concrete horizontal bands on outer and inner walls."""
    parts = []
    depth = BAND_PROTRUSION * 2.0
    outer_long = WIDTH + depth
    outer_short = DEPTH
    inner_long = COURTYARD_WIDTH + depth
    inner_short = COURTYARD_DEPTH

    for level_index, z in enumerate(BAND_Z):
        # Outer ring: front/back span the full widened width, sides bridge.
        parts.append(create_box(
            f"Band_OuterFB_A{level_index}",
            (outer_long, depth, BAND_HEIGHT),
            (0.0, -OUTER_Y, z),
            "DL_Concrete"
        ))
        parts.append(create_box(
            f"Band_OuterFB_B{level_index}",
            (outer_long, depth, BAND_HEIGHT),
            (0.0, OUTER_Y, z),
            "DL_Concrete"
        ))
        parts.append(create_box(
            f"Band_OuterLR_A{level_index}",
            (depth, outer_short, BAND_HEIGHT),
            (-OUTER_X, 0.0, z),
            "DL_Concrete"
        ))
        parts.append(create_box(
            f"Band_OuterLR_B{level_index}",
            (depth, outer_short, BAND_HEIGHT),
            (OUTER_X, 0.0, z),
            "DL_Concrete"
        ))

        # Inner courtyard ring.
        parts.append(create_box(
            f"Band_InnerFB_A{level_index}",
            (inner_long, depth, BAND_HEIGHT),
            (0.0, -INNER_Y, z),
            "DL_Concrete"
        ))
        parts.append(create_box(
            f"Band_InnerFB_B{level_index}",
            (inner_long, depth, BAND_HEIGHT),
            (0.0, INNER_Y, z),
            "DL_Concrete"
        ))
        parts.append(create_box(
            f"Band_InnerLR_A{level_index}",
            (depth, inner_short, BAND_HEIGHT),
            (-INNER_X, 0.0, z),
            "DL_Concrete"
        ))
        parts.append(create_box(
            f"Band_InnerLR_B{level_index}",
            (depth, inner_short, BAND_HEIGHT),
            (INNER_X, 0.0, z),
            "DL_Concrete"
        ))

    return parts


def _build_mullions():
    """Slender vertical mullions and heavy outer corner piers."""
    parts = []
    mullion_width = 0.06
    mullion_depth = 0.08

    # Outer front/back mullions at segment boundaries.
    outer_fb_step = WIDTH / OUTER_FB_SEGMENTS
    for index in range(1, OUTER_FB_SEGMENTS):
        x = -OUTER_X + index * outer_fb_step
        for side_index, y in enumerate((-OUTER_Y, OUTER_Y)):
            parts.append(create_box(
                f"Mullion_OuterFB_{side_index}_{index}",
                (mullion_width, mullion_depth, UPPER_MULLION_HEIGHT),
                (x, y, UPPER_MULLION_CENTRE_Z),
                "DL_Concrete"
            ))

    # Outer left/right mullions at segment boundaries.
    outer_lr_step = DEPTH / OUTER_SIDE_SEGMENTS
    for index in range(1, OUTER_SIDE_SEGMENTS):
        y = -OUTER_Y + index * outer_lr_step
        for side_index, x in enumerate((-OUTER_X, OUTER_X)):
            parts.append(create_box(
                f"Mullion_OuterLR_{side_index}_{index}",
                (mullion_depth, mullion_width, UPPER_MULLION_HEIGHT),
                (x, y, UPPER_MULLION_CENTRE_Z),
                "DL_Concrete"
            ))

    # Inner courtyard front/back mullions.
    inner_fb_step = COURTYARD_WIDTH / INNER_FB_SEGMENTS
    for index in range(1, INNER_FB_SEGMENTS):
        x = -INNER_X + index * inner_fb_step
        for side_index, y in enumerate((-INNER_Y, INNER_Y)):
            parts.append(create_box(
                f"Mullion_InnerFB_{side_index}_{index}",
                (mullion_width, mullion_depth, UPPER_MULLION_HEIGHT),
                (x, y, UPPER_MULLION_CENTRE_Z),
                "DL_Concrete"
            ))

    # Inner courtyard left/right mullions.
    inner_lr_step = COURTYARD_DEPTH / INNER_SIDE_SEGMENTS
    for index in range(1, INNER_SIDE_SEGMENTS):
        y = -INNER_Y + index * inner_lr_step
        for side_index, x in enumerate((-INNER_X, INNER_X)):
            parts.append(create_box(
                f"Mullion_InnerLR_{side_index}_{index}",
                (mullion_depth, mullion_width, UPPER_MULLION_HEIGHT),
                (x, y, UPPER_MULLION_CENTRE_Z),
                "DL_Concrete"
            ))

    # Heavy corner piers at the four outer corners.
    pier_size = 0.75
    for index, (x, y) in enumerate((
        (-OUTER_X + pier_size / 2.0, -OUTER_Y + pier_size / 2.0),
        (OUTER_X - pier_size / 2.0, -OUTER_Y + pier_size / 2.0),
        (-OUTER_X + pier_size / 2.0, OUTER_Y - pier_size / 2.0),
        (OUTER_X - pier_size / 2.0, OUTER_Y - pier_size / 2.0)
    )):
        parts.append(create_box(
            f"Pier_OuterCorner{index}",
            (pier_size, pier_size, HEIGHT),
            (x, y, HEIGHT / 2.0),
            "DL_Concrete"
        ))

    return parts


def _build_entrance():
    """Teal glass entrance portal, doorway, steps and sign plate on -Y."""
    parts = []

    portal_depth = 2.0
    portal_width = 6.0
    portal_height = 2.8
    portal_centre_y = -OUTER_Y - portal_depth / 2.0
    parts.append(create_box(
        "Library_EntrancePortal",
        (portal_width, portal_depth, portal_height),
        (0.0, portal_centre_y, portal_height / 2.0),
        "DL_Entrance_Glass"
    ))

    portal_front_y = -OUTER_Y - portal_depth
    # Recessed dark doorway on the portal front face.
    parts.append(create_box(
        "Library_Door",
        (2.4, 0.12, 2.2),
        (0.0, portal_front_y - 0.06, 1.1),
        "DL_Entrance"
    ))

    # Shallow concrete steps/plinth in front of the portal.
    parts.append(create_box(
        "Library_Step0",
        (3.6, 0.6, 0.2),
        (0.0, portal_front_y - 0.3, 0.1),
        "DL_Concrete"
    ))
    parts.append(create_box(
        "Library_Step1",
        (4.2, 0.6, 0.1),
        (0.0, portal_front_y - 0.9, 0.05),
        "DL_Concrete"
    ))

    # Blank cream sign plate mounted above the portal on the band line. Its
    # front stays at Blender y=-6.98 (glTF +Z 6.98) so the 6D.4 CanvasTexture
    # label plane at z=6.985 remains flush.
    parts.append(create_box(
        "Library_SignPlate",
        (4.2, 0.36, 0.6),
        (0.0, -OUTER_Y - 0.30, 3.15),
        "DL_Sign"
    ))

    return parts


def _build_roof():
    """Rooftop plant boxes and antenna mast with cross-arm."""
    parts = []
    parts.append(create_box(
        "Library_Plant0",
        (2.4, 1.8, 0.8),
        (-4.6, 4.2, HEIGHT + 0.4),
        "DL_Roof"
    ))
    parts.append(create_box(
        "Library_Plant1",
        (2.0, 1.6, 0.7),
        (4.6, 4.2, HEIGHT + 0.35),
        "DL_Roof"
    ))
    parts.append(create_box(
        "Library_Plant2",
        (1.8, 1.4, 0.6),
        (4.8, -4.2, HEIGHT + 0.3),
        "DL_Roof"
    ))

    mast_x, mast_y = -4.8, -4.2
    parts.append(create_cylinder(
        "Library_Mast0", 0.16, 2.0, (mast_x, mast_y, HEIGHT + 1.0), "DL_Mast"
    ))
    parts.append(create_cylinder(
        "Library_Mast1", 0.11, 1.6, (mast_x, mast_y, HEIGHT + 2.8), "DL_Mast"
    ))
    parts.append(create_cylinder(
        "Library_Mast2", 0.07, 1.2, (mast_x, mast_y, HEIGHT + 4.2), "DL_Mast"
    ))
    parts.append(create_box(
        "Library_MastArm",
        (1.6, 0.08, 0.08),
        (mast_x, mast_y, HEIGHT + 4.4),
        "DL_Mast"
    ))
    return parts


def _build_glass_link():
    """Short glass-link stub on the -X side at first-floor level."""
    parts = []
    link_z = FLOOR_CENTRES_Z[0]
    link_depth_x = 1.8
    link_centre_x = -OUTER_X - link_depth_x / 2.0
    segment_width = 1.2
    for index, y in enumerate((-0.6, 0.6)):
        parts.append(create_box(
            f"Library_GlassLink_{index}",
            (link_depth_x, segment_width, PANEL_HEIGHT),
            (link_centre_x, y, link_z),
            _window_material(0, index, 4)
        ))
    parts.append(create_box(
        "Library_GlassLink_Cap",
        (link_depth_x + 0.1, 2.6, 0.18),
        (link_centre_x, 0.0, link_z + PANEL_HEIGHT / 2.0 + 0.09),
        "DL_Concrete"
    ))
    parts.append(create_box(
        "Library_GlassLink_Base",
        (link_depth_x + 0.1, 2.6, 0.16),
        (link_centre_x, 0.0, link_z - PANEL_HEIGHT / 2.0 - 0.08),
        "DL_Concrete"
    ))
    return parts


def build_library():
    """Builds the five-storey courtyard library block (mesh "Library")."""
    parts = []

    # Four perimeter wings forming a square ring around the courtyard.
    # Front wing (-Y), back wing (+Y), left (-X) and right (+X) wings.
    wings = [
        ("Library_WingFront", (WIDTH, WING_DEPTH_Y, HEIGHT),
         (0.0, -(INNER_Y + WING_DEPTH_Y / 2.0), HEIGHT / 2.0)),
        ("Library_WingBack", (WIDTH, WING_DEPTH_Y, HEIGHT),
         (0.0, INNER_Y + WING_DEPTH_Y / 2.0, HEIGHT / 2.0)),
        ("Library_WingLeft", (WING_DEPTH_X, COURTYARD_DEPTH, HEIGHT),
         (-(INNER_X + WING_DEPTH_X / 2.0), 0.0, HEIGHT / 2.0)),
        ("Library_WingRight", (WING_DEPTH_X, COURTYARD_DEPTH, HEIGHT),
         (INNER_X + WING_DEPTH_X / 2.0, 0.0, HEIGHT / 2.0))
    ]
    for name, size, location in wings:
        wing = create_box(name, size, location, "DL_Concrete")
        # Bake scale so joined parts keep correct proportions/normals.
        bpy.context.view_layer.objects.active = wing
        bpy.ops.object.select_all(action='DESELECT')
        wing.select_set(True)
        bpy.ops.object.transform_apply(
            location=False, rotation=False, scale=True
        )
        parts.append(wing)

    # Grass courtyard slab at the base of the open courtyard.
    parts.append(create_box(
        "Library_CourtyardSlab",
        (COURTYARD_WIDTH, COURTYARD_DEPTH, 0.1),
        (0.0, 0.0, 0.05),
        "DL_Grass"
    ))

    parts.extend(_build_bands())
    parts.extend(_build_mullions())
    parts.extend(_build_entrance())
    parts.extend(_build_roof())
    parts.extend(_build_glass_link())
    parts.extend(_build_ribbon_windows())

    library = join_objects(parts, "Library")
    apply_flat_shading(library)
    return library
