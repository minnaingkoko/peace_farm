# Asset Manifest — Cozy Co-op Farm

All game-ready assets are pre-staged in `client/public/assets/` with normalized, web-safe filenames (no spaces).
All original unmodified downloads are archived in `assets_raw/` (gitignored — do **not** deploy or commit `assets_raw/`).

> **Total game-ready asset size:** `56 MB` (`6.0 MB` sprites, `1.9 MB` SFX, `48 MB` streaming music, `76 KB` UI/font).
> **Initial boot payload:** Only sprites, UI, font, and core SFX load on startup (~8 MB); music tracks stream lazily on demand via HTML5 Audio so initial load is fast.

---

## 1. Visual Assets (`client/public/assets/sprites/`)
Base pack: **Cute Fantasy RPG (Premium)** by Kenmi — 16×16 pixel-art tile grid, 717 PNG files.

### 1.1 Modular Layered Player (`sprites/player/`)
Every body/clothing/hair/accessory PNG is **`576 × 3584`** (**9 columns × 56 rows**, each frame **`64 × 64`**).
All layers share the **exact same frame index**.

**Verified Render Order (bottom → top, from `Player_Main_All.aseprite`):**
1. `player/player_mounts/horse/Player_Horse_{Black,Brown,Chocolate,Gray,White}.png` (`384×384`, 6×6 of 64×64 — rows 0–2 idle, 3–5 gallop; maps to player rows 50–55)
2. `tool_under` (render tool behind player when facing **Up**)
3. `player/player_base/Player_Base_animations.png` (`576×3584`)
4. `player/feet/Shoes_1_{Black,Blue,Brown,Green,Orange,Pink,Purple,Red,White}.png` (`576×3584`)
5. `player/legs/{farmer_pants,og_pants,royal_pants,plate_legs}/*.png` (`576×3584`)
6. `player/chest/{farmer_shirt,lumberjack_shirt,og_shirt,royal_shirt,plate_chest}/*.png` (`576×3584`)
7. `player/head/hair_{1..6}/Hair_{1..6}_{Black,Blonde,Brown,Ginger,Grey}.png` (`576×3584`)
8. `player/accessories/Farmer_Hat_1.png` (`576×3584`, optional straw hat)
9. `player/hands/Hands_1_Bare.png` (`576×3584`, render when holding tools)
10. `tool_top` (render tool above player when facing **Down / Right / Left**)

**Verified 56-Row Animation Layout (`576×3584`, 9 cols/row, `frameIndex = row * 9 + col`):**
Use `flipX = true` on **Right** rows for **Left** facing!

| Rows (Down, Right, Up) | Frames | Animation | Paired Tool / Mount Sheet |
|---|---|---|---|
| `0, 1, 2` | 6 | Idle | — |
| `3, 4, 5` | 6 | Walk / Run | — |
| `6, 7, 8` | 4 | Sword Attack 1 | `player/tools/iron/Iron_Sword.png` (256×576, 4×9) |
| `9, 10, 11` | 4 | Sword Attack 2 | `Iron_Sword.png` |
| `12, 13, 14` | 4 | Sword Attack 3 | `Iron_Sword.png` |
| `15` | 4 | Faint / Pass Out | — |
| `16` | 6 | Climb Ladder | — |
| `17, 18, 19` | 8 | Dodge Roll | — |
| `20, 21, 22` | 1 | Hurt / Pause | — |
| `23, 24, 25` | 5 | Slow Walk / Step | — |
| `26, 27, 28` | 6 | Jump / Hop | — |
| `29, 30, 31` | 6 | Bow Shoot | `player/tools/bow/Wooden_Bow.png` (384×192, 6×3) |
| `32, 33, 34` | 6 | **Axe Chop** | `player/tools/iron/Iron_Tools.png` **rows 0, 1, 2** |
| `35, 36, 37` | 6 | **Pickaxe Mine** | `player/tools/iron/Iron_Tools.png` **rows 3, 4, 5** |
| `38, 39, 40` | 6 | **Hoe Till** | `player/tools/iron/Iron_Tools.png` **rows 6, 7, 8** |
| `41, 42, 43` | 6 | **Watering Can** | `player/tools/iron/Iron_Tools.png` **rows 9, 10, 11** |
| `44, 45, 46` | 9 | **Fishing Cast** | `player/tools/fishing_rod/Wooden_Fishing_Rod.png` **rows 0, 1, 2** |
| `47, 48, 49` | 8 | **Fishing Reel** | `player/tools/fishing_rod/Wooden_Fishing_Rod.png` **rows 3, 4, 5** |
| `50, 51, 52` | 2 | Horse Ride Idle | `player/player_mounts/horse/Player_Horse_*.png` rows 0–2 |
| `53, 54, 55` | 6 | Horse Ride Gallop | `player/player_mounts/horse/Player_Horse_*.png` rows 3–5 |

