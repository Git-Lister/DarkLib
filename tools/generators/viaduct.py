"""Elevated Mancunian Way concrete viaduct asset generator (Tranche 6D.4).

A background-level elevated concrete road bridge running along local X,
with a flat deck, dark underside soffit volume, edge parapets and brutalist
concrete piers with cap beams. Positioned/rotated in MapScene so it runs
top-left to right-middle across the baseboard and over Oxford Road.
One joined mesh named "Viaduct".
"""

from .common import (
    apply_flat_shading,
    create_box,
    join_objects
)

LENGTH = 63.0
WIDTH = 3.4
# Piers skip the Oxford Road crossing near local x ~28.3; the last pier sits
# just beyond the road on the right end of the deck.
PIERS = [-29.5, -22.0, -14.5, -7.0, 0.5, 8.0, 15.5, 22.5, 30.8]

DECK_BOTTOM = 5.2
DECK_THICKNESS = 0.7
DECK_CENTRE_Z = DECK_BOTTOM + DECK_THICKNESS / 2.0
PARAPET_HEIGHT = 0.75
PARAPET_WIDTH = 0.25


def build_viaduct():
    """Builds the elevated Mancunian Way viaduct (mesh "Viaduct")."""
    parts = []

    # Main concrete deck slab.
    parts.append(create_box(
        "Viaduct_Deck",
        (LENGTH, WIDTH, DECK_THICKNESS),
        (0.0, 0.0, DECK_CENTRE_Z),
        "DL_Concrete"
    ))

    # Darker underside soffit/shadow slab.
    parts.append(create_box(
        "Viaduct_Soffit",
        (LENGTH, WIDTH - 0.5, 0.14),
        (0.0, 0.0, DECK_BOTTOM - 0.07),
        "DL_Roof"
    ))

    # Edge parapets/barriers along both sides of the deck.
    for index, y in enumerate((
        -(WIDTH / 2.0 - PARAPET_WIDTH / 2.0),
        WIDTH / 2.0 - PARAPET_WIDTH / 2.0
    )):
        parts.append(create_box(
            f"Viaduct_Parapet{index}",
            (LENGTH, PARAPET_WIDTH, PARAPET_HEIGHT),
            (0.0, y, DECK_BOTTOM + DECK_THICKNESS + PARAPET_HEIGHT / 2.0),
            "DL_Concrete"
        ))

    # Brutalist concrete piers with cap beams under the deck.
    for index, x in enumerate(PIERS):
        parts.append(create_box(
            f"Viaduct_Pier{index}",
            (1.0, 1.0, DECK_BOTTOM - 0.45),
            (x, 0.0, (DECK_BOTTOM - 0.45) / 2.0),
            "DL_Concrete"
        ))
        parts.append(create_box(
            f"Viaduct_PierCap{index}",
            (1.25, WIDTH + 0.35, 0.45),
            (x, 0.0, DECK_BOTTOM - 0.225),
            "DL_Concrete"
        ))

    viaduct = join_objects(parts, "Viaduct")
    apply_flat_shading(viaduct)
    return viaduct
