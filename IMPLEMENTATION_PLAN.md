# Implementation Plan — Cozy Co-op Farm (Stardew-Like Multiplayer Web Game)

> **Handoff Note for the Implementing Agent:**
> All art, music, SFX, UI sprites, and fonts are **already gathered, verified, transcoded, and staged** in `client/public/assets/`.
> Dependencies (`phaser@4.3.0`, `colyseus@0.18`, `@colyseus/sdk@0.18`, `@colyseus/schema@5`, `express`, `vite`, `tsx`, `typescript`) are **already installed** in the npm workspaces monorepo at `/Users/peace/Desktop/relax`.
> **Do NOT generate or synthesize any art or audio.** Read `ASSET_MANIFEST.md` and `CREDITS.md` before writing code — every exact spritesheet dimension, 56-row animation layout, icon grid index, and audio file path is already documented there.

---

## 1. User-Approved Design Decisions
- **Art Style:** Cute Fantasy RPG (Premium, 16×16 pixel art) — modular layered player customization, seasonal tiles, buildings, interiors, crops, animals, NPCs, weather.
- **Audio:** Mixed human-made soundtrack (Pizza Doggy *Cozy Tunes*, 1144ghost *cute/cozy pack 2* & *winter*, Purrple Cat *Bloom*) + Leohpaz *RPG Essentials SFX* + Pizza Doggy *Cozy SFX* + OpenGameArt CC0 rain loops.
- **Scope (v1):** Full core Stardew-style loop + 2–8 player online co-op:
  - Farming (till, plant, water, seasonal crops, regrowable crops, sprinklers)
  - Gathering (choppable trees with falling canopy & stumps, breakable rocks/ores, wild forageables)
  - Economy (overnight shipping bin + day-end tally screen, General Store for seeds & items, Tool Upgrades)
  - Inventory (36 slots + 10-slot hotbar), Shared Chests, Crafting (fences, paths, chests, sprinklers, scarecrows, lanterns, campfires)
  - Time, 4 Seasons (14 days/season for fun co-op pacing), Energy, Weather (sunny, rain, windy, snow), Day/Night lighting
  - Farm Animals (Chickens → Eggs, Cows → Milk, Sheep → Wool; petting, feeding/grazing)
  - Fishing Mini-Game (8 fish species by location/season/weather, timing/tension bar)
  - 4 Connected Maps (`farm`, `farmhouse`, `town`, `beach`)
  - Multiplayer Co-op (Host Farm with shareable room code, Join Farm, persistent server saves, sleep consensus `"2/3 in bed"`, character customizer, chat, emotes, name tags)
- **Hosting:** Deploy-ready for a free always-online cloud host (**Render** or **Fly.io**) serving both the static client and Colyseus WebSockets from a single Node process on `process.env.PORT`.

---

## 2. Anti-Slop Quality Rules (Strict)
1. **Pixel-perfect rendering:** Always configure Phaser with `pixelArt: true`, `roundPixels: true`, `antialias: false`, integer zoom (`zoom: 3` on desktop, responsive `Scale.RESIZE`), and CSS `image-rendering: pixelated`. Never render blurry/stretched sprites.
2. **Cohesive UI:** Render the game world, particles, lighting, name tags, emote bubbles, and floating `+1`/heart popups inside Phaser. Render interactive HUD/menus (Lobby, Customizer, Hotbar, Inventory/Crafting/Shop/Chest, Chat, Day Summary, Settings, Credits) as crisp DOM overlays using `assets/fonts/pixel_font.ttf`, 9-slice `border-image` from `assets/ui/nine_path_panel.png`, and real pixel item icons cropped from `assets/sprites/icons/outline/` and `assets/sprites/crops/Crops.png`.
3. **Game Feel ("Juice"):** Every action must have tactile feedback:
   - Tool swing plays player + tool layered animation, spawns directional particles (wood chips / stone shards / dirt clods / water droplets), subtle hitstop (35 ms) + micro camera shake (`1.5px, 70ms`), and pitch-varied SFX (`rate: 0.92–1.08`).
   - Trees wobble on hit, then play a falling-canopy rotation tween (`Big_Oak_Tree` frame 2) leaving the stump (`frame 0`) and bursting wood logs onto the ground.
   - Harvested crops/drops bounce onto the ground and magnetically arc into the player's inventory with a floating `+1 [icon]` popup.
   - Doors fade smoothly (`280ms` black fade + footstep/door SFX); sleeping plays a circular iris-close wipe → Stardew-style Day Summary tally with animated rolling coin counter → sunrise fade-in.