- **Tool sheets:**
  - `player/tools/iron/Iron_Tools.png` — `384 × 768` (`6 cols × 12 rows` of `64×64`). Apply subtle Phaser tint for tool upgrades (Copper `#d98a5b`, Iron `#ffffff`, Gold `#ffd659`).
  - `player/tools/fishing_rod/Wooden_Fishing_Rod.png` — `576 × 384` (`9 cols × 6 rows` of `64×64`). Rows 0–2 (9f) cast + bobber ripples; rows 3–5 (8f) reel in.
  - `player/tools/other/Lantern_Idle.png`, `Lantern_Running.png`, `Torch_Idle.png`, `Torch_Running.png` (`384×192`, 6×3 of `64×64`).

---

### 1.2 Crops & Fruit Trees (`sprites/crops/`)
- **`crops/Crops.png`** — **`112 × 704`** (**7 cols × 22 rows**, each cell **`16 × 32`** — tall crops extend upward by 16px, so set sprite origin `(0.5, 1.0)` anchored to bottom of tile!).
  - Columns per row: `0 = wooden crop sign`, `1 = seed packet`, `2 = stage 0 (sprout)`, `3 = stage 1 (growing)`, `4 = stage 2 (mature)`, `5 = stage 3 (ripe/harvestable)`, `6 = harvested crop icon`.
  - **22 Crop Rows (`0..21`):**
    `0` Wheat · `1` Tomato · `2` Carrot · `3` Turnip/Radish · `4` Corn · `5` Pumpkin · `6` Parsnip · `7` Cabbage · `8` Cucumber · `9` Chili Pepper · `10` Red Bell Pepper · `11` Orange Bell Pepper · `12` Green Bell Pepper · `13` Melon · `14` Sunflower · `15` Garlic · `16` Potato · `17` Strawberry · `18` Beetroot · `19` Onion · `20` Leek · `21` Grape (trellis).
- Fruit trees: `Apple_Tree.png`, `Cherry_Tree.png`, `Peach_Tree.png`, `Pear_Tree.png` (`32×64`), `Fruit_Tree_Stages.png` (`96×64`), `Berries.png` (`64×64`), `Grapes_Bower.png` (`288×160`).

---

### 1.3 Icons (`sprites/icons/outline/`) — all `16 × 16` cells
- **`Tool_Icons_Outline.png`** (`160×16`, 10×1): `0` Bow, `1` Arrow, `2` Pickaxe, `3` Axe, `4` Sword, `5` Hoe, `6` Watering Can, `7` Fishing Rod, `8` Lantern, `9` Torch.
- **`Resources_Icons_Outline.png`** (`96×96`, 6×6):
  - Rows 0–3: Stone/Iron/Crystal/Copper/Gold/Ruby/Emerald/Amethyst (raw, ore, bar — 2 metals per row).
  - Row 4: `24` Wood Log, `25` Bone, `26` Twig, `27` Fiber, `28` Leather, `29` Slime.
  - Row 5: `30` Stone, `31` Birch Seed, `32` Pine Cone, `33` Acorn.
- **`Food_Icons_Outline.png`** (`128×192`, 8×12):
  - Row 0: meat/mushrooms, `6` Cheese, `7` Milk Bottle.
  - Row 1: `14` Egg, `15` Fried Egg, mushrooms.
  - Row 2 (`16..23`): **8 Fish species** (Blue Trout, Cyan Minnow, Deep Bass, Green Carp, River Perch, Red Snapper, Golden Koi, Midnight Catfish).
  - Rows 3–11: Every crop + matching seed packet + Honey (`62` honeycomb, `63` honey jar, `71` large milk).
