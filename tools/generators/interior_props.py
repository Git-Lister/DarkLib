"""Institutional interior prop generators (Tranche 6F).

Five flat-shaded, low-poly props for the DarkLib library interior. Each
builder returns one joined mesh with its base at Z=0 and its front details
facing -Y in Blender (glTF +Z forward):

    TerminalDesk  reception/terminal desk with CRT, keyboard and drawers
    CardCatalogue wooden 3x5 card catalogue cabinet with sign plate
    Bookshelf     tall five-row shelf unit filled with blocky books
    DoorPortal    dull-green door in a dark frame with wired glass
    CeilingLight  twin-tube fluorescent light fixture
"""

import math

from .common import (
    apply_flat_shading,
    create_box,
    create_cylinder,
    join_objects
)


def build_terminal_desk():
    """Builds the reception/terminal desk (mesh "TerminalDesk")."""
    parts = []

    # Chunky desk top and twin pedestal bodies (front faces -Y).
    parts.append(create_box(
        "TerminalDesk_Top", (2.4, 1.0, 0.08), (0.0, 0.0, 0.70), "DL_Desk"
    ))
    parts.append(create_box(
        "TerminalDesk_PedestalLeft", (0.72, 0.86, 0.68),
        (-0.80, 0.0, 0.34), "DL_Desk"
    ))
    parts.append(create_box(
        "TerminalDesk_PedestalRight", (0.72, 0.86, 0.68),
        (0.80, 0.0, 0.34), "DL_Desk"
    ))
    parts.append(create_box(
        "TerminalDesk_ModestyPanel", (1.0, 0.08, 0.48),
        (0.0, 0.40, 0.48), "DL_Desk"
    ))
    parts.append(create_box(
        "TerminalDesk_FrontTrim", (2.36, 0.04, 0.05),
        (0.0, -0.49, 0.70), "DL_Metal"
    ))

    # Right pedestal: three shallow drawers with metal pulls.
    for index, z in enumerate((0.14, 0.34, 0.54)):
        parts.append(create_box(
            f"TerminalDesk_DrawerR{index}", (0.60, 0.06, 0.16),
            (0.80, -0.455, z + 0.03), "DL_Desk"
        ))
        parts.append(create_box(
            f"TerminalDesk_PullR{index}", (0.24, 0.035, 0.035),
            (0.80, -0.505, z + 0.03), "DL_Metal"
        ))

    # Left pedestal: two deeper drawers with metal pulls.
    for index, z in enumerate((0.20, 0.48)):
        parts.append(create_box(
            f"TerminalDesk_DrawerL{index}", (0.60, 0.06, 0.22),
            (-0.80, -0.455, z + 0.04), "DL_Desk"
        ))
        parts.append(create_box(
            f"TerminalDesk_PullL{index}", (0.24, 0.035, 0.035),
            (-0.80, -0.505, z + 0.04), "DL_Metal"
        ))

    # Boxy CRT terminal on the desktop with a recessed green screen.
    parts.append(create_box(
        "TerminalDesk_CRTCasing", (0.64, 0.40, 0.30),
        (0.0, 0.18, 0.89), "DL_Metal"
    ))
    parts.append(create_box(
        "TerminalDesk_CRTScreen", (0.48, 0.025, 0.20),
        (0.0, -0.032, 0.90), "DL_Screen"
    ))
    parts.append(create_box(
        "TerminalDesk_CRTBase", (0.52, 0.30, 0.025),
        (0.0, 0.18, 0.7525), "DL_Metal"
    ))

    # Keyboard in front of the CRT (keys sit on a darker desk slab).
    parts.append(create_box(
        "TerminalDesk_Keyboard", (0.78, 0.24, 0.035),
        (0.0, -0.26, 0.7575), "DL_Desk"
    ))
    parts.append(create_box(
        "TerminalDesk_Keys", (0.68, 0.16, 0.02),
        (0.0, -0.24, 0.785), "DL_Metal"
    ))

    terminal = join_objects(parts, "TerminalDesk")
    apply_flat_shading(terminal)
    return terminal


