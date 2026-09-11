# Everwild — survival update

A playable single-player voxel sandbox with Survival and Creative modes, a classic pixel interface, and locally bundled assets.

## Play

Online: https://everwild-voxel-jluke.jenwin2.chatgpt.site — sign in with the account that owns this private game.

For local play, extract the game archive, install Node.js if needed, and double-click `Start-Everwild.cmd` on Windows. On other platforms run `node serve.mjs` in the extracted Everwild folder, then open http://127.0.0.1:4174. Keep the server running. ES modules require a local web server; opening `index.html` directly is insufficient.

## Controls

| Control | Action |
|---|---|
| WASD / mouse | Move / look |
| Space | Jump or swim up; double-tap for Creative flight |
| Ctrl / Shift | Sprint / sneak; Shift descends while flying |
| Hold left mouse | Mine or attack |
| Right mouse | Place a block or use a workstation |
| Hold right mouse | Eat, draw a bow, or raise a shield |
| Release right mouse | Shoot the drawn bow |
| 1–9 / wheel | Select a hotbar slot |
| Middle mouse | Pick the targeted block; Survival selects a stack you own |
| E | Inventory |
| F | Swap main hand and offhand |
| F5 | First-person, rear, and front camera views |
| Q | Drop one item |
| Esc / H | Pause / help |
| F2 / F3 / F6 | Screenshot / debug / world tour |

Inventory: left click moves stacks; right click splits or places one; drag distributes; double click collects matching items. Shift-click transfers or equips. Hover a slot and press 1–9 to swap with the hotbar, F to swap with offhand, or Q to drop. The recipe book fills a crafting grid; take the output to craft. Shift-click the output crafts as many batches as fit. Creative has item categories and search.

## Start a world

Survival starts empty. Gather logs, craft planks and sticks, and make a crafting table. Place it and use it to craft tools and equipment. Cottage chests contain supplies. Mine coal and stone, smelt ores, harvest wheat, cook food, and build shelter before dark. Craft a bed to set your respawn point and sleep through a quiet night.

Creative provides unlimited items, flight, and time/weather controls. Settings accepts a number or word as the next world's seed. Touch controls are available; a keyboard and mouse give the fullest control set.

## Farming and animals

Till dirt or grass with a hoe. Farmland stays moist within four blocks of water; rain also irrigates exposed soil. Plant seeds for wheat or plant carrots. Crops advance through visible stages and need daylight or nearby torches. Bone meal speeds them up. Harvest mature wheat for bread and breeding, and mature carrots for food and replanting.

Wheat attracts cows and sheep, seeds attract chickens, and carrots attract pigs. Hold the food to lead them into a pen. Use it on two nearby adults to breed. Adults wait five minutes between breeding; young animals grow over about twenty minutes of active simulation, accelerated by feeding. Shears collect sheep wool without killing them; grazing grass regrows the coat. Fence gates open by hand or with redstone. Persistent farm animals and dropped item stacks are included in saves.

Water flows seven blocks over a level surface; lava flows more slowly over three. Water touching a lava source creates obsidian, water against flowing lava creates cobblestone, and lava falling onto water creates stone. Two neighboring water sources can refill a source between them. Buckets collect source blocks. Lava buckets fuel a furnace for 100 smelts and return an empty bucket.

## Features

- Wheat and carrot growth textures, irrigated farmland, breeding and baby animals, sheep shearing and grazing, and saved animal state.
- Animated water and lava, fluid reactions, lava buckets and furnace fuel, persistent dropped items, and improved source draining.
- Combat knockback, critical-hit particles, drawn-bow textures and zoom, directional shield blocking, and sunlight protection for undead under roofs.
- Birch and spruce planks, stairs and slabs; species-specific crafting; fence gates; connected fence and pane collisions; middle-click pick-block; furnace output merging.

- A consistent 16×16 texture collection, detailed item sprites, a pixel font, brighter daylight, and stair-shaped village roofs.
- A compact nine-slot hotbar; pixel hearts, hunger, armor, breath, XP and attack charge; equipment slots, offhand, a character preview, recipe grids, and inventory shortcuts.
- Fixed-tick movement with camera interpolation, calibrated walking/sprinting/jumping, crouching and ledge protection, ladders, swimming, ice inertia, fall damage, saturation, exhaustion, and timed eating.
- Four armor sets, shields that block frontal attacks, charged bows, arrows with gravity, skeleton archers, and additional tool and equipment recipes.
- Oriented stairs, slabs, doors, trapdoors, logs, beds and ladders; combined slabs; glass panes, wool colors, storage blocks, pumpkins, melons, and more building choices.
- Falling sand and gravel; growing saplings and leaf decay; bone meal; basic redstone dust carrying power up to 15 blocks to lamps and doors; visible furnace activity and ten-second smelting.
- Equipment and block state persist in saves. Earlier Everwild saves receive the new default fields. JSON export/import, autosave, death and respawning remain available.

Terrain includes six biomes, forests, rivers, caves, ores and underground lava. Animals, hostile creatures, flowing water, TNT, farms, chests, torches, weather, day/night, material sounds and optional ambient music remain part of the game.

This is a compact original sandbox inspired by Minecraft. It does not include Minecraft's complete progression, multiplayer, other dimensions, villagers, pistons, repeaters, or full redstone rules. Generated chunks remain in memory during a session. Export important worlds from the pause menu; browser saves belong to that browser profile and site origin.

## Source and asset credits

`dist/` contains the browser source and assets. There is no build step. Game systems are separated into ES modules; Three.js is locally bundled under its MIT license.

Pixel Perfection textures and adaptations by Hugh “XSSheep” Rutland and contributors use CC BY-SA 4.0. Monocraft by Idrees Hassan uses SIL OFL 1.1. Existing Kenney sound effects and ambient/animal recordings retain their CC0 credits. Full source links, adaptations and licenses are in `dist/assets/licenses/`; the font license is also in `dist/assets/fonts/`. The original game logic and functional UI graphics are separate from those third-party assets.

Independent project; not affiliated with Mojang or Microsoft.