- **`Other_Icons_Outline.png`** (`80×48`, 5×3): 10 colored wild flowers (forageables) + empty pot.

---

### 1.4 Tilesets (`sprites/tiles/`) — all `16 × 16` base grid
- **Seasonal Grass & Cliffs:**
  - Spring: `tiles/grass/Grass_Tiles_1.png` (`256×160`), `Grass_1_Middle.png`, `tiles/water/Water_Tile_1_Anim.png` (`384×80`), `tiles/cliff/Stone_Cliff_1_Tile.png` (`224×96`).
  - Summer: `Grass_Tiles_2.png`, `Grass_2_Middle.png`, `Water_Tile_2_Anim.png`, `Stone_Cliff_2_Tile.png`.
  - Autumn: `Grass_Tiles_3.png`, `Grass_3_Middle.png`, `Water_Tile_3_Anim.png`, `Stone_Cliff_3_Tile.png`.
  - Winter: `Grass_Tiles_4.png`, `Grass_4_Middle.png`, `Water_Tile_4_Anim.png`, `Stone_Cliff_4_Tile.png` (+ subtle cool winter tint & falling snow).
- **Farmland Autotiles (47-tile blob):**
  - `tiles/farmland/FarmLand_Tile.png` (`112×128`, 7×8 of 16×16) — dry tilled soil.
  - `tiles/farmland/FarmLand_Wet_Tile.png` (`112×128`, 7×8 of 16×16, transparent background) — wet watered soil overlay.
- **Roads, Beach, Bridges, Water, Cave:**
  - `tiles/grass/Path_Middle.png`, `Path_Decoration.png`
  - `tiles/cobble_road/Cobble_Road_1.png`, `Cobble_Road_2.png` (`48×80`)
  - `tiles/Pavement_Tiles.png` (`144×128`), `Wooden_Deck_Tiles.png` (`80×96`), `Hedge_Tiles.png` (`64×64`)
  - `tiles/beach/Beach_Tiles.png` (`480×48`), `Beach_Decor_Tiles.png` (`32×32`)
  - `tiles/bridge/Bridge_Wood.png` (`144×64`), `Bridge_Stone_Horizontal.png` (`192×112`), `Bridge_Stone_Vertical.png` (`64×96`)
  - `tiles/water/Water_Middle_Anim_1.png` (`128×16`), `Water_Foam_Animation.png` (`320×48`), `Fish_Animated_Tile.png` (`256×16` — fishing spot bubbles/fish shadows!)
  - `tiles/waterfall/Waterfall_1.png`..`Waterfall_8.png` (`288×80`)

---

### 1.5 Trees, Buildings, Interiors, Decor, Animals, NPCs, Weather
- **Trees (`sprites/trees/`):**
  - `Big_Oak_Tree.png` (`192×80` → 3 frames of `64×80`: `[0] stump, [1] full tree, [2] falling canopy`)
  - `Big_Birch_Tree.png` (`96×80` → 3 frames of `32×80`: `[0] stump, [1] full, [2] falling canopy`)
  - `Big_Spruce_tree.png` (`192×80` → 3 frames of `64×80`)
  - `Medium_*`, `Small_*` saplings + `Oak_Leaf_Particle.png`, `Birch_Leaf_Particle.png`, `Spruce_Needle_Particle.png` (`16×16`).
- **Buildings (`sprites/buildings/`):**
  - Farmhouse: `buildings/houses/wood/House_2_Wood_Base_Red.png` (`144×128`), `House_1_Wood_Base_Red.png` (`96×128`)
  - Farm structures: `unique_buildings/coop/Coop_Base_Red.png` (`240×128`), `barn/Barn_Red_Red.png` (`128×144`), `silo/Silo.png` (`48×80`), `greenhouse/GreenHouse_Green.png` (`384×128`), `windmill/Windmill.png` (`128×112`) + `Windmill_Sail_Anim.png` (`256×80`)
  - Town buildings: `inn/Inn_Red.png` (`240×192`), `blacksmith_house/Blacksmith_House_Red.png` (`160×128`), `stalls/Market_Stalls.png` (`192×48`), `church/Church_Blue.png` (`448×144`)
  - Beach/River: `fisherman_house/Fisherman_House_Base_Blue.png` (`96×112`)
