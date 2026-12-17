"""DarkLib asset generator orchestrator.

Run headlessly through Blender:
    blender -b --factory-startup --python-exit-code 1 -P tools/generate_assets.py -- public/assets/blender

Loads tools/asset_manifest.json, builds each asset in an isolated empty scene,
finalizes transforms (base-centre origin), validates materials and budgets,
exports .glb files, renders preview PNGs and writes previews/index.html.
"""

import importlib
import json
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from generators.common import (  # noqa: E402
    check_budget,
    clear_scene,
    export_glb,
    finalize_asset,
    iter_mesh_objects,
    render_preview,
    write_preview_index_html
)

MANIFEST_PATH = os.path.join(SCRIPT_DIR, "asset_manifest.json")


def load_manifest(path=MANIFEST_PATH):
    """Loads the asset manifest JSON."""
    with open(path, "r", encoding="utf-8") as handle:
        return json.load(handle)


def resolve_builder(builder_spec):
    """Resolves a 'generators.<module>:<func>' builder string to a callable."""
    if ":" not in builder_spec:
        raise ValueError(
            f"Invalid builder spec '{builder_spec}' (expected 'module:function')"
        )
    module_name, func_name = builder_spec.split(":", 1)
    module = importlib.import_module(module_name)
    builder = getattr(module, func_name, None)
    if builder is None or not callable(builder):
        raise AttributeError(f"Builder '{builder_spec}' not found")
    return builder


def validate_materials(obj, asset_cfg, prefix="DL_"):
    """Validates all mesh materials (including hierarchy descendants) use the
    prefix and the required material list is present."""
    material_names = []
    for mesh_obj in iter_mesh_objects(obj):
        for slot in mesh_obj.material_slots:
            if slot.material is not None:
                material_names.append(slot.material.name)
    unique_names = sorted(set(material_names))

    if not unique_names:
        raise ValueError(f"Asset '{asset_cfg.get('id')}' has no materials")

    invalid = [name for name in unique_names if not name.startswith(prefix)]
    if invalid:
        raise ValueError(
            f"Asset '{asset_cfg.get('id')}' has materials violating "
            f"'{prefix}*' contract: {invalid}"
        )

    missing = [
        name for name in asset_cfg.get("materials", [])
        if name not in unique_names
    ]
    if missing:
        raise ValueError(
            f"Asset '{asset_cfg.get('id')}' is missing required materials: {missing}"
        )
    return unique_names


def main():
    argv = sys.argv
    argv = argv[argv.index("--") + 1:] if "--" in argv else []
    output_dir = argv[0] if argv else "public/assets/blender"
    output_dir = os.path.abspath(output_dir)
    os.makedirs(output_dir, exist_ok=True)

    previews_dir = os.path.join(output_dir, "previews")
    os.makedirs(previews_dir, exist_ok=True)

    manifest = load_manifest()
    material_contract = manifest.get("material_contract", {})
    prefix = material_contract.get("prefix", "DL_")
    assets = manifest.get("assets", [])
    if not assets:
        raise ValueError("Manifest has no assets to generate")

    assets_stats = []
    print(
        f"Loaded manifest v{manifest.get('version')} "
        f"with {len(assets)} asset(s)"
    )

    for asset_cfg in assets:
        asset_id = asset_cfg["id"]
        builder_spec = asset_cfg["builder"]
        output_path = os.path.join(output_dir, asset_cfg["output"])

        print(f"Building asset '{asset_id}' via {builder_spec} ...")
        clear_scene()
        builder = resolve_builder(builder_spec)
        obj = builder()
        if obj is None:
            raise RuntimeError(
                f"Builder '{builder_spec}' returned no object for '{asset_id}'"
            )

        finalize_asset(obj)
        material_names = validate_materials(obj, asset_cfg, prefix=prefix)

        os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
        check_budget(obj, asset_cfg, output_path)
        export_glb(obj, output_path)
        stats = check_budget(obj, asset_cfg, output_path)

        preview_name = f"{asset_id}.png"
        preview_path = os.path.join(previews_dir, preview_name)
        if not render_preview(obj, preview_path, asset_cfg):
            preview_name = None

        stats.update({
            "id": asset_id,
            "output": asset_cfg["output"],
            "materials": material_names,
            "preview": preview_name,
        })
        assets_stats.append(stats)
        print(
            f"Asset '{asset_id}' exported to {output_path} "
            f"({stats['triangles']} tris, {stats['file_kb']:.1f} KB)"
        )

    write_preview_index_html(previews_dir, assets_stats)
    print(f"Preview index written to {os.path.join(previews_dir, 'index.html')}")
    print("Asset generation complete.")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"Asset generation failed: {exc}", file=sys.stderr)
        raise