4. **Zero broken visuals or console errors:** Never leave missing texture green boxes (`__MISSING`), NaN positions, unhandled promise rejections, or WebAudio autoplay errors (unlock AudioContext cleanly on first user click/keypress).

---

## 3. Verified Package Versions & Critical API Notes
Already installed in `/Users/peace/Desktop/relax`:
- **`phaser@4.3.0`** (Phaser 4 — NOT Phaser 3!):
  - `setTintFill(color)` is removed → use `sprite.setTint(color).setTintMode(Phaser.TintModes.FILL)`.
  - `postFX` is replaced by `filters` (`camera.filters.internal.addColorMatrix()`). For day/night tinting and night glows, prefer a dedicated screen-space multiply overlay (`Rectangle` / `RenderTexture`) + additive warm light discs (`BlendModes.ADD`) around lamps/windows/campfires so it is 100% consistent across WebGL/Canvas and mobile GPUs.
  - Use `Phaser.Scale.RESIZE` and update camera viewport & zoom cleanly on resize.
- **`colyseus@0.18.12` + `@colyseus/schema@5.0.53` + `@colyseus/sdk@0.18.10`**:
  - Client import is `import { Client, Callbacks, Room } from "@colyseus/sdk"` (NOT `colyseus.js`).
  - **CRITICAL:** In Schema v5 / Colyseus 0.18, **do NOT call `room.state.players.onAdd(...)` directly**! Always use:
    ```ts
    const callbacks = Callbacks.get(room);
    callbacks.onAdd("players", (player, sessionId) => {
      callbacks.listen(player, "x", (x) => { /* ... */ });
      callbacks.onChange(player, () => { /* ... */ });
    });
    callbacks.onRemove("players", (player, sessionId) => { /* ... */ });
    callbacks.listen("minutesOfDay", (m) => { /* ... */ });
    ```
  - Server startup (single HTTP + WS port for Render/Fly.io):
    ```ts
    import http from "node:http";
    import express from "express";
    import { Server, WebSocketTransport } from "colyseus";
    const app = express();
    const httpServer = http.createServer(app);
    const gameServer = new Server({
      transport: new WebSocketTransport({ server: httpServer }),
    });
    gameServer.define("farm", FarmRoom).filterBy(["roomCode"]);
    // Serve client/dist in production + GET /healthz
    httpServer.listen(Number(process.env.PORT) || 2567);
    ```
  - Note: Check `tsconfig.base.json` (`experimentalDecorators: true`, `useDefineForClassFields: false` are already set so `@type(...)` decorators work out of the box with `tsx`!).

---

## 4. Target Directory Structure

