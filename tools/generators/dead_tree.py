"""Gnarled dead tree prop generator (Tranche 6D.3 polish).

Thick twisted tapered trunk (~0.5 base radius), chunky crooked main branches
reaching ~4.7 m and sub-twigs. All DL_Trunk, no leaves. One joined mesh named
"DeadTree".
"""

from .common import (
    apply_flat_shading,
    create_tapered_limb,
    join_objects
)

TRUNK = [
    ((0.0, 0.0, 0.0), (0.24, 0.10, 0.95), 0.50, 0.36),
    ((0.24, 0.10, 0.95), (-0.14, 0.18, 1.90), 0.36, 0.26),
    ((-0.14, 0.18, 1.90), (0.10, -0.04, 2.80), 0.26, 0.17)
]

# Each main branch is two crooked segments: (start, elbow, end, radii).
MAIN_BRANCHES = [
    (
        ((0.04, 0.00, 2.70), (0.95, 0.35, 3.65), (1.75, 0.55, 4.60)),
        (0.15, 0.065), (0.065, 0.03)
    ),
    (
        ((-0.02, 0.02, 2.66), (-0.85, 0.55, 3.60), (-1.55, 1.00, 4.55)),
        (0.14, 0.06), (0.06, 0.028)
    ),
    (
        ((0.06, -0.02, 2.60), (0.35, -0.95, 3.60), (0.70, -1.85, 4.70)),
        (0.13, 0.055), (0.055, 0.025)
    ),
    (
        ((-0.05, 0.06, 2.64), (-0.45, 0.95, 3.50), (-0.85, 1.85, 4.35)),
        (0.12, 0.05), (0.05, 0.022)
    ),
    (
        ((0.08, 0.00, 2.72), (0.20, 0.15, 3.70), (0.05, 0.35, 4.95)),
        (0.12, 0.05), (0.05, 0.02)
    )
]

SUB_BRANCHES = [
    ((1.10, 0.40, 3.85), (1.85, 0.95, 4.45), 0.05, 0.015),
    ((-1.00, 0.68, 3.80), (-1.90, 1.35, 4.30), 0.045, 0.014),
    ((0.48, -1.25, 3.95), (1.10, -2.05, 4.55), 0.045, 0.013),
    ((-0.62, 1.25, 3.75), (-1.25, 2.05, 4.20), 0.04, 0.012),
    ((0.15, 0.25, 4.25), (0.45, 0.65, 4.90), 0.04, 0.012),
    ((0.30, -0.75, 3.60), (0.20, -1.20, 4.35), 0.035, 0.011)
]


def _add_limb(parts, name, start, end, radius_start, radius_end):
    parts.append(create_tapered_limb(
        name,
        start,
        end,
        radius_start,
        radius_end,
        "DL_Trunk"
    ))


def build_dead_tree():
    """Builds a gnarled leafless dead tree (mesh "DeadTree")."""
    parts = []

    for index, (start, end, radius_start, radius_end) in enumerate(TRUNK):
        _add_limb(
            parts,
            f"DeadTree_Trunk{index}",
            start,
            end,
            radius_start,
            radius_end
        )

    branch_index = 0
    for (start, elbow, end), radii_a, radii_b in MAIN_BRANCHES:
        _add_limb(
            parts,
            f"DeadTree_Branch{branch_index}A",
            start,
            elbow,
            radii_a[0],
            radii_a[1]
        )
        _add_limb(
            parts,
            f"DeadTree_Branch{branch_index}B",
            elbow,
            end,
            radii_b[0],
            radii_b[1]
        )
        branch_index += 1

    for index, (start, end, radius_start, radius_end) in enumerate(SUB_BRANCHES):
        _add_limb(
            parts,
            f"DeadTree_Twig{index}",
            start,
            end,
            radius_start,
            radius_end
        )

    tree = join_objects(parts, "DeadTree")
    apply_flat_shading(tree)
    return tree