def build_card_catalogue():
    """Builds the wooden card catalogue cabinet (mesh "CardCatalogue")."""
    parts = []

    # Plinth, cabinet body and overhanging cornice top.
    parts.append(create_box(
        "CardCatalogue_Plinth", (1.48, 0.46, 0.08),
        (0.0, 0.0, 0.04), "DL_Desk"
    ))
    parts.append(create_box(
        "CardCatalogue_Body", (1.6, 0.52, 1.04),
        (0.0, 0.0, 0.60), "DL_Desk"
    ))
    parts.append(create_box(
        "CardCatalogue_Top", (1.68, 0.56, 0.06),
        (0.0, 0.0, 1.15), "DL_Desk"
    ))
    parts.append(create_box(
        "CardCatalogue_SignPlate", (1.2, 0.05, 0.16),
        (0.0, -0.235, 1.26), "DL_Sign"
    ))

    # 3 columns x 5 rows drawer grid on the -Y front face.
    column_x = (-0.47, 0.0, 0.47)
    row_z = (0.19, 0.375, 0.56, 0.745, 0.93)
    for row_index, z in enumerate(row_z):
        for column_index, x in enumerate(column_x):
            parts.append(create_box(
                f"CardCatalogue_Drawer_{row_index}_{column_index}",
                (0.44, 0.025, 0.155),
                (x, -0.2725, z),
                "DL_Desk"
            ))
            parts.append(create_box(
                f"CardCatalogue_Pull_{row_index}_{column_index}",
                (0.16, 0.02, 0.035),
                (x, -0.30, z),
                "DL_Metal"
            ))

    card_catalogue = join_objects(parts, "CardCatalogue")
    apply_flat_shading(card_catalogue)
    return card_catalogue


def build_bookshelf():
    """Builds the tall five-row bookshelf unit (mesh "Bookshelf")."""
    parts = []

    # Cabinet frame: back board, side panels, plinth, top and four shelves.
    parts.append(create_box(
        "Bookshelf_Back", (2.2, 0.06, 2.6),
        (0.0, 0.195, 1.30), "DL_Desk"
    ))
    parts.append(create_box(
        "Bookshelf_SideLeft", (0.08, 0.45, 2.6),
        (-1.06, 0.0, 1.30), "DL_Desk"
    ))
    parts.append(create_box(
        "Bookshelf_SideRight", (0.08, 0.45, 2.6),
        (1.06, 0.0, 1.30), "DL_Desk"
    ))
    parts.append(create_box(
        "Bookshelf_Bottom", (2.2, 0.45, 0.10),
        (0.0, 0.0, 0.05), "DL_Desk"
    ))
    parts.append(create_box(
        "Bookshelf_Top", (2.2, 0.45, 0.10),
        (0.0, 0.0, 2.55), "DL_Desk"
    ))
    for index, z in enumerate((0.58, 1.06, 1.54, 2.02)):
        parts.append(create_box(
            f"Bookshelf_Shelf{index}", (2.04, 0.39, 0.06),
            (0.0, -0.015, z), "DL_Desk"
        ))

    # Blocky books in five rows, alternating dull green and brown tones.
    row_floor_z = (0.10, 0.61, 1.09, 1.57, 2.05)
    book_materials = ("DL_Accent_Green", "DL_Carpet")
    book_widths = (0.19, 0.17, 0.21, 0.18, 0.20, 0.16, 0.19, 0.18)
    book_heights = (0.34, 0.29, 0.36, 0.31, 0.27, 0.33, 0.30, 0.25)
    start_x = -0.88
    for row_index, floor_z in enumerate(row_floor_z):
        x = start_x
        for book_index, (width, height) in enumerate(
            zip(book_widths, book_heights)
        ):
            # Deterministic per-row variation keeps the shelves lively while
            # remaining fully reproducible.
            row_height = max(0.20, height - ((row_index + book_index) % 3) * 0.015)
            material = book_materials[(row_index + book_index) % 2]
            center_x = x + width / 2.0
            center_z = floor_z + row_height / 2.0
            parts.append(create_box(
                f"Bookshelf_Book_{row_index}_{book_index}",
                (width, 0.26, row_height),
                (center_x, -0.03, center_z),
                material
            ))
            x += width + 0.045

    bookshelf = join_objects(parts, "Bookshelf")
    apply_flat_shading(bookshelf)
    return bookshelf