```text
/Users/peace/Desktop/relax/
├── package.json                  # npm workspaces: shared, server, client
├── tsconfig.base.json
├── ASSET_MANIFEST.md             # Ground-truth sprite/audio reference
├── CREDITS.md                    # All licenses & attributions
├── IMPLEMENTATION_PLAN.md        # This file
├── Dockerfile                    # Single-container build for Render/Fly.io
├── render.yaml                   # Render blueprint (web service + persistent disk)
├── fly.toml                      # Fly.io config (volume mount for saves)
├── assets_raw/                   # Gitignored archive of unmodified packs
│
├── shared/src/
│   ├── index.ts                  # Barrel exports
│   ├── types.ts                  # Shared enums, message payloads, Appearance, ZoneId
│   ├── constants.ts              # Tile size (16), day length, energy costs, prices
│   ├── catalog/
│   │   ├── crops.ts              # 16 crops mapped to exact Crops.png rows (0..21)
│   │   ├── items.ts              # Tools, seeds, crops, fish (8), resources, craftables
│   │   ├── recipes.ts            # Crafting recipes, General Store, Tool Upgrades, Animals
│   │   └── fish.ts               # 8 fish species: zone, season, weather, difficulty, value
│   └── maps/
│       ├── types.ts              # MapDef, WarpPoint, InteractableZone, SpawnZone
│       ├── farmMap.ts            # 44x34 Farm (house, coop, barn, silo, shipping bin, pond, plots)
│       ├── farmhouseMap.ts       # 16x14 Farmhouse Interior (4 beds, fireplace, table, exit)
│       ├── townMap.ts            # 42x32 Town (General Store, Blacksmith, Inn, stalls, river, bridge)
│       ├── beachMap.ts           # 36x24 Beach & Pier (Fisherman Fin, sand, tide, pier, shells)
│       └── mapRegistry.ts        # Shared collision & tile-type lookup (used by BOTH server & client)
│
├── server/src/
│   ├── index.ts                  # Express + Colyseus WebSocketTransport + /healthz + static client/dist
│   ├── schema/
│   │   └── FarmRoomState.ts      # Colyseus Schema classes (Player, Tile, Object, Animal, Drop, Chest)
│   ├── persistence/
│   │   └── SaveManager.ts        # Atomic JSON save/load in server/saves/<roomCode>.json
│   ├── systems/
│   │   ├── TimeWeatherSystem.ts  # Day clock (6:00–02:00), 14-day seasons, weather rolls, overnight advance
│   │   ├── FarmingSystem.ts      # Till, plant, water, rain/sprinkler watering, daily growth, harvest
│   │   ├── GatheringSystem.ts    # Tree HP/chop/stump, rock/ore break, daily regrowth & forage spawns
│   │   ├── EconomySystem.ts      # Shipping bin, overnight tally, shop buy/sell, tool upgrades
│   │   ├── InventorySystem.ts    # Stackable 36-slot add/remove/move/split, chest transfer, crafting
│   │   ├── AnimalSystem.ts       # Coop/barn animals, wander AI, petting, feeding, egg/milk/wool drops
│   │   └── FishingSystem.ts      # Server-validated fish roll by zone/season/weather + catch grant
│   └── rooms/
│       └── FarmRoom.ts           # Authoritative Colyseus Room wiring all systems + room codes + reconnect
│
└── client/
    ├── index.html                # Loads pixel_font.ttf, mounts #game-root + #hud-root
    ├── vite.config.ts            # Base config + proxy /colyseus & /api to :2567 in dev
    ├── public/assets/            # ALREADY STAGED (sprites, music, sfx, ui, fonts)
    └── src/
        ├── main.ts               # Bootstraps font load -> Lobby -> Phaser 4 Game + HUD
        ├── net/
        │   └── NetworkManager.ts # Colyseus SDK client, Host/Join by roomCode, reconnect token
        ├── audio/
        │   └── AudioManager.ts   # Streaming HTML5 music crossfader (2s), rain ducking, WebAudio SFX
        ├── game/
        │   ├── config.ts         # Phaser 4 config (pixelArt, roundPixels, RESIZE)
        │   ├── scenes/
        │   │   ├── BootScene.ts  # Loads spritesheets, tilesets, icons, SFX (progress bar)
        │   │   ├── TitleScene.ts # Cozy animated farm panorama + drifting clouds behind Lobby UI
        │   │   └── WorldScene.ts # Main gameplay scene (all 4 zones, cameras, input, effects)
        │   ├── rendering/
        │   │   ├── MapRenderer.ts       # Seasonal tilemap layers, 47-tile blob farmland, 16-mask fences, buildings, animated water/decor
        │   │   ├── LayeredPlayer.ts     # 10-layer Cute Fantasy player sprite + animations + nametag + emote
        │   │   ├── EntityManager.ts     # Remote player interpolation, NPCs, Animals, Trees, Crops, Drops, Placed items
        │   │   ├── LightingWeather.ts   # Day/night tint, warm glowing lamps/windows, rain/splashes/snow/leaves/clouds/butterflies
        │   │   └── JuiceEffects.ts      # Particles, floating +1/heart/coin text, harvest arc, falling tree tween, fade/iris transitions
        │   └── minigames/
        │       └── FishingController.ts # Cast -> wait -> '!' bite -> Stardew vertical tension-bar mini-game
        └── ui/
            ├── styles.css               # Pixel-art 9-slice styling, responsive layout, crisp icons
            ├── HudManager.ts            # Coordinates all DOM panels & keyboard shortcuts
            ├── LobbyModal.ts            # Host Farm / Join Code / Character Customizer (live canvas preview!) + Credits
            ├── TopBarHud.ts             # Season/Day/Clock, Weather icon, Gold, Room Code copy pill, Players online, Audio toggle
            ├── HotbarHud.ts             # 10-slot hotbar (1–0 + wheel), Energy bar, Sleep status banner
            ├── InventoryCraftingModal.ts # 36-slot drag/drop/split inventory + Crafting tab
            ├── ShopModal.ts             # General Store (buy seeds/items, sell items) + Tool Upgrade / Animal Shop
            ├── ChestModal.ts            # Player inventory <-> Shared Chest live synced grid
            ├── ChatEmoteOverlay.ts      # Multiplayer chat (Enter), quick emote wheel (Q / buttons)
            └── DaySummaryModal.ts       # Stardew-style overnight shipping breakdown + rolling gold tally
```