- **Interiors (`sprites/buildings/houses_interiors/` & `house_decor/`):**
  - `Wood_Floor_Tiles.png` (`128×128`), `Interior_Walls.png` (`224×96`)
  - `Beds.png` (`112×192`), `Chest_Anim.png` (`96×16`, 6 frames of 16×16 — open/close animation!), `Tables.png`, `Chairs.png`, `Carpets.png`, `Fireplaces.png`, `Chimney_smoke_Anim.png` (`160×32`), `Standing_Lamps.png`, `House_Plants.png`, `Doors.png`, `windows.png`
- **Outdoor Decor & Craftables (`sprites/outdoor_decor/`):**
  - `Fences.png` (`64×64`, 16-bitmask autotile), `Stone_Fence_Small.png` (`64×64`), `White_Fence.png` (`80×80`), `Scarecrows.png` (`160×32`), `Lanter_Posts.png` (`192×576`), `Well.png` (`32×48`), `Water_Troughs.png` (`96×32`), `Hay_Bales.png` (`48×16`), `Signs.png` (`96×528`), `Ores.png` (`128×128`), `Outdoor_Decor.png` (`144×416`), `Boat.png` (`48×48`), `Benches.png` (`64×32`), `Fountain.png` (`32×80`)
  - Animated decor: `outdoor_decor_animations/other_animations/Campfire_Anim.png`, `Fountain_Anim.png`, `Boat_Anim.png`, `Pole_and_Bunting_1_Anim.png`; `flower_animations/`, `grass_animations/`, `water_decor_animations/` (lilypads, cattails).
- **Animals (`sprites/animals/`):**
  - `chicken/Chicken_01.png`..`Chicken_18.png` + `Rooster.png` (`256×512`, `32×32` frames: row 0 idle 2f, row 1 walk 6f, row 2 peck 8f, row 6 sleep 8f, row 7 happy 4f)
  - `cow/Cow_01.png`..`Cow_09.png` (`256×480`, `32×32` frames: rows 0–2 idle L/D/U 2f, rows 3–5 walk L/D/U 8f, row 6 eat 8f, row 11 sleep 8f)
  - `sheep/Sheep_01.png`..`Sheep_09.png` (`256×480`, `32×32`), `pig/Pig_01.png`..`Pig_16.png` (`288×480`), `duck/Duck_01.png`..`Duck_04.png`, `butterfly/Butterfly.png` (`16×64`, ambient butterflies!), `bee/Bee_Flying_Animation.png` (`64×32`), `frog/Frog_01.png`, `swan/Swan_01.png`.
- **Town Shopkeepers & NPCs (`sprites/npcs/`):**
  - `Farmer_Bob.png` (Seed & General Store), `Fisherman_Fin.png` (Beach/River fishing guide & fish buyer), `Lumberjack_Jack.png` (Carpenter/Tool Upgrades), `Chef_Chloe.png`, `Bartender_Bruno.png`, `Miner_Mike.png`.
- **Weather (`sprites/weather/`):**
  - `Clouds.png` (`128×128` — drifting cloud shadows + title screen clouds), `Rain_Drop.png` (`16×16`), `Rain_Drop_Impact.png` (`112×16`, 7 frames of puddle splash!), `Wind_Anim.png` (`224×16`).

---

## 2. UI & Font Assets (`client/public/assets/ui/` & `fonts/`)
Source: **Ninja Adventure** by Pixel-Boy & AAA (CC0 Public Domain).
- `fonts/pixel_font.ttf` — crisp pixel-art display font (load via `@font-face` in `index.html` + `document.fonts.ready` before starting Phaser!).
- `ui/nine_path_panel.png`, `nine_path_bg.png`, `nine_path_bg_2.png`, `nine_path_focus.png` — 9-slice dialogue boxes, inventory/shop windows, hotbar slots.
- `ui/button_normal.png`, `button_hover.png`, `button_pressed.png`, `button_disabled.png` — interactive buttons.
- `ui/slider_progress.png`, `slider_progress_hover.png`, `h_slidder_grabber.png`, `checked.png`, `unchecked.png` — audio/settings controls.

