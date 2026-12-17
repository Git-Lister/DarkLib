"""Directional signpost prop generator (Tranche 6D.1).

Mast pole with three arrow plates at different heights. One joined mesh
"Signpost".
"""

from .common import (
    apply_flat_shading,
    create_box,
    create_cylinder,
    join_objects
)


def build_signpost():
    """Builds a directional signpost (mesh "Signpost")."""
    parts = [
        create_cylinder(
            "Signpost_Pole", 0.06, 3.4, (0.0, 0.0, 1.7), "DL_Mast"
        ),
        create_box(
            "Signpost_Plate0", (1.3, 0.06, 0.3), (0.45, 0.0, 3.15),
            "DL_Sign"
        ),
        create_box(
            "Signpost_Plate1", (1.3, 0.06, 0.3), (-0.45, 0.0, 2.7),
            "DL_Sign"
        ),
        create_box(
            "Signpost_Plate2", (1.3, 0.06, 0.3), (0.45, 0.0, 2.25),
            "DL_Sign"
        )
    ]

    signpost = join_objects(parts, "Signpost")
    apply_flat_shading(signpost)
    return signpost
