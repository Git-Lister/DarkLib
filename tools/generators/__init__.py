"""DarkLib modular Blender asset generators.

Each asset module exposes a builder function returning the finished Blender
object. The orchestrator (tools/generate_assets.py) clears the scene, imports
the builder named in tools/asset_manifest.json, finalizes transforms, validates
materials/budgets, exports the .glb and renders a preview.
"""
