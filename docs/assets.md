# 3D Asset Notes

## Current GLB Models

- File: `web/public/models/RobotExpressive.glb`
- Source: https://threejs.org/examples/models/gltf/RobotExpressive/
- License: CC0 1.0, as noted in `web/public/models/RobotExpressive-README.md`
- Purpose: Default animated robot base for Scout, Builder, and Guardian armor-kit variants.

- File: `docs/reference-models/Xbot.glb`
- Source: https://threejs.org/examples/models/gltf/Xbot.glb
- Purpose: Dormant prototype asset retained for comparison; no longer used by the default preview.

- File: `docs/reference-models/Soldier.glb`
- Source: https://threejs.org/examples/models/gltf/Soldier.glb
- Purpose: Dormant prototype asset retained for comparison; no longer used by the default preview.

The default preview now keeps `RobotExpressive.glb` as the single animated base and differentiates ranks through socketed armor, backpack, shoulder, arm, leg, and antenna parts. Xbot and Soldier are weaker visual matches, so they are archived outside `web/public` and are not copied into the preview build.

- File: `web/public/models/CodexForgeMech.glb`
- Source: generated locally by `web/scripts/generate-codex-forge-mech.mjs`
- Purpose: Codex-generated static hard-surface GLB prototype, available with `?model=codex`.
- Limitation: no rig, skin weights, or animation clips; it is useful for shape and asset-pipeline validation, not as a final animated character.

## Replacement Path

1. Place production mech assets under `web/public/models/`.
2. Update `ROBOT_MODEL_URL` in `web/src/MechScene.tsx`, or add a new explicit preview flag for a second production model.
3. Adjust `getRankChassis`, `getAssetModelScale`, material mapping, and animation names.
4. Keep rank-specific attachments optional around the imported model.