---

## 5. Detailed System Specifications

### 5.1 Authoritative Multiplayer & Persistence (`FarmRoom` + `SaveManager`)
- **Room Codes:** Hosting generates a readable 6-char uppercase code (e.g. `SUN42K`, omitting `O/0/I/1`). `FarmRoom` uses `.filterBy(["roomCode"])`, `maxClients = 8`, `autoDispose = true` (after saving!). Also expose `GET /api/rooms/:code` so Join UI gives an immediate friendly error if a farm code doesn't exist — OR if a saved file `server/saves/<code>.json` exists on disk, joining that code **re-creates the room from the saved file automatically**! That means friends can bookmark their farm URL (`https://your-app.onrender.com/?farm=SUN42K`) and pick up right where they left off even after the server restarts!
- **Player Identity:** Each browser stores a persistent `playerId` UUID in `localStorage`. On `onJoin(client, options)`, if `playerId` already exists in the room's saved player map, restore their exact inventory, appearance, and energy (preserving their progress across reloads/reconnects!). Support `allowReconnection(client, 30)` on transient drops.
- **Movement & Sync:** Client predicts local player movement (speed `76 px/s`, `108 px/s` while holding `Shift`, collision against `mapRegistry` + placed solid objects) and sends throttled `move` updates (`20 Hz`: `{ x, y, facing, moving, sprinting }`). Server validates bounds/zone and updates `PlayerState`; remote clients smoothly lerp positions (`1 - Math.exp(-15 * dt)`) and animate accordingly.
- **Zone Isolation:** Players can be in different zones simultaneously (e.g., Alice in Town buying seeds, Bob watering on the Farm, Charlie fishing at the Beach). Client only renders entities/players matching `localPlayer.zone`, while HUD shows everyone's zone icon & sleep status!

