# Distinct character skins

Eight original, unmodified PNGs by **isaiah658**, selected from **Minetest Skins Pack 1** (2022-11-23). The author publishes the pack under **CC0 1.0** on the source page and in its bundled Credits.txt. Attribution is optional; retain this credit for provenance.

[Source page](https://opengameart.org/content/minetest-skins-pack-1) · [Original ZIP](https://opengameart.org/sites/default/files/minetest_skins_pack_1.zip) · [CC0 license](https://creativecommons.org/publicdomain/zero/1.0/)

| Local file | Original archive member | Appearance |
|---|---|---|
| adventurer.png | Minetest Skins Pack 1/Skin_1.png | Braided hair, green plaid shirt and brown overalls. |
| knight.png | Minetest Skins Pack 1/Skin_14.png | Steel helmet and segmented gray armor. |
| robot.png | Minetest Skins Pack 1/Skin_17.png | Green optical eyes, metal torso and striped mechanical limbs. |
| ranger.png | Minetest Skins Pack 1/Skin_25.png | Olive hood, covered face and dark leather equipment. |
| arctic.png | Minetest Skins Pack 1/Skin_32.png | White aviator hood, dark beard and brown cold-weather coat. |
| royal.png | Minetest Skins Pack 1/Skin_18.png | Gold crown, purple robe and white trim. |
| scientist.png | Minetest Skins Pack 1/Skin_28.png | Large cyan glasses, white coat and green tie. |
| farmer.png | Minetest Skins Pack 1/Skin_10.png | Yellow straw hat, orange plaid shirt and blue overalls. |

All eight are **64×32 Classic skins with 4-pixel arms**, not slim skins. The PNGs are byte-for-byte unchanged; SHA256 and dimensions are in asset-manifest.json. The source publishes these images inside a ZIP, so the manifest gives its real download URL and exact archive member instead of inventing individual image URLs.

Integration notes:

- Preserve source alpha (including PNG tRNS transparency). Every second head layer is completely transparent except the farmer, whose side faces contain a two-pixel-high straw-hat brim. Do not apply a legacy rule that forcibly makes the whole hat region opaque.
- These are legacy 64×32 sheets: if the avatar renderer assumes a 64×64 modern sheet, pass through the existing legacy normalization/mirrored-limb mapping rather than simply stretching.
- Knight, robot, ranger, arctic, royal and scientist PNGs use indexed-color encoding; adventurer and farmer use RGB with transparency metadata. Browsers decode these correctly. The custom-upload server validator currently expects RGB/RGBA, so bundled presets should be loaded as textures, or normalized through canvas if routed through upload validation. Originals remain unchanged here.
- The contact sheet is an inspection graphic showing front/back texture projections and each original sheet. It is not an in-engine render.
- Suggested IDs and names are selection labels; original author filenames are Skin_1, Skin_14, Skin_17, Skin_25, Skin_32, Skin_18, Skin_28 and Skin_10.
