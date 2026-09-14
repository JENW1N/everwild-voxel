# Everwild procedural dragon asset

`dragon-model.js` is an original, texture-free Three.js r186 model. It lives outside the Site checkout for root-agent review and integration. No Site source files were edited.

## Integration

```js
import { createDragonModel, animateDragonModel, disposeDragonModel } from './dragon-model.js';

const dragon = createDragonModel();
scene.add(dragon);

// The game owns position, rotation, scale, velocity, collisions and removal.
dragon.position.copy(bossAnchor);
dragon.rotation.y = heading; // +Z faces forward
animateDragonModel(dragon, {
  time: simulationSeconds,
  phase: 'flying',
  wingSpeed: 1,
  hurt: hurtFlashStrength,
  dying: false
}, dtSeconds);

// On despawn/unload; idempotent, removes root from its parent.
disposeDragonModel(dragon);
```

The root's transform is never animated. Its origin is approximately the standing foot plane; the body rests 2.6 model units above it. At unit scale the dragon is about 17 units nose-to-tail and has a maximum spread of about 15.5 units. Perched width is about 6.8 units. Use the game-owned root transform to place the asset. Models are not collision shapes.

`phase` supports `flying`, `perching`, `perched`, `landing`, `takingOff`, `dying`, and `dead`. Perch/landing phases blend toward the folded-wing standing pose; flying/takingOff blend out. Always supply `dt` for transitions. To start already perched, advance the pose locally for roughly one second before showing it (or allow the natural landing blend). Absolute `time` drives wing/neck/tail movement; omitted time accumulates from `dt`. Set `wingSpeed: 0` for neutral wings; fully freeze animation by holding `time` constant and supplying `dt: 0`.

`hurt` is a clamped 0–1 temporary material tint. `dying: true` or phase `dying` advances a 3.2-second wing fold, body roll, jaw opening and eye-emission fade. Numeric `dying` explicitly selects progress 0–1 for deterministic networking. Phase `dead` sets completion. The owning game must drive death altitude/fall/removal; the asset cannot discover terrain and the rolled silhouette extends below the standing anchor. Keep the death pose airborne, or position its root using collision bounds before displaying a grounded corpse.

## Ownership and rendering

- One Group owns all of its geometries and 8 materials; no cross-instance resources, global lights, textures, clocks, camera changes or world mutations.
- `disposeDragonModel` disposes only resources created for that instance, once. Caller-attached resources are never disposed. The group is removed and cleared; independently dispose any caller-owned attachments.
- 55 meshes after merging rigid boxes per joint/material; 1,140 triangles. A single normal pass costs 55 asset draw calls; an enabled shadow pass adds up to another 55. Neck, tail, limbs, jaw, wing shoulders and elbows remain independent joints.
- Thin DoubleSide wing membranes use 8 vertices and 6 triangles each. Their vertices follow the elbow, keeping the membrane attached during folding. Animation updates their normals/bounds; no per-frame geometry/material creation or topology changes.
- Meshes cast and receive shadows. Standard materials use renderer/world lighting; no baked-in lighting or atmosphere hook. If the game installs material hooks, install them on these owned materials after creation and preserve the base color/emissive contract used by hurt/death animation.
- `root.userData.dragonModel` exposes descriptive metadata only. Animate/dispose the exact returned root, not a generic `Group.clone()`; the private rig/resource registry is instance-specific.

## Verification

See `dragon-qa/functional-report.json` and `dragon-qa/visual-report.json`. Functional checks exercise all seven phases over 1,260 frames, finite attributes/matrices, membrane triangle area, independent ownership, root transform preservation, hurt isolation, phase behavior and idempotent resource disposal. Browser previews use the game's installed Three.js r186 files read-only.

Preview images: `01-flight-front.png`, `02-flight-rear.png`, `03-perched.png`, `04-head.png`, `05-dying.png`, `06-hurt.png`, and `07-dead.png` in `dragon-qa/`. The head image intentionally crops the distant wings/tail to inspect the face; full-asset views fit the whole model. Death previews use an owner-supplied altitude of 6 units to show the airborne roll. These are isolated asset renders, not game integration screenshots.

Rerun from the workspace root:

```text
node work/multiplayer-assets/dragon-qa/test.mjs
python work/multiplayer-assets/dragon-qa/capture.py
```

The Python capture serves an isolated viewer on port 4176, reads the Site's vendored Three.js files, closes its headless Chrome instance, then stops its server.