### 5.2 The 4 Connected Worlds (Single Source of Truth in `shared/src/maps/`)
All maps use `16×16` tiles, Y-sorted entity depth (`depth = sprite.y`), and seamless edge/door warps:
1. **`farm` (`44×34` tiles = `704×544 px`):**
   - **North-West:** Cozy Farmhouse (`House_2_Wood_Base_Red`, chimney smoke anim, glowing windows at night) + **Shipping Bin** right next to the porch + front dirt path + Welcome Sign.
   - **Center / South-West:** Large clearable farmable meadow (`20×14` prime soil area) with initial scattered weeds, rocks, twigs, and oak/birch trees for day-1 gathering.
   - **North-East:** Fenced animal pasture with **Chicken Coop** (`Coop_Base_Red`), **Barn** (`Barn_Red_Red`), **Silo**, hay bales, water trough.
   - **South-East:** Farm Pond (`Water_Tile_*_Anim`, animated lilypads, cattails, wooden dock — fishable & water-can refillable!) + Windmill (`Windmill_Sail_Anim`).
   - **Exits:** Farmhouse front door → `farmhouse` · East road → `town` · South wooden bridge path → `beach`.
2. **`farmhouse` (`16×14` tiles):**
   - Warm `Wood_Floor_Tiles` + `Interior_Walls` + rug, fireplace (`Fireplace_Anim`), kitchen counter, table/chairs, starter Shared Chest, and **4 Beds** (`Beds.png`) so multiple players can visually hop into beds together to trigger sleep!
   - **Exit:** South doormat → `farm` (outside front door).
3. **`town` (`42×32` tiles):**
   - Cobblestone plaza (`Cobble_Road_1`, `Pavement_Tiles`), fountain (`Fountain_Anim`), street lanterns (glow at night!), market stalls (`Market_Stalls`), Inn (`Inn_Red`), Church (`Church_Blue`).
   - **General Store stall/building** staffed by **Farmer Bob** (`Farmer_Bob.png`) — interact (`F` or right-click) to open Seed & Supply Shop (seasonal seeds, fertilizer/hay, sell crops directly).
   - **Blacksmith / Carpenter** (`Blacksmith_House_Red`) staffed by **Lumberjack Jack** (`Lumberjack_Jack.png`) — interact to buy Tool Upgrades (Copper → Iron → Gold) and buy Farm Animals (Chicken `400g`, Cow `1000g`, Sheep `800g`).
   - **Town River** with stone bridge (`Bridge_Stone_Horizontal`) and animated waterfall (`Waterfall_1`) + ducks/swans — fishable!
   - **Exit:** West road → `farm`.
4. **`beach` (`36×24` tiles):**
   - Golden sand (`Beach_Tiles`), palm/coastal decor, ocean waves (`Water_Foam_Animation`), **Wooden Pier** (`Wooden_Deck_Tiles` + `Boat_Anim`), **Fisherman's Cabin** (`Fisherman_House_Base_Blue`) with **Fisherman Fin** (`Fisherman_Fin.png` — tips + buys fish at 10% bonus!).
   - Daily washed-up seashells / forageables on the sand.
   - **Exit:** North path → `farm`.

### 5.3 Crops, Farming & Seasonal Calendar
- **14 days per season** (`Spring → Summer → Autumn → Winter`, Year 1+).
- **Starter Kit** for every new player: Rusty/Iron **Hoe**, **Watering Can** (24 charges, refill at any pond/river/well/ocean), **Axe**, **Pickaxe**, **Fishing Rod**, **6× Parsnip Seeds** (Spring) + **150g** shared farm starting treasury.
- **16 Curated Crops** (all mapped to verified rows in `Crops.png`):
  - **Spring:** Parsnip (row 6, 3d), Carrot (row 2, 4d), Potato (row 16, 5d, chance of bonus drop), Cabbage (row 7, 5d), Strawberry (row 17, 6d, regrows every 3d).
  - **Summer:** Wheat (row 0, 3d — Spring/Summer/Autumn), Tomato (row 1, 5d, regrows every 3d), Corn (row 4, 6d, regrows every 3d — Summer/Autumn), Chili Pepper (row 9, 4d, regrows every 2d), Melon (row 13, 8d, high value), Sunflower (row 14, 5d).
  - **Autumn:** Pumpkin (row 5, 7d, high value), Beetroot (row 18, 4d), Garlic (row 15, 3d), Onion (row 19, 4d), Grape (row 21, 6d, regrows every 2d).
  - **Winter:** Outdoor crops wither on Winter Day 1 (except Winter foraging, fishing, animals, mining/chopping, and crafting — keeping winter cozy and active!).
