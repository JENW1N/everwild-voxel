# Pixel Perfection adaptation notice

Adaptation date: 2026-09-11. Adaptations prepared for the user's browser voxel game.

The underlying Pixel Perfection artwork is by Hugh "XSSheep" Rutland and contributors identified in `ASSET-CREDITS.md`. Original artwork and these texture adaptations are licensed under Creative Commons Attribution-ShareAlike 4.0 International: https://creativecommons.org/licenses/by-sa/4.0/

Original sources remain unchanged in the sibling `pixel-perfection/` and `pixel-perfection-ce/` directories. The authoritative per-file source and operation record is `../ready-mapping.json`.

Changes made for the ready set:

- `grass_side`: original grass-side alpha overlay composited over the pack's original dirt tile.
- `grass_snowy_side`: original snowy-side overlay composited over the pack's original dirt tile.
- `coal_ore`, `iron_ore`, `gold_ore`, `diamond_ore`, `copper_ore`: the corresponding original mineral alpha overlays composited over the pack's original stone tile. The explicit community-edition `redstone_ore` is already a complete tile and was copied unchanged.
- `chest_front`, `chest_side`, `chest_top`: original 14×14 faces centered in 16×16; outer pixels duplicated into the one-pixel border. No smoothing.
- `water`, `water_flowing`, `lava`: first 16×16 frame cropped from each original 16×256 strip. Original strips are preserved in `animations/`.
- `redstone_wire`, `redstone_wire_on`: original grayscale line sprites combined into a cross, with the second line rotated 90 degrees and the original center dot added. RGB multiplied by dark red `(116,15,19)` or bright red `(246,37,37)` respectively; source alpha retained.
- `beech_leaves`: explicit birch foliage luminance remapped to 50–100% of green `(154,190,90)` to bake a biome-like foliage color; alpha retained.
- `vines`: vine luminance remapped to 50–100% of green `(83,128,76)`; alpha retained.
- `bed_side`, `bed_head_side`: the visible 16×9 mattress/frame strip was cropped from rows 7–15, then resized vertically to 16×16 with nearest sampling, for mapping onto the game's 0.5625-block bed side. The original blue/teal color remains.
- `maple_log_side` and `maple_log_top`: unchanged oak log faces deliberately aliased for maple because the pack has no native maple logs. `maple_leaves`: unchanged autumn-red aspen foliage deliberately aliased for maple.
- Other block, item and UI sprites: copied unchanged under names used by the game. Species/material aliases and item usage notes are identified in the mapping. Unchanged pixels may have different filenames.
- Contact sheets: nearest-neighbor enlargement, labels, and checkerboard transparency previews. These are review artifacts and are not game texture atlases.

The Monocraft font was copied unchanged and is licensed separately under SIL OFL 1.1. Its copyright and license are included in `fonts/OFL.txt` and `licenses/Monocraft-OFL.txt`.

If further texture edits are made during integration, add their descriptions to this notice and retain the source attribution and license.
