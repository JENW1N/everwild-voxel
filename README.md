# Everwild — A Voxel World

A single-player Minecraft-inspired sandbox built for this Astra presentation. It runs entirely in a modern browser with WebGL, and its assets are included locally.

## Play locally

Install Node.js if needed, then double-click `Start-Everwild.cmd` on Windows. On any platform, run `node serve.mjs` in this folder and open http://127.0.0.1:4174. Keep the terminal open while playing. Opening `index.html` directly from the filesystem will not load ES modules.

## Your first day

Choose **Survival** to start with empty pockets. Gather a log, turn it into planks, make sticks and a crafting table, then place the table and right-click it for tool recipes. The nearby cottage chest contains a few supplies. Mine coal for torches and stone for stronger tools; smelt ore in a furnace. Harvest wheat for bread. Find shelter before nightfall.

Choose **Creative** for an unlimited catalog, flight, and time/weather controls. **World tour** on the title screen starts a cinematic orbit. You can enter a number or word in Settings to generate a different world.

| Control | Action |
|---|---|
| WASD / mouse | Move / look |
| Space | Jump, swim up; double-tap to toggle creative flight |
| Ctrl / Shift | Sprint / sneak; Shift descends in flight |
| Hold left mouse | Mine / attack |
| Right mouse | Place / use / eat |
| 1–9 / mouse wheel | Select hotbar slot |
| E | Inventory and recipe book |
| Q | Drop one item |
| Esc | Pause / close panel |
| H | Help |
| F2 / F3 / F6 | Screenshot / debug information / world tour |

Touch devices have movement, look, jump, mine, place and inventory controls. Landscape orientation provides more room. A mouse and keyboard give the best experience.

## Systems

- Seeded chunk terrain with six biome types, forests, rivers, caves, ores and underground lava.
- A starting settlement with cottages, a well, farm, storage and a supported mine entrance.
- Survival and Creative modes, progressive mining, harvest tiers, four tool materials and durability.
- 36 inventory slots, stack splitting, manual 2×2 and 3×3 crafting, a searchable recipe book and creative catalog.
- Storage chests, timed furnace smelting, food, farming, water buckets and flowing water.
- Two-block doors and beds, slabs, fences, transparent glass, torches, and TNT.
- Animated pigs, cows, sheep and chickens; hostile night creatures, combat, health, hunger, drowning, falling, death and respawning.
- Day/night lighting, stars, sun and moon, clouds, rain, nearby torch lights, ambient occlusion and block particles.
- Local autosave, Continue, JSON export and import. Export important worlds from the pause menu; browser storage is specific to the site and browser profile.
- Material footsteps and impacts, field-recorded animal calls, birds/wind ambience and optional ambient music.

This is an original, compact sandbox inspired by Minecraft. It is not the commercial game and does not implement multiplayer, redstone, other dimensions, villagers, or the full Minecraft item and progression systems. Chunk geometry is generated around the player; long sessions exploring large distances retain generated world data in memory.

## Files and assets

`dist/` contains the complete source and locally vendored assets. `game.js` connects world generation, rendering, controls, UI, inventory, effects, creatures, audio and persistence; each system has its own ES module. There is no build step and no account or backend is required for local play.

Online texture and sound sources are documented in `dist/assets/licenses/`. Selected textures and sounds are CC0. Three.js is MIT-licensed, with its license in `dist/vendor/`. Additional pixel sprites, creatures, world generation and game logic were created for this project. No proprietary Minecraft assets are included.

Independent project; not affiliated with Mojang or Microsoft.