- **Farmland 47-tile Blob Autotiling:** Compute 8-neighbor bitmask (with corner gating) whenever a tile is tilled or untiled so farmland borders look hand-drawn, never boxy squares! Render `FarmLand_Wet_Tile.png` directly over watered tiles.
- **Tool Upgrades** (affect tile area & energy efficiency):
  - Starter (Tier 0): 1 tile, 1× chop/mine speed.
  - Copper (Tier 1, `500g` + 5 Copper Ore): Hoe/Can affects 1×2 ahead; Axe/Pickaxe 1.5× damage.
  - Iron (Tier 2, `1200g` + 8 Iron Ore): Hoe/Can affects 1×3 ahead; Axe/Pickaxe 2× damage.
  - Gold (Tier 3, `2500g` + 10 Gold Ore): Hoe/Can affects 3×3 area; Axe/Pickaxe 3× damage.

### 5.4 Time, Weather, Lighting & Multiplayer Sleep
- **Clock:** Starts at `06:00` (`360 min`). Every `7.0` real seconds advances `10` in-game minutes (`~14 real minutes` for a full `06:00–02:00` day; never pauses in multiplayer unless all players are in the day-summary screen).
- **Lighting Curve:**
  - `06:00–07:30`: soft warm dawn tint.
  - `07:30–17:00`: crisp daylight (or cool slate tint if `rain`).
  - `17:00–20:00`: golden-hour amber → twilight lavender.
  - `20:00–02:00`: deep cozy midnight blue (`#162044` multiply ~0.58 alpha), with warm additive golden glow circles around farmhouse windows, town street lanterns, player-placed lanterns/campfires, and held Lantern/Torch!
- **Sleep Consensus:** Walking into/interacting with a bed in `farmhouse` toggles `inBed = true` (player can step out to cancel). HUD displays `"💤 1/2 players ready to sleep"` to all players. When **all connected players** are `inBed` (or clock hits `02:00`), server:
  1. Processes **Shipping Bin** → adds gold to shared treasury + computes itemized `DaySummary`.
  2. Advances day/season/year & rolls next day's **Weather** (Spring/Autumn 25% rain, Summer 15% rain, Winter 45% snow, plus occasional windy leaf days).
  3. Runs overnight world tick: sprinklers water adjacent tiles, watered crops grow +1 day, unwatered tiles stay dry (or get auto-watered if tomorrow is rainy!), animals produce eggs/milk/wool if fed/happy, wild forageables/rocks/saplings lightly respawn, restores player energy to 100% (or 60% if passed out at 02:00).
  4. Saves full room state atomically to `server/saves/<roomCode>.json`.
  5. Broadcasts `daySummary` → clients play iris-close wipe → show Stardew Day Summary modal with rolling coin counter → `"Continue"` button (auto-advances when all ready or after 15s) → sunrise fade-in at `06:00` in farmhouse!

### 5.5 Animals & Fishing Mini-Game
- **Animals:** Farm starts with **2 Chickens** (in Coop yard) and **1 Cow** (in Barn yard) so co-op players experience animals right away; buy more from Lumberjack Jack (up to 6 Coop + 6 Barn).
  - Server runs lightweight 1 Hz wander AI within pasture bounds (`idle` / `walk` / `eat` / `sleep` at night).
  - Interact (`F` / right-click) to **pet** once/day (floating heart + happy hop + cozy chime + friendship increase).
  - Animals fed via outdoor grass (non-winter sunny days) or hay in trough produce `Egg` / `Milk` / `Wool` each morning (collect by interacting with animal or coop nest).
