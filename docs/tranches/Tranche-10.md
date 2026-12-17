# TRANCHE 10 — MCP Ultra Interactive Asset Studio & VLM Review Loop

> **STATUS: PLACEHOLDER** — scope subject to refinement after preceding tranches land.

## Goal
Use the Blender MCP Ultra gateway for interactive asset iteration and introduce a
VLM/visual-feedback review loop for hero assets.

## Deliverables
- Use the Blender MCP Ultra gateway (`blender-mcp-server`) from OpenCode for
  interactive asset iteration, parameter tuning, and render/preview review.
- Introduce VLM/visual-feedback review sheets for hero assets and human-in-the-loop
  approval before committing regenerated `.glb` files.
- Formalize asset review/approval steps alongside the batch generator.

## Out of Scope
- Not required for batch pipeline correctness.
- Does not replace the deterministic headless generator.

## Dependencies
- Tranche 6B (MCP Ultra gateway configuration) and Tranche 6C (headless generator and
  preview/contact sheets).
- Tranche 6D/6F (hero assets to review).