---

## 3. Music (`client/public/assets/music/`) — 20 Universal `.m4a` Tracks (AAC 112k, `+faststart`)

| Game Context | File(s) in `client/public/assets/music/` | Artist |
|---|---|---|
| Title / Lobby | `cozy_gentle_breeze.m4a` | Pizza Doggy |
| Spring — Farm (AM / PM) | `cozy_chickens_meadow.m4a`, `ghost_track_1.m4a` | Pizza Doggy / 1144ghost |
| Spring — Town | `cozy_wildflowers_river.m4a` | Pizza Doggy |
| Summer — Farm (AM / PM) | `cozy_sunlight_leaves.m4a`, `ghost_track_4.m4a` | Pizza Doggy / 1144ghost |
| Summer — Town | `cozy_ducks_pond.m4a` | Pizza Doggy |
| Autumn — Farm (AM / PM) | `cozy_golden_gleam.m4a`, `cozy_wind_trees.m4a` | Pizza Doggy |
| Autumn — Town | `ghost_track_7.m4a` | 1144ghost |
| Winter — Farm (AM / PM) | `winter_snow_song.m4a`, `winter_frozen_lakes.m4a` | 1144ghost |
| Winter — Town | `winter_into_the_snow.m4a` | 1144ghost |
| Winter — Indoors | `winter_cabin_comfort.m4a` | 1144ghost |
| Beach / River | `cozy_beach_sea.m4a` | Pizza Doggy |
| Evening (18:00–20:59) | `cozy_evening_harmony.m4a` | Pizza Doggy |
| Night (21:00–02:00) | `bloom_lullaby.m4a` | Purrple Cat |
| Rainy Day | `bloom_wishing_well.m4a` | Purrple Cat |
| Farmhouse / Shop (non-winter) | `bloom_flourish.m4a`, `bloom_bloom.m4a` | Purrple Cat |

---

## 4. Sound Effects (`client/public/assets/sfx/`) — 44 Universal `.mp3` Clips

| Action / Event | File in `client/public/assets/sfx/` | Source |
|---|---|---|
| Footsteps (grass/dirt/wood/water) | `step_grass.mp3`, `step_stone.mp3`, `step_wood.mp3`, `step_water.mp3` | Leohpaz |
| Tool swing / Hoe till / Watering | `swing.mp3`, `dig_earth.mp3`, `water_pour.mp3` | Leohpaz |
| Axe chop / Pickaxe rock / Impact | `hit.mp3`, `rock_hit.mp3`, `slash.mp3` | Leohpaz |
| Harvest pop / Pickup / Plant seed | `cozy_milkshake_1.mp3`..`6.mp3`, `cozy_crumbs_1.mp3`..`6.mp3` | Pizza Doggy |
| Pet animal / Craft / Emote / Chimes | `cozy_jellybean_1.mp3`..`6.mp3` | Pizza Doggy |
| Fishing cast / bite / catch / splash | `swing.mp3`, `splash_big.mp3`, `levelup.mp3`, `hop.mp3` | Leohpaz |
| Buy / Sell / Shipping coin tally | `buy_sell.mp3`, `cozy_jellybean_2.mp3` | Leohpaz / Pizza Doggy |
| Eat / Restore energy / Sleep | `eat_heal.mp3`, `use_item.mp3`, `sleep.mp3` | Leohpaz |
| UI hover / confirm / back / error / menu | `ui_hover.mp3`, `ui_confirm.mp3`, `ui_decline.mp3`, `ui_denied.mp3`, `equip.mp3`, `menu_open.mp3`, `menu_close.mp3` | Leohpaz |
| Rain ambience (outdoor / indoor) | `rain_outdoor_loop.mp3`, `rain_indoor_loop.mp3` | OpenGameArt (CC0) |