- **Fishing Mini-Game:**
  - Equip Fishing Rod near any water tile (Farm Pond, Town River, or Beach Pier) and click to cast.
  - Plays `Wooden_Fishing_Rod` cast animation (rows 0–2) + splash SFX; bobber floats on water.
  - After `1.8–5.0s`, `!` exclamation popup + splash SFX + vibration (`1.2s` window to click/press Space).
  - Opens sleek vertical Stardew-style **Catch Bar** overlay next to the player: hold Mouse/Space to raise the green bar, release to let it fall with soft gravity/bounce, keep the moving fish icon inside the bar until the progress meter fills (`100%`)!
  - On success: plays reel animation (rows 3–5) + `levelup.mp3` chime + fish arcs into player's hands with species/size popup (`"Caught Golden Koi! (18 in)"`).

### 5.6 Audio Engine (`AudioManager.ts`)
- **Music:** Uses 2 pooled `HTMLAudioElement`s (streams `.m4a` lazily on demand — zero upfront 48 MB download!). Crossfades smoothly over `2000ms` whenever the target track changes (by `zone + season + timeBand + weather` using the exact table in `ASSET_MANIFEST.md`).
- **Rain Ambience:** Loops `rain_outdoor_loop.mp3` outside and swaps smoothly to `rain_indoor_loop.mp3` inside `farmhouse`, ducking music volume by `-30%` during rain!
- **SFX:** WebAudio / Phaser SoundManager playing preloaded `.mp3` clips from `assets/sfx/` with `±6%` pitch jitter on repetitive sounds (footsteps, chopping, digging, pickups) so it feels organic and alive.

---

## 6. Phased Implementation Order & Acceptance Criteria

Execute strictly in order; verify TypeScript (`npm run build -w server && npm run build -w client`) and runtime behavior after every phase!

### Phase 1 — Foundation, Lobby & Multiplayer Sync
- Create `shared/` types, constants, catalogs, and map registry.
- Implement `server/src/index.ts`, `FarmRoomState.ts`, `FarmRoom.ts`, and `SaveManager.ts` (room codes, host/join, auto-load from disk, reconnect token, movement sync, chat, emotes).
- Implement `client/vite.config.ts`, `index.html`, `BootScene.ts`, `TitleScene.ts`, `NetworkManager.ts`, `LobbyModal.ts` (Host / Join / Character Customizer with live 64×64 animated preview), `LayeredPlayer.ts` (all 10 layers + 56-row animation map).
- **Check:** Open 2 browser tabs, host a farm in Tab A, join with room code in Tab B, see both customized layered players walk around smoothly with name tags, chat, and emotes.

### Phase 2 — The 4 Connected Worlds & Visual Polish
- Build `farmMap.ts`, `farmhouseMap.ts`, `townMap.ts`, `beachMap.ts` and `MapRenderer.ts` (seasonal grass/water/cliff swaps, buildings, animated water/waterfalls/windmill/chimney smoke/flowers/lilypads, Y-sorting).
- Add zone door/edge warps with smooth black fade transitions and tile highlight cursor.
- **Check:** Walk smoothly between Farm ↔ Farmhouse ↔ Town ↔ Beach; verify zero collision glitches, clean Y-sorting behind trees/buildings, crisp pixel art at 60 FPS.

### Phase 3 — Farming, Gathering & Tactile Feel
- Implement `FarmingSystem.ts` (47-tile blob autotile farmland, wet overlay, 16 crops, regrowable crops, stamina cost) and `GatheringSystem.ts` (trees with HP + falling canopy tween + stumps, rocks/ores, wild forageables, dropped item magnetic pickup).
- Build `JuiceEffects.ts` (particles, floating popups, harvest arc, hitstop, screenshake).
- **Check:** Till soil, plant seeds, water crops, refill watering can at pond, chop down a tree (watch canopy fall, collect wood), break rocks — verify both players see all tile/object changes live!

