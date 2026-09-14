# Everwild — Shared Worlds

A browser voxel game with shared survival, Skywars and Spleef, plus the existing single-player continent worlds. All game assets are bundled locally.

## Play

Play at [minecraftish.com](https://minecraftish.com). The standalone Replit deployment provides account-based multiplayer; Singleplayer works without signing in.

## Run or deploy

The complete client, bundled assets, authoritative multiplayer server, database migrations, and tests are in this repository. [Deploy on Replit](REPLIT.md) with one Reserved VM and persistent PostgreSQL.

For local play, install Node.js 24+, then run:

```sh
npx --yes pnpm@10.26.1 install --frozen-lockfile
node scripts/serve-production.mjs
```

Open **http://localhost:3000**, choose Multiplayer, create an account, then choose your player name. Local worlds and accounts save under `.local/portable/`. Use `pnpm test` to run regression tests. `pnpm dev` enables automatic restarts. The optional `pnpm dev:sites` adapter on port4173 is a loopback-only fixture for the separate Sites identity integration.

## Multiplayer

Choose **Multiplayer**, sign in or create an account, and create a profile. The existing Sites-hosted version uses ChatGPT sign-in; the standalone/Replit server uses its own accounts. Names are permanent, case-insensitive and unique across the three rooms. A duplicate name shows available alternatives. Eight distinct CC0 skins by isaiah658 include Adventurer, Knight, Robot, Ranger, Aviator, Royal, Scientist and Farmer. PNG and JPG imports accept Classic/wide 64×64 or legacy 64×32 skin sheets and larger integer multiples up to 1024 pixels wide, with a 5 MB source-file limit. The browser converts each import to a validated 64×64 PNG before saving. JPG starts with the optional hat/jacket layer disabled; the preview lets you toggle it and inspect front/back before saving. Invalid files preserve the previous selection. Original artwork and provenance are in `dist/assets/skins/`. On the standalone server, the optional `ADMIN_ACCOUNT_ID` setting grants administrator controls to an account UUID. Player names never grant those privileges. The existing Sites integration retains its original owner rules.

- **Everwild SMP:** shared mainland terrain, saved inventories/builds/chests, crafting and smelting, PvP, armor, shields, bows, food, item drops and bed respawns. Overworld, Nether and End share persistent progression.
- **Skywars:** wait in the courtyard lobby. Rounds start automatically with at least two players, and everyone present enters an island arena with supplies and shared chest loot. Last living contender wins. Late arrivals spectate the current round.
- **Spleef:** an explorable waiting lobby and three snow floors. Break the floor beneath opponents; player damage and building are disabled. Last survivor wins.

Both minigames start a **2-minute countdown with 2–3 players**. At **4 or more**, the remaining countdown shortens to **at most 30 seconds** and never extends an already shorter deadline. Fewer than 2 cancels it. After a win or draw, everyone returns to the lobby after 15 seconds and another countdown begins.

Each win triggers a shared ten-second victory showcase: the winner's skin and nametag, a gold podium, animated celebration, voxel fireworks, and a volume-controlled fanfare. Winners, eliminated players, and spectators see the same result; late arrivals join the current moment. The result keeps the winning skin even if its owner disconnects. Continue or Enter dismisses it locally. Reduced Motion and Reduced Flashes are respected; draws show a separate result.

Eliminated players and late arrivals automatically spectate. Follow a live player, move the mouse to orbit, press **[ / ]** to switch players, or **V** for free camera. Free camera uses WASD, Space to rise, Shift to descend, and Ctrl for faster flight. Onscreen controls also switch cameras. If a followed player dies or leaves, the camera selects another contender. Spectators cannot damage players, mine, build, or move inventory. They enter the next round normally.

The standalone server runs a 20 Hz authoritative room clock over a persistent WebSocket connection, with input prediction, remote-player interpolation, and HTTP reconnect fallback. Nearby terrain edits are cached independently so distant players do not load the area between them. Tab shows the player list and Escape opens the server menu. The world continues while menus are open. Layouts scale with the roster; the configured room cap is 64, but 64-player performance has not been verified.

Hold right-click to draw a bow and release to shoot. Face an attack while holding a shield in either hand to block it; axes temporarily disable shields. Ender pearls teleport to a clear supported landing and cost health. Shift-click transfers inventory stacks into an open chest or furnace, or equips armor when no container is open. Right-click beds sets an Overworld respawn point. Space rises in water and climbs supported banks; Shift dives.

Combat shows floating damage numbers for health actually lost, a brief hit marker for confirmed hits, and a directional indicator when you take damage. Shield blocks have their own feedback. Swings animate when attacking air, animals or players, including third-person and remote players. Zombies, skeletons, Endermen and blazes visibly wind up before striking; escaping their reach or moving behind cover can avoid the hit. Hurt animals flee. Reduced Motion and Reduced Flashes adjust the feedback, and repeated multiplayer packets cannot replay it.

## Exploration update

Textures now use gentler contrast and filtering, with crisp block outlines and unchanged inventory icons. New worlds add Flower Meadows, Autumn Woodland and Sandstone Barrens without changing the mainland's underlying height map.

The Nether has Ember Wastes, Crimson Groves, Warped Hollows, Basalt Deltas and Soul Dunes, with different ground, giant fungi, columns, ribs and atmospheric colors. The Ashen Citadel includes a causeway, accessible towers, battlements and a stair into its treasury. Broken Gold Bastions, Crimson Forager Camps, Warped Waystones and Ancient Ribcages offer distinct supply caches. Crimson and warped stems can be crafted into planks.

In SMP, press **J** for the Exploration Journal. Nearby leads include distance and direction, a description, and a Track button. Discovered places and visited biomes are saved with your profile. Hold a compass or enable Exploration HUD to see your tracked destination. The world continues while the journal is open.

Existing solo saves keep their original terrain; create a new solo world to see the added Overworld biomes. Existing SMP worlds preserve regions around saved builds, mined blocks, containers, and player/return positions. Travel beyond those regions for the new generation. Fresh SMP worlds use all new features. Preserved regions retain their previous fortress geometry and stored chest contents.

## Reaching the End

This route works in **Singleplayer and Everwild SMP**. Singleplayer saves each dimension, its inventory and builds, and the dragon’s progress locally; SMP shares and persists its own progression on the server. Older solo worlds retain their terrain and edits and gain the stronghold.

1. Mine obsidian with a diamond pickaxe, or cast it with lava and water. Build a vertical obsidian frame with a clear opening at least **2 blocks wide × 3 high** (4×5 outside; corners optional). Openings up to 21×21 work. Right-click an inside obsidian face with flint and steel, then stand inside for about one second. Gravel has a 10% chance to drop flint; combine it with an iron ingot for flint and steel. A shield in the offhand does not intercept ignition.
2. Explore the Nether fortress east of the arrival portal, around X48, Z0. Blazes defend its bridges with visible fireballs; fortress chests and defeated blazes provide blaze rods.
3. Craft rods into blaze powder, then combine powder with Ender pearls for Eyes of Ender. Endermen and the stronghold chest supply pearls. Use an Eye in the Overworld to locate the stronghold at X192, Z−192; its stair entrance is west at X112, Z−192.
4. Fill all twelve portal frames. Enter the activated portal to reach the End. Destroy the eight crystals to stop healing, then attack the dragon with arrows or during its landing phase. Craft one wool into four string to make a bow; stronghold chests also supply arrows. Avoid its contact attacks and breath.
5. Defeating the dragon opens the return portal and leaves a dragon egg. Progress persists across sessions; in SMP it is shared, and the boss is not automatically reset. In solo, dying in the Nether or End returns you to your Overworld respawn point.

This is a browser recreation with its own server protocol and artwork, not a Minecraft-compatible server. The single-player expedition, boats, automated redstone, farming simulation and wildlife systems below remain single-player features; the shared rooms focus on survival building, combat and dimension progression. Existing solo saves remain separate from multiplayer.

## Single-player controls

| Control | Action |
|---|---|
| WASD / mouse | Move / look (click the game to capture the mouse; Esc releases it) |
| Space | Jump, swim up, tread water, or climb out onto a low bank; double-tap for Creative flight |
| Ctrl / Shift | Sprint or swim faster / sneak or dive; Shift descends while flying |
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

Survival starts empty. Gather logs, craft planks and sticks, and make a crafting table. Place it and use it to craft tools and equipment. Mine coal and stone, smelt ores, harvest wheat, cook food, and build shelter before dark. Craft a bed to set your respawn point and sleep through a quiet night.

Creative provides unlimited items, flight, and time/weather controls. Choose Singleplayer → Create New World. More World Options accepts a number or word as the world seed; a blank seed creates a random world. Touch controls are available; a keyboard and mouse give the fullest control set.

## Worlds and exploration

Choose **Singleplayer → Create New World** to use the new mainland terrain. The default world type creates connected land with broad biome transitions, carved rivers, cave networks, ore deposits and occasional ruins. Spawn terrain follows the local elevation, including mountain seeds. The world list preserves your current autosave and automatically archived worlds. Existing saves retain their original generator and builds; Islands remains available under More World Options as a legacy world type.

- **J** opens the world map, discoveries, wildlife notes and field equipment. Track a landmark, then hold a compass to show its direction and distance. Exploration HUD can also be enabled in Options.
- Hold **R** while looking at a creature for 1.2 seconds to record it. Observation respects walls and distance.
- Craft a **boat** from five planks at a crafting table. Use it on open water, then right-click to board. W/S paddles, A/D steers, Shift dismounts. Sneak and right-click an empty boat to collect it.
- Touch controls include a movement stick and Observe button; Jump becomes Leave while boating. Keyboard inventory: Tab selects a slot, Enter moves items, Alt+Enter splits, and Shift+Enter quick-moves.
- Discover a wreck and return near your original spawn point with three leather, two iron ingots and four kelp to assemble the **diving kit**: thirty seconds of air and faster swimming.
- Explore a cave to unlock the **storm lantern**. Record three species to unlock the **survey lens**, which doubles observation range. Assemble both near your original spawn point using the materials shown in the journal.

Fish school in reefs, gulls circle feeding grounds, and sharks patrol deeper water. Sharks are passive unless struck. A rare peaceful **Mossback** lives near ancient fossils. Its state persists when you travel away.

Weather changes gradually. Squalls reduce visibility, push boats, and bring thunder; roofs block rain, highlands receive snow, and rain waters exposed crops. Reflective water, depth tint, wind-driven foliage, sky lighting and local lights respond to the scene. Settings controls reflections, shadows, view distance, resolution and view bobbing.

## Classic menus and HUD

The title, world list, creation screen, options and pause menu use gray pixel panels and beveled buttons. The main HUD keeps the crosshair, health, hunger, experience and nine-slot hotbar in view. Inventory supports the crafting grid, armor, offhand and recipe book. The field journal is available with J or the touch Journal button. Keyboard focus stays in dialogs, including collapsed world options, and failed world loads show a visible error while retaining the previous save.

## Clearer horizons

Desktop play now starts with **128 blocks (8 chunks) of full detail**, with a 160-block option in Settings. Surface-only terrain silhouettes extend the default view to about **480 blocks**; their terrain and vegetation are approximate until nearby chunks load. Touch devices start at 80 blocks of full detail. Older custom distance settings remain available.

The atmosphere uses distance and altitude rather than a short, uniform fog wall. Clear weather retains nearby contrast; squalls and underwater views have their own visibility. Water uses camera-aligned refraction, softer distant ripples, reflection-edge blending, and a continuous distant ocean. Pixel textures remain crisp nearby while anisotropic filtering steadies oblique ground at a distance. Exterior cliff shading, shadow coverage, and celestial depth have also been corrected.

Detailed chunks and distant tiles build incrementally. Terrain edits survive loading and distance changes, and horizon generation creates no distant creatures, loot, or active simulation.

## Swimming and movement

Hold Space while moving toward a bank to climb out onto a clear, supported ledge up to one block above the water. The exit checks the full body path and headroom; tall walls, fences and obstructed landings stay solid. Hold Space in open water to tread steadily, Shift to dive, and Ctrl while moving forward to swim faster. Touch devices have a Dive button beside Jump while in water.

Jump presses just before landing are briefly buffered, and stepping off an edge has a short grace period. Ordinary walking, sprinting and jump height remain the same. Stair and shore camera movement eases upward; swimming adds subtle hand movement that respects Reduced motion.

Camera immersion follows the visible source/flowing water surface. Looking up from underwater reveals the sky through the interface; nearby underwater detail stays clearer, with gentle directional tint, softer shoreline contact and steadier highlights. Surface treading no longer repeatedly triggers splash sounds. These changes work in existing saved worlds.

## Feel and presentation

Ladders stop when you hold Shift, including while pressing forward; releasing the controls lets you slide down at a bounded speed. Mining progress restarts when you change tools, hotbar slots, block types or block shape state. Target outlines and cracks follow complete stairs, fences and other partial shapes, with contrast adjusted for sheltered areas.

Dropped items collide independently along each axis, settle on slabs, and float at the actual water surface. Solid walls block collection; a full inventory leaves the item in the world. Q tosses one item in the direction you are looking, with the spawn kept clear of nearby walls. Drops retain their stack, durability, age and velocity in saves.

Direct sunlight fades before its shadows switch off at twilight. Nearby torch lights are chosen by full three-dimensional distance so a light in a cave takes priority over distant lights overhead. Dropped items receive local lighting and shadows.

Held items ease into view, respond subtly to turning and sprinting, and settle after a landing. Material footsteps and landing sounds distinguish wood, stone, grass and loose ground. Hand lighting adapts smoothly between daylight and shelter. Core movement and combat timings remain the same.

Creature sounds have stereo direction, distance falloff and wall occlusion. Outdoor birds fade at night and under cover; wind, rain, nearby water and underwater sound share a smooth ambience mix. Entering water produces a short splash. Optional music and ambient recordings follow the master volume.

Collected items appear in a compact grouped feed, counting only items that actually fit in the inventory. Hits, placement and autosaves have quiet visual feedback. Mining cracks and progress clear when aiming away, opening a panel or finishing a block.

Starting, loading and respawning use an arrival screen while the surrounding terrain meshes are prepared. Save data remains compatible. Settings includes Reduced motion and Reduced flashes; the initial values follow the device's reduced-motion preference. The motion setting removes optional camera/hand movement and decorative UI/drop animation, while the flash setting suppresses lightning and TNT flicker.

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

The legacy Tidelands generator includes island habitats, reefs, forests, highlands, connected caves, ores, shipwrecks, beacons, ruins and fossil clearings. Existing worlds preserve their original terrain and settlements. Animals, hostile creatures, flowing water, TNT, farms, chests, torches, weather, day/night, material sounds and optional ambient music remain part of the game.

This is a compact original sandbox inspired by Minecraft, with multiplayer and multi-dimension progression. It does not reproduce Minecraft's full feature set, villagers, pistons, repeaters, or complete redstone rules. Distant Tidelands chunks are evicted and regenerated while edits persist. Classic worlds retain their original generation. Export important worlds from the pause menu; browser saves belong to that browser profile and site origin.

## Source and asset credits

`dist/` contains the authored browser source and assets. `pnpm build` creates the generated client and Worker bundles; the standalone server serves the authored client directly. Game systems are separated into ES modules; Three.js is locally bundled under its MIT license.

Pixel Perfection textures and adaptations by Hugh “XSSheep” Rutland and contributors use CC BY-SA 4.0. Monocraft by Idrees Hassan uses SIL OFL 1.1. Existing Kenney sound effects and ambient/animal recordings retain their CC0 credits. Full source links, adaptations and licenses are in `dist/assets/licenses/`; the font license is also in `dist/assets/fonts/`. The original game logic and functional UI graphics are separate from those third-party assets.

Independent project; not affiliated with Mojang or Microsoft.

Tidelands art provenance: [entity skins](dist/assets/entities/CREDITS.md), [coastal textures](dist/assets/blocks/COASTAL-CREDITS.md), and [expedition items](dist/assets/items/EXPEDITION-CREDITS.md). Original wildlife models, shaders, boat and exploration systems are separate from the credited third-party artwork.
