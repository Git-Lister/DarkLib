"""Gnarled dead tree prop generator (Tranche 6D.1).

Twisted tapered trunk, four main branches and twigs. All DL_Trunk, no leaves.
One joined mesh named "DeadTree".
"""

from .common import (
    apply_flat_shading,
    create_tapered_limb,
    join_objects
)

TRUNK = [
    ((0.0, 0.0, 0.0), (0.18, 0.05, 1.0), 0.30, 0.24),
    ((0.18, 0.05, 1.0), (-0.12, 0.10, 2.0), 0.24, 0.18),
    ((-0.12, 0.10, 2.0), (0.12, -0.05, 2.9), 0.18, 0.11)
]

BRANCHES = [
    ((0.10, -0.02, 2.75), (1.60, 0.30, 4.20), 0.11, 0.045),
    ((0.00, 0.02, 2.65), (-1.50, 0.60, 4.00), 0.10, 0.04),
    ((0.05, -0.02, 2.55), (0.30, -1.60, 4.40), 0.09, 0.035),
    ((-0.05, 0.05, 2.70), (-0.30, 1.70, 3.90), 0.08, 0.03)
]

SUB_BRANCHES = [
    ((1.20, 0.22, 3.70), (2.05, 0.60, 4.70), 0.05, 0.015),
    ((-1.05, 0.42, 3.55), (-1.95, 1.10, 4.40), 0.04, 0.012),
    ((0.22, -1.05, 3.75), (0.55, -2.05, 4.80), 0.04, 0.012),
    ((-0.22, 1.05, 3.45), (-0.75, 2.10, 4.30), 0.03, 0.01),
    ((0.75, 0.18, 3.30), (1.10, 0.55, 4.05), 0.045, 0.012)
]


def build_dead_tree():
    """Builds a gnarled leafless dead tree (mesh "DeadTree")."""
    parts = []

    for index, (start, end, radius_start, radius_end) in enumerate(TRUNK):
        parts.append(create_tapered_limb(
            f"DeadTree_Trunk{index}",
            start,
            end,
            radius_start,
            radius_end,
            "DL_Trunk"
        ))

    for index, (start, end, radius_start, radius_end) in enumerate(BRANCHES):
        parts.append(create_tapered_limb(
            f"DeadTree_Branch{index}",
            start,
            end,
            radius_start,
            radius_end,
            "DL_Trunk"
        ))

    for index, (start, end, radius_start, radius_end) in enumerate(SUB_BRANCHES):
        parts.append(create_tapered_limb(
            f"DeadTree_Twig{index}",
            start,
            end,
            radius_start,
            radius_end,
            "DL_Trunk"
        ))

    tree = join_objects(parts, "DeadTree")
    apply_flat_shading(tree)
    return tree
