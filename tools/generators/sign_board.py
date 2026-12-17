"""Large blank sign board prop generator (Tranche 6D.1).

Two short mast posts holding a large cream board, bottom ~1.5 off the ground.
One joined mesh "SignBoard"; the face is blank until 6D.2 adds text.
"""

from .common import (
    apply_flat_shading,
    create_box,
    create_cylinder,
    join_objects
)


def build_sign_board():
    """Builds a large blank sign board (mesh "SignBoard")."""
    parts = [
        create_cylinder(
            "SignBoard_PostLeft", 0.07, 2.0, (-2.0, 0.0, 1.0), "DL_Mast"
        ),
        create_cylinder(
            "SignBoard_PostRight", 0.07, 2.0, (2.0, 0.0, 1.0), "DL_Mast"
        ),
        create_box(
            "SignBoard_Board", (5.0, 0.15, 2.5), (0.0, 0.0, 2.75), "DL_Sign"
        )
    ]

    sign_board = join_objects(parts, "SignBoard")
    apply_flat_shading(sign_board)
    return sign_board
