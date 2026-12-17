"""Street lamp prop generator (Tranche 6D.1).

Slender mast pole with housing and a lit lens. One joined mesh "LampPost".
"""

from .common import (
    apply_flat_shading,
    create_box,
    create_cylinder,
    join_objects
)


def build_lamp_post():
    """Builds a street lamp (mesh "LampPost")."""
    parts = [
        create_box(
            "LampPost_Base", (0.5, 0.5, 0.2), (0.0, 0.0, 0.1), "DL_Mast"
        ),
        create_cylinder(
            "LampPost_Pole", 0.07, 4.8, (0.0, 0.0, 2.5), "DL_Mast"
        ),
        create_box(
            "LampPost_Housing", (0.55, 0.55, 0.3), (0.0, 0.0, 5.0), "DL_Mast"
        ),
        create_box(
            "LampPost_Lens", (0.4, 0.4, 0.08), (0.0, 0.0, 4.82),
            "DL_Window_Lit"
        )
    ]

    lamp = join_objects(parts, "LampPost")
    apply_flat_shading(lamp)
    return lamp