def build_door_portal():
    """Builds the institutional door portal (mesh "DoorPortal")."""
    parts = []

    # Dark metal jambs, header and threshold framing the 1.4 x 2.4 portal.
    parts.append(create_box(
        "DoorPortal_JambLeft", (0.10, 0.22, 2.4),
        (-0.65, 0.0, 1.20), "DL_Metal"
    ))
    parts.append(create_box(
        "DoorPortal_JambRight", (0.10, 0.22, 2.4),
        (0.65, 0.0, 1.20), "DL_Metal"
    ))
    parts.append(create_box(
        "DoorPortal_Header", (1.40, 0.22, 0.12),
        (0.0, 0.0, 2.34), "DL_Metal"
    ))
    parts.append(create_box(
        "DoorPortal_Threshold", (1.28, 0.20, 0.04),
        (0.0, 0.0, 0.02), "DL_Metal"
    ))

    # Dull-green door slab.
    parts.append(create_box(
        "DoorPortal_Slab", (1.20, 0.08, 2.26),
        (0.0, 0.0, 1.15), "DL_Door"
    ))

    # Small wired-glass window in the upper door panel.
    parts.append(create_box(
        "DoorPortal_Glass", (0.56, 0.03, 0.40),
        (0.0, -0.045, 1.72), "DL_Window_Dark"
    ))
    for index, z in enumerate((1.50, 1.94)):
        parts.append(create_box(
            f"DoorPortal_WindowFrameH{index}", (0.64, 0.04, 0.04),
            (0.0, -0.05, z), "DL_Metal"
        ))
    for index, x in enumerate((-0.30, 0.30)):
        parts.append(create_box(
            f"DoorPortal_WindowFrameV{index}", (0.04, 0.04, 0.48),
            (x, -0.05, 1.72), "DL_Metal"
        ))
    # Wire mesh: two horizontal and two vertical metal bars.
    for index, z in enumerate((1.64, 1.80)):
        parts.append(create_box(
            f"DoorPortal_WireH{index}", (0.56, 0.02, 0.025),
            (0.0, -0.065, z), "DL_Metal"
        ))
    for index, x in enumerate((-0.12, 0.12)):
        parts.append(create_box(
            f"DoorPortal_WireV{index}", (0.025, 0.02, 0.40),
            (x, -0.065, 1.72), "DL_Metal"
        ))

    # Metal push plate, lever handle and kick plate.
    parts.append(create_box(
        "DoorPortal_PushPlate", (0.08, 0.03, 0.26),
        (0.45, -0.055, 1.12), "DL_Metal"
    ))
    parts.append(create_box(
        "DoorPortal_Handle", (0.20, 0.03, 0.04),
        (0.40, -0.075, 1.16), "DL_Metal"
    ))
    parts.append(create_box(
        "DoorPortal_KickPlate", (1.08, 0.02, 0.18),
        (0.0, -0.05, 0.18), "DL_Metal"
    ))

    door = join_objects(parts, "DoorPortal")
    apply_flat_shading(door)
    return door


def build_ceiling_light():
    """Builds the twin-tube ceiling light fixture (mesh "CeilingLight")."""
    parts = []

    # Shallow dark metal housing tray and end caps.
    parts.append(create_box(
        "CeilingLight_Housing", (1.4, 0.16, 0.06),
        (0.0, 0.0, 0.11), "DL_Metal"
    ))
    for index, x in enumerate((-0.66, 0.66)):
        parts.append(create_box(
            f"CeilingLight_EndCap{index}", (0.08, 0.24, 0.09),
            (x, 0.0, 0.075), "DL_Metal"
        ))

    # Twin pale green fluorescent tubes running along local X.
    for index, y in enumerate((-0.07, 0.07)):
        parts.append(create_cylinder(
            f"CeilingLight_Tube{index}",
            0.045,
            1.18,
            (0.0, y, 0.045),
            "DL_Screen",
            vertices=8,
            rotation=(0.0, math.pi / 2.0, 0.0)
        ))

    light = join_objects(parts, "CeilingLight")
    apply_flat_shading(light)
    return light