### Phase 4 — Time, Seasons, Weather & Sleep Loop
- Implement `TimeWeatherSystem.ts` (clock, 14-day seasons, weather rolls, overnight growth/regrowth/autosave) and `LightingWeather.ts` (dawn/day/golden/night lighting, glowing lamps/windows, rain/splashes, winter snow, drifting autumn leaves, clouds, butterflies).
- Implement multiplayer sleep consensus in farmhouse beds + iris wipe + `DaySummaryModal.ts`.
- **Check:** Both players hop into beds in the farmhouse → iris wipe → Day Summary tally → next morning crops grew, rain auto-watered, farm persisted across server restart!

### Phase 5 — Economy, Inventory, Chests & Crafting
- Implement `InventorySystem.ts` & `EconomySystem.ts` + `HotbarHud.ts`, `InventoryCraftingModal.ts`, `ShopModal.ts`, `ChestModal.ts`.
- Wire Shipping Bin, Farmer Bob (General Store), Lumberjack Jack (Tool Upgrades + Animal Shop), Shared Chests (real-time multi-player open/transfer), and Crafting (Wood Fence with 16-mask autotiling, Stone Path, Chest, Sprinklers, Scarecrow, Campfire, Lantern Post).
- **Check:** Ship crops overnight for gold, buy seasonal seeds, craft and place a sprinkler + chest + fence, share items via chest between two players, upgrade a tool and test wider area!

### Phase 6 — Animals & Fishing Mini-Game
- Implement `AnimalSystem.ts` (starter chickens + cow, wander AI, daily petting hearts, feeding/grazing, daily Egg/Milk/Wool collection, buying more animals).
- Implement `FishingSystem.ts` + `FishingController.ts` (cast/wait/bite/tension bar, 8 fish species).
- **Check:** Pet & collect eggs/milk from animals; fish at farm pond, town river, and beach pier; sell fish to Fisherman Fin or ship them.

### Phase 7 — Full Audio, Settings, Controls & Credits
- Implement `AudioManager.ts` (lazy streaming 20-track `.m4a` crossfader, rain ducking, indoor/outdoor rain ambience, surface-aware footsteps, all 44 SFX with pitch jitter, master/music/SFX volume sliders).
- Add in-game Controls Guide (`?` / `H`) and Credits Modal (populating all attributions from `CREDITS.md`).
- **Check:** Walk across grass/stone/wood/water, switch zones/seasons/rain, verify crossfades and zero audio errors on Chrome & Safari.

### Phase 8 — End-to-End Verification & Cloud Deployment
- Run full production build (`npm run build`) and test single-server mode (`npm start` serving both static client and WebSockets on `http://localhost:2567`).
- Verify 2-player co-op session end-to-end (host, join, farm, chop, fish, pet, craft, shop, sleep, save/reload, zero console errors).
- Add `Dockerfile`, `render.yaml`, and `fly.toml` (with persistent volume mounted at `/app/server/saves` and `/healthz` health check) and document exact 3-step deploy commands in `README.md`.

---

## 7. Cloud Deployment Architecture (Render / Fly.io)
- **Single-process architecture:** `npm run build` compiles `client/` into `client/dist/`. `server/src/index.ts` serves `client/dist/` via `express.static`, attaches Colyseus `WebSocketTransport` to the same `http.Server`, and listens on `process.env.PORT || 2567`.
- **Client auto-endpoint:** In production, `NetworkManager` connects to `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}` automatically (no hardcoded localhost!).
- **Persistent saves:** Store farm saves in `process.env.SAVE_DIR || path.resolve("server/saves")` so a Render Persistent Disk or Fly.io Volume keeps worlds alive across redeploys.
- **Note on Free Tier:** Render's free web service spins down after 15 min idle (takes ~30s cold start, and free tier has ephemeral disk unless upgraded or backed by a free Postgres/Turso/SQLite-litestream or Fly.io 1GB free-allowance volume). Recommend **Fly.io** (with a mounted volume for `SAVE_DIR`) or **Render** (plus an optional `Export / Import Farm Save (.json)` button in the Pause menu so players NEVER lose a world even on free ephemeral hosting!). **Adding Export/Import Farm Save JSON is a 30-line killer safety feature — definitely include it!**
