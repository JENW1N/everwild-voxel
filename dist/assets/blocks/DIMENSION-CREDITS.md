# Multiplayer progression texture credits

Pixel Perfection Community Edition artwork by Hugh "XSSheep" Rutland, Athemis, and Pixel Perfection CE contributors. Licensed under [Creative Commons Attribution-ShareAlike 4.0 International](https://creativecommons.org/licenses/by-sa/4.0/).

Source: [Athemis/PixelPerfectionCE, pinned revision 28e38cab7c1f03f86364ef704f705bebcc13cb3d](https://github.com/Athemis/PixelPerfectionCE/tree/28e38cab7c1f03f86364ef704f705bebcc13cb3d), retrieved 2026-09-13. This matches the revision credited by the game's installed entity and coastal assets.

The 16 selected PNG files and Nether portal animation metadata are unmodified originals. Every original was checked against the Git blob SHA-1 in the previously downloaded repository tree; [asset-manifest.json](asset-manifest.json) also records SHA-256, exact source URL, dimensions, alpha values, and usage. The inspection contact sheet enlarges the textures and shows only the first Nether portal frame; it is an inspection aid, not an additional source texture. Retain attribution and license with redistributed assets; identify future adaptations and keep artwork adaptations under CC BY-SA 4.0.

Publisher evidence is retained in [source-evidence/LICENSE.md](source-evidence/LICENSE.md), [README.md](source-evidence/README.md), and [content_with_issues.md](source-evidence/content_with_issues.md). The pinned issue list identifies only `entity/banner/globe.png` (replacement merged), which is not selected. No Minecraft installation, vanilla JAR, or proprietary default-asset extraction was used. This is the publisher's licensing evidence, not an independent authorship audit.

## Files and integration notes

All paths below are relative to this directory. Thirteen PNGs are 16×16; the three exceptions are listed explicitly.

| Files | Use |
|---|---|
| `block/netherrack.png`, `block/nether_bricks.png`, `block/soul_sand.png`, `block/end_stone.png` | Opaque 16×16 block tiles. |
| `block/end_portal_frame_side.png` | 16×16 side texture, with rows 0–2 transparent and rows 3–15 opaque. Intended for a 13/16-high frame: side-face UV pixels `[0,3,16,16]` avoid stretching the empty rows. |
| `block/end_portal_frame_top.png` | Opaque 16×16 empty-frame top, with a dark inset. |
| `block/end_portal_frame_eye.png` | 16×16 eye model UV sheet, not a full-block overlay. Opaque bounding rectangle is `[4,0,12,12]`: top surface artwork is the lower 8×8 section `[4,4,12,12]`, while the upper four rows provide the small side strip. Render on a raised eye model. |
| `block/nether_portal.png` | 16×512 vertical strip: 32 frames of 16×16. Accompanying `.png.mcmeta` has an empty animation object. Preserve its partial alpha (155–232); use sequential frame UVs and a transparent material. Do not squash the strip into one tile. |
| `block/dragon_egg.png` | Opaque 16×16 surface texture for an egg-shaped voxel model; not a transparent inventory silhouette. |
| `item/ender_pearl.png`, `item/ender_eye.png` | 16×16 transparent inventory sprites. The pack intentionally uses warm red/orange colors. Map `ender_eye.png` to the game's `eye_of_ender` item ID if that is the chosen name. |
| `item/blaze_rod.png`, `item/blaze_powder.png`, `item/end_crystal.png` | 16×16 transparent inventory sprites. |
| `entity/end_crystal/end_crystal.png` | 128×64 transparent entity UV sheet; it contains separate cage/core/base regions. Use a model UV layout; do not tile the whole image over one cube. The separate item sprite is available above. |
| `entity/end_portal.png` | 256×256 opaque portal-effect surface texture. Keep separate from the 16px block atlas; use the renderer's portal surface/effect material. |

The block and item originals are ready for a nearest-neighbor atlas except for the explicitly noted portal strip and shape-specific UVs. This folder contains no generated substitutes and no Site source changes.

Default player variants apply renderer-side clothing tints to the bundled Classic skin. Herobrine adds procedural white eyes. The dragon and End crystals are original procedural models. Uploaded skins are supplied by their players.
