import Phaser from "phaser";
import {
  HAIR_COLORS,
  HAIR_STYLES,
  PANTS_COLORS,
  SHIRT_COLORS,
  SHIRT_STYLES,
  SHOE_COLORS,
} from "@farm/shared";
import {
  getHairKey,
  getHairPath,
  getPantsKey,
  getPantsPath,
  getShirtKey,
  getShirtPath,
  getShoesKey,
  getShoesPath,
} from "../assets/playerAssetPaths.ts";

export class BootScene extends Phaser.Scene {
  constructor() {
    super("BootScene");
  }

  preload(): void {
    const { width, height } = this.scale;
    const cx = width / 2;
    const cy = height / 2;

    this.cameras.main.setBackgroundColor("#1b2820");

    const title = this.add
      .text(cx, cy - 34, "MEADOWBROOK FARM", {
        fontFamily: "PixelFont, monospace",
        fontSize: "24px",
        color: "#f7e3a1",
      })
      .setOrigin(0.5);

    const barBg = this.add.rectangle(cx, cy + 8, 280, 18, 0x2d3f33).setStrokeStyle(2, 0xd4b270);
    const barFill = this.add.rectangle(cx - 136, cy + 8, 4, 12, 0x86d46b).setOrigin(0, 0.5);
    const pctText = this.add
      .text(cx, cy + 32, "Loading cozy pixel art...", {
        fontFamily: "PixelFont, monospace",
        fontSize: "12px",
        color: "#cfe2c7",
      })
      .setOrigin(0.5);

    this.load.on("progress", (p: number) => {
      barFill.width = Math.max(4, Math.round(272 * p));
      pctText.setText(`Loading assets... ${Math.round(p * 100)}%`);
    });

    this.load.on("complete", () => {
      title.destroy();
      barBg.destroy();
      barFill.destroy();
      pctText.destroy();
    });

    const S = "/assets/sprites";

    // ==================== PLAYER LAYERS (576x3584 -> 64x64) ====================
    this.load.spritesheet("pl_base", `${S}/player/player_base/Player_Base_animations.png`, {
      frameWidth: 64,
      frameHeight: 64,
    });
    this.load.spritesheet("pl_hands", `${S}/player/hands/Hands_1_Bare.png`, {
      frameWidth: 64,
      frameHeight: 64,
    });
    this.load.spritesheet("pl_hat", `${S}/player/accessories/Farmer_Hat_1.png`, {
      frameWidth: 64,
      frameHeight: 64,
    });
    this.load.spritesheet("pl_iron_tools", `${S}/player/tools/iron/Iron_Tools.png`, {
      frameWidth: 64,
      frameHeight: 64,
    });
    this.load.spritesheet("pl_fishing_rod", `${S}/player/tools/fishing_rod/Wooden_Fishing_Rod.png`, {
      frameWidth: 64,
      frameHeight: 64,
    });

    for (const s of HAIR_STYLES) {
      for (const c of HAIR_COLORS) {
        this.load.spritesheet(getHairKey(s, c), getHairPath(s, c), { frameWidth: 64, frameHeight: 64 });
      }
    }
    for (const st of SHIRT_STYLES) {
      for (const c of SHIRT_COLORS) {
        this.load.spritesheet(getShirtKey(st, c), getShirtPath(st, c), { frameWidth: 64, frameHeight: 64 });
      }
    }
    for (const c of PANTS_COLORS) {
      this.load.spritesheet(getPantsKey(c), getPantsPath(c), { frameWidth: 64, frameHeight: 64 });
    }
    for (const c of SHOE_COLORS) {
      this.load.spritesheet(getShoesKey(c), getShoesPath(c), { frameWidth: 64, frameHeight: 64 });
    }

    // ==================== TILESETS (16x16) ====================
    for (let i = 1; i <= 4; i++) {
      this.load.image(`grass_mid_${i}`, `${S}/tiles/grass/Grass_${i}_Middle.png`);
      this.load.spritesheet(`grass_tiles_${i}`, `${S}/tiles/grass/Grass_Tiles_${i}.png`, {
        frameWidth: 16,
        frameHeight: 16,
      });
      this.load.spritesheet(`water_tile_${i}`, `${S}/tiles/water/Water_Tile_${i}.png`, {
        frameWidth: 16,
        frameHeight: 16,
      });
      this.load.spritesheet(`cliff_tile_${i}`, `${S}/tiles/cliff/Stone_Cliff_${i}_Tile.png`, {
        frameWidth: 16,
        frameHeight: 16,
      });
    }
    this.load.image("path_mid", `${S}/tiles/grass/Path_Middle.png`);
    this.load.spritesheet("path_decor", `${S}/tiles/grass/Path_Decoration.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("cobble_road", `${S}/tiles/cobble_road/Cobble_Road_1.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("cobble_warm", `${S}/tiles/cobble_road/Cobble_Road_2.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("pavement_tiles", `${S}/tiles/Pavement_Tiles.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("deck_tiles", `${S}/tiles/Wooden_Deck_Tiles.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("hedge_tiles", `${S}/tiles/Hedge_Tiles.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("beach_tiles", `${S}/tiles/beach/Beach_Tiles.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("beach_decor", `${S}/tiles/beach/Beach_Decor_Tiles.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("water_mid_anim", `${S}/tiles/water/Water_Middle_Anim_1.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("water_foam", `${S}/tiles/water/Water_Foam_Animation.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("fish_spot_anim", `${S}/tiles/water/Fish_Animated_Tile.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("waterfall_anim", `${S}/tiles/waterfall/Waterfall_1.png`, { frameWidth: 48, frameHeight: 80 });
    this.load.image("bridge_wood_1", `${S}/tiles/bridge/Bridge_Wood_1.png`);
    this.load.image("bridge_stone_h", `${S}/tiles/bridge/Bridge_Stone_Horizontal.png`);

    this.load.spritesheet("farmland_dry", `${S}/tiles/farmland/FarmLand_Tile.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("farmland_wet", `${S}/tiles/farmland/FarmLand_Wet_Tile.png`, { frameWidth: 16, frameHeight: 16 });

    // Interiors
    this.load.spritesheet("wood_floor", `${S}/buildings/houses_interiors/Wood_Floor_Tiles.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("wood_wall_fill", `${S}/buildings/houses_interiors/Wood_Wall_Fillers.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("brick_wall_fill", `${S}/buildings/houses_interiors/Brick_Wall_Fillers.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("stone_wall_fill", `${S}/buildings/houses_interiors/Stone_Wall_Fillers.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("interior_walls", `${S}/buildings/houses_interiors/Interior_Walls.png`, { frameWidth: 16, frameHeight: 16 });

    // ==================== CROPS & FRUIT TREES & ICONS ====================
    this.load.spritesheet("crops_sheet", `${S}/crops/Crops.png`, { frameWidth: 16, frameHeight: 32 });
    this.load.image("tree_apple", `${S}/crops/Apple_Tree.png`);
    this.load.image("tree_peach", `${S}/crops/Peach_Tree.png`);
    this.load.image("tree_cherry", `${S}/crops/Cherry_Tree.png`);
    this.load.spritesheet("icon_tools", `${S}/icons/outline/Tool_Icons_Outline.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("icon_resources", `${S}/icons/outline/Resources_Icons_Outline.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("icon_food", `${S}/icons/outline/Food_Icons_Outline.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("icon_other", `${S}/icons/outline/Other_Icons_Outline.png`, { frameWidth: 16, frameHeight: 16 });

    // ==================== BUILDINGS ====================
    this.load.image("bldg_farmhouse", `${S}/buildings/buildings/houses/wood/House_2_Wood_Base_Red.png`);
    this.load.image("bldg_house_blue", `${S}/buildings/buildings/houses/wood/House_1_Wood_Base_Blue.png`);
    this.load.image("bldg_house_stone", `${S}/buildings/buildings/houses/stone/House_4_Stone_Base_Red.png`);
    this.load.image("bldg_silo", `${S}/buildings/buildings/unique_buildings/silo/Silo.png`);
    this.load.spritesheet("bldg_coop", `${S}/buildings/buildings/unique_buildings/coop/Coop_Base_Red.png`, {
      frameWidth: 80,
      frameHeight: 128,
    });
    this.load.image("bldg_barn", `${S}/buildings/buildings/unique_buildings/barn/Barn_Red_Red.png`);
    this.load.spritesheet("bldg_windmill", `${S}/buildings/buildings/unique_buildings/windmill/Windmill.png`, {
      frameWidth: 64,
      frameHeight: 112,
    });
    this.load.spritesheet("windmill_sail_anim", `${S}/buildings/buildings/unique_buildings/windmill/Windmill_Sail_Anim.png`, {
      frameWidth: 64,
      frameHeight: 80,
    });
    this.load.image("bldg_inn", `${S}/buildings/buildings/unique_buildings/inn/Inn_Red.png`);
    this.load.image("bldg_blacksmith", `${S}/buildings/buildings/unique_buildings/blacksmith_house/Blacksmith_House_Red.png`);
    this.load.spritesheet("bldg_stall", `${S}/buildings/buildings/unique_buildings/stalls/Market_Stalls.png`, {
      frameWidth: 48,
      frameHeight: 48,
    });
    this.load.image("bldg_fisherman", `${S}/buildings/buildings/unique_buildings/fisherman_house/Fisherman_House_Base_Blue.png`);

    // ==================== TREES, ROCKS, DECOR, HOUSE DECOR ====================
    this.load.spritesheet("tree_oak", `${S}/trees/Big_Oak_Tree.png`, { frameWidth: 64, frameHeight: 80 });
    this.load.spritesheet("tree_birch", `${S}/trees/Big_Birch_Tree.png`, { frameWidth: 32, frameHeight: 80 });
    this.load.spritesheet("tree_spruce", `${S}/trees/Big_Spruce_tree.png`, { frameWidth: 64, frameHeight: 80 });
    this.load.spritesheet("tree_med_oak", `${S}/trees/Medium_Oak_Tree.png`, { frameWidth: 32, frameHeight: 48 });
    this.load.spritesheet("tree_med_birch", `${S}/trees/Medium_Birch_Tree.png`, { frameWidth: 32, frameHeight: 48 });
    this.load.image("leaf_oak", `${S}/trees/Oak_Leaf_Particle.png`);
    this.load.image("leaf_birch", `${S}/trees/Birch_Leaf_Particle.png`);

    this.load.spritesheet("ores_sheet", `${S}/outdoor_decor/Ores.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("outdoor_decor", `${S}/outdoor_decor/Outdoor_Decor.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("fences_sheet", `${S}/outdoor_decor/Fences.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("stone_fence_sheet", `${S}/outdoor_decor/Stone_Fence_Small.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("white_fence_sheet", `${S}/outdoor_decor/White_Fence.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("scarecrows_sheet", `${S}/outdoor_decor/Scarecrows.png`, { frameWidth: 32, frameHeight: 32 });
    this.load.spritesheet("lantern_posts", `${S}/outdoor_decor/Lanter_Posts.png`, { frameWidth: 16, frameHeight: 48 });
    this.load.image("prop_well", `${S}/outdoor_decor/Well.png`);
    this.load.spritesheet("prop_hay", `${S}/outdoor_decor/Hay_Bales.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.image("prop_trough", `${S}/outdoor_decor/Water_Troughs.png`);
    this.load.spritesheet("prop_benches", `${S}/outdoor_decor/Benches.png`, { frameWidth: 32, frameHeight: 32 });
    this.load.spritesheet("prop_signs", `${S}/outdoor_decor/Signs.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.image("prop_barrels", `${S}/outdoor_decor/barrels.png`);
    this.load.spritesheet("prop_nests", `${S}/outdoor_decor/Nests.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.image("prop_beehive", `${S}/animals/bee/Bee_Hive.png`);
    this.load.spritesheet("ani_bee", `${S}/animals/bee/Bee_Flying_Animation.png`, { frameWidth: 16, frameHeight: 16 });

    this.load.spritesheet("prop_fountain_anim", `${S}/outdoor_decor/outdoor_decor_animations/other_animations/Fountain_Anim.png`, {
      frameWidth: 32,
      frameHeight: 48,
    });
    this.load.spritesheet("prop_sprinkler_basic", `${S}/outdoor_decor/Sprinkler_Basic_Anim.png`, {
      frameWidth: 32,
      frameHeight: 32,
    });
    this.load.spritesheet("prop_sprinkler_quality", `${S}/outdoor_decor/Sprinkler_Quality_Anim.png`, {
      frameWidth: 32,
      frameHeight: 32,
    });
    this.load.image("icon_sprinkler_basic", `${S}/outdoor_decor/Sprinkler_Basic_Icon.png`);
    this.load.image("icon_sprinkler_quality", `${S}/outdoor_decor/Sprinkler_Quality_Icon.png`);
    this.load.spritesheet("prop_campfire_anim", `${S}/outdoor_decor/outdoor_decor_animations/other_animations/Campfire_Anim.png`, {
      frameWidth: 16,
      frameHeight: 32,
    });
    this.load.spritesheet("prop_boat_anim", `${S}/outdoor_decor/outdoor_decor_animations/other_animations/Boat_Anim.png`, {
      frameWidth: 48,
      frameHeight: 48,
    });
    this.load.spritesheet("prop_bunting_anim", `${S}/outdoor_decor/outdoor_decor_animations/other_animations/Pole_and_Bunting_1_Anim.png`, {
      frameWidth: 32,
      frameHeight: 32,
    });
    this.load.spritesheet("prop_chest_anim", `${S}/buildings/house_decor/Chest_Anim.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("prop_gold_chest", `${S}/buildings/house_decor/Golden_Chest_Anim.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("chimney_smoke", `${S}/buildings/house_decor/Chimney_smoke_Anim.png`, { frameWidth: 16, frameHeight: 32 });
    this.load.spritesheet("prop_beds", `${S}/buildings/house_decor/Beds.png`, { frameWidth: 16, frameHeight: 32 });
    this.load.spritesheet("prop_fireplace_anim", `${S}/outdoor_decor/outdoor_decor_animations/other_animations/Fireplace_Anim.png`, {
      frameWidth: 32,
      frameHeight: 48,
    });
    this.load.image("prop_carpets", `${S}/buildings/house_decor/Carpets.png`);
    this.load.image("prop_tables", `${S}/buildings/house_decor/Tables.png`);
    this.load.image("prop_bookshelves", `${S}/buildings/house_decor/BookShelves.png`);
    this.load.image("prop_chairs", `${S}/buildings/house_decor/Chairs.png`);
    this.load.image("prop_windows", `${S}/buildings/house_decor/windows.png`);
    this.load.spritesheet("prop_plants", `${S}/buildings/house_decor/House_Plants.png`, { frameWidth: 16, frameHeight: 32 });
    this.load.spritesheet("prop_wood_door_anim", `${S}/buildings/house_decor/Wood_Door_Anim.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("prop_anvil_anim", `${S}/buildings/house_decor/Anvil_Anim.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("prop_furnace_anim", `${S}/buildings/house_decor/Furnace_Anim.png`, { frameWidth: 16, frameHeight: 32 });
    this.load.image("prop_clocks", `${S}/buildings/house_decor/Clocks.png`);
    this.load.image("prop_kitchen", `${S}/buildings/house_decor/Kitchen_Furniture.png`);
    this.load.image("prop_indoor_decor", `${S}/buildings/house_decor/Indoor_Decor.png`);
    this.load.image("prop_furniture_other", `${S}/buildings/house_decor/Furniture_Other.png`);
    this.load.image("prop_standing_lamps", `${S}/buildings/house_decor/Standing_Lamps.png`);
    this.load.image("prop_placeable_deco", `${S}/buildings/house_decor/Placeable_Decoration.png`);

    // Animated flowers, grass tufts & water plants
    this.load.spritesheet("anim_flower_1", `${S}/outdoor_decor/outdoor_decor_animations/grass_animations/Flower_Grass_1_Anim.png`, {
      frameWidth: 16,
      frameHeight: 16,
    });
    this.load.spritesheet("anim_flower_2", `${S}/outdoor_decor/outdoor_decor_animations/grass_animations/Flower_Grass_5_Anim.png`, {
      frameWidth: 16,
      frameHeight: 16,
    });
    this.load.spritesheet("anim_grass_1", `${S}/outdoor_decor/outdoor_decor_animations/grass_animations/Grass_1_Anim.png`, {
      frameWidth: 16,
      frameHeight: 16,
    });
    this.load.spritesheet("anim_lilypad", `${S}/outdoor_decor/outdoor_decor_animations/water_decor_animations/water_plants/Lillypad_Green_2_Anim.png`, {
      frameWidth: 16,
      frameHeight: 16,
    });
    this.load.spritesheet("anim_cattail", `${S}/outdoor_decor/outdoor_decor_animations/water_decor_animations/water_plants/Cattail_1_Anim.png`, {
      frameWidth: 16,
      frameHeight: 16,
    });
    this.load.spritesheet("anim_water_rock", `${S}/outdoor_decor/outdoor_decor_animations/water_decor_animations/water_rocks/Rock_3_Water_Anim.png`, {
      frameWidth: 16,
      frameHeight: 16,
    });

    // ==================== ANIMALS & AMBIENT WILDLIFE ====================
    this.load.spritesheet("ani_chicken_1", `${S}/animals/chicken/Chicken_01.png`, { frameWidth: 32, frameHeight: 32 });
    this.load.spritesheet("ani_chicken_2", `${S}/animals/chicken/Chicken_04.png`, { frameWidth: 32, frameHeight: 32 });
    this.load.spritesheet("ani_chicken_3", `${S}/animals/chicken/Chicken_08.png`, { frameWidth: 32, frameHeight: 32 });
    this.load.spritesheet("ani_cow_1", `${S}/animals/cow/Cow_01.png`, { frameWidth: 32, frameHeight: 32 });
    this.load.spritesheet("ani_cow_2", `${S}/animals/cow/Cow_04.png`, { frameWidth: 32, frameHeight: 32 });
    this.load.spritesheet("ani_sheep_1", `${S}/animals/sheep/Sheep_01.png`, { frameWidth: 32, frameHeight: 32 });
    this.load.spritesheet("ani_sheep_2", `${S}/animals/sheep/Sheep_04.png`, { frameWidth: 32, frameHeight: 32 });
    this.load.spritesheet("ani_duck", `${S}/animals/duck/Duck_01.png`, { frameWidth: 32, frameHeight: 32 });
    this.load.spritesheet("ani_swan", `${S}/animals/swan/Swan_01.png`, { frameWidth: 32, frameHeight: 32 });
    this.load.spritesheet("ani_crow", `${S}/animals/goose/Goose_06.png`, { frameWidth: 32, frameHeight: 32 });
    this.load.spritesheet("ani_frog", `${S}/animals/frog/Frog_01.png`, { frameWidth: 32, frameHeight: 32 });
    this.load.spritesheet("ani_butterfly", `${S}/animals/butterfly/Butterfly.png`, { frameWidth: 8, frameHeight: 8 });

    // ==================== NPCs (64x64) ====================
    this.load.spritesheet("npc_farmer_bob", `${S}/npcs/Farmer_Bob.png`, { frameWidth: 64, frameHeight: 64 });
    this.load.spritesheet("npc_lumberjack_jack", `${S}/npcs/Lumberjack_Jack.png`, { frameWidth: 64, frameHeight: 64 });
    this.load.spritesheet("npc_fisherman_fin", `${S}/npcs/Fisherman_Fin.png`, { frameWidth: 64, frameHeight: 64 });
    this.load.spritesheet("npc_chef_chloe", `${S}/npcs/Chef_Chloe.png`, { frameWidth: 64, frameHeight: 64 });

    // ==================== WEATHER ====================
    this.load.spritesheet("weather_clouds", `${S}/weather/Clouds.png`, { frameWidth: 64, frameHeight: 64 });
    this.load.image("weather_rain", `${S}/weather/Rain_Drop.png`);
    this.load.spritesheet("weather_rain_impact", `${S}/weather/Rain_Drop_Impact.png`, { frameWidth: 16, frameHeight: 16 });
  }

  create(): void {
    // Register exact pixel-perfect sub-frames on multi-piece sheets
    const addFrame = (tex: string, name: string, x: number, y: number, w: number, h: number) => {
      if (this.textures.exists(tex)) {
        this.textures.get(tex).add(name, 0, x, y, w, h);
      }
    };

    // Isolate each 32x32 floor pattern from Wood_Floor_Tiles.png into its own 32x32 CanvasTexture
    // so WebGL subpixel UV clamping can never bleed across adjacent swatches (e.g. red tile -> stone)!
    if (this.textures.exists("wood_floor")) {
      const srcImg = this.textures.get("wood_floor").getSourceImage() as HTMLImageElement | HTMLCanvasElement;
      const floorSwatches: Array<{ key: string; sx: number; sy: number }> = [
        { key: "floor_wood_floor", sx: 32, sy: 0 },
        { key: "floor_wood_floor_dark", sx: 0, sy: 32 },
        { key: "floor_wood_parquet", sx: 64, sy: 0 },
        { key: "floor_wood_diag", sx: 96, sy: 0 },
        { key: "floor_stone_tile", sx: 0, sy: 64 },
        { key: "floor_tile_red", sx: 32, sy: 64 },
        { key: "floor_stone_floor", sx: 64, sy: 64 },
        { key: "floor_tile_checker", sx: 96, sy: 64 },
      ];
      for (const sw of floorSwatches) {
        if (this.textures.exists(sw.key)) this.textures.remove(sw.key);
        const ct = this.textures.createCanvas(sw.key, 32, 32);
        if (ct) {
          ct.context.imageSmoothingEnabled = false;
          ct.context.drawImage(srcImg, sw.sx, sw.sy, 32, 32, 0, 0, 32, 32);
          ct.refresh();
          ct.add(0, 0, 0, 0, 16, 16);
          ct.add(1, 0, 16, 0, 16, 16);
          ct.add(2, 0, 0, 16, 16, 16);
          ct.add(3, 0, 16, 16, 16, 16);
        }
      }
    }

    // Real Bridges
    addFrame("bridge_wood_1", "bridge_wood_h", 0, 8, 48, 56);
    addFrame("bridge_wood_1", "bridge_wood_v", 48, 0, 48, 56);
    addFrame("bridge_stone_h", "stone_bridge_full", 0, 0, 128, 72);

    // Interior furniture & architectural details (exact measured bounding boxes!)
    for (let band = 0; band < 8; band++) {
      addFrame("prop_carpets", `rug_${band}`, 0, band * 80, 48, 48);
      addFrame("prop_carpets", `rug_round_${band}`, 0, band * 80 + 48, 32, 32);
      addFrame("prop_carpets", `rug_oval_${band}`, 64, band * 80 + 52, 32, 24);
      addFrame("prop_carpets", `mat_${band}`, 192, band * 80 + 54, 32, 20);
    }
    addFrame("prop_carpets", "royal_rug", 0, 560, 48, 48);
    addFrame("prop_carpets", "doormat_red", 192, 614, 32, 20);
    addFrame("prop_tables", "wood_table", 72, 88, 34, 33);
    addFrame("prop_trough", "filled_trough", 16, 0, 32, 16);
    addFrame("prop_bookshelves", "bookshelf_full", 16, 0, 32, 32);
    addFrame("prop_chairs", "chair_right", 0, 0, 16, 32);
    addFrame("prop_chairs", "chair_left", 48, 0, 16, 32);
    addFrame("prop_chairs", "sofa_warm", 80, 128, 32, 32);
    addFrame("prop_windows", "win_dawn", 0, 0, 16, 32);
    addFrame("prop_windows", "win_night", 0, 32, 16, 32);
    addFrame("prop_windows", "win_day", 0, 64, 16, 32);
    addFrame("prop_windows", "win_warm", 0, 96, 16, 32);

    // Clocks, Kitchen Appliances, Counters, Wardrobes, Instruments & Cozy Interior Decor
    addFrame("prop_clocks", "clock_tall", 0, 0, 16, 32);
    addFrame("prop_clocks", "clock_0", 32, 0, 16, 16);
    addFrame("prop_clocks", "clock_1", 64, 0, 16, 16);
    addFrame("prop_clocks", "clock_2", 80, 0, 16, 16);
    addFrame("prop_clocks", "clock_3", 48, 16, 16, 16);

    addFrame("prop_kitchen", "stove_0", 48, 0, 16, 32);
    addFrame("prop_kitchen", "stove_1", 16, 0, 16, 32);
    addFrame("prop_kitchen", "stove_2", 32, 0, 16, 32);
    addFrame("prop_kitchen", "sink_0", 0, 32, 16, 32);
    addFrame("prop_kitchen", "sink_1", 16, 32, 16, 32);
    addFrame("prop_kitchen", "sink_2", 64, 32, 16, 32);
    addFrame("prop_kitchen", "fridge_notes", 16, 64, 16, 32);
    addFrame("prop_kitchen", "pot_rack", 68, 72, 24, 18);

    addFrame("prop_furniture_other", "counter_0", 0, 160, 32, 16);
    addFrame("prop_furniture_other", "counter_1", 64, 160, 32, 16);
    addFrame("prop_furniture_other", "counter_2", 128, 160, 32, 16);
    addFrame("prop_furniture_other", "desk_0", 0, 28, 32, 20);
    addFrame("prop_furniture_other", "desk_1", 128, 28, 32, 20);
    addFrame("prop_furniture_other", "wardrobe_0", 0, 80, 32, 32);
    addFrame("prop_furniture_other", "wardrobe_1", 64, 80, 32, 32);
    addFrame("prop_furniture_other", "wardrobe_2", 128, 80, 32, 32);
    addFrame("prop_furniture_other", "nightstand_0", 0, 0, 16, 16);
    addFrame("prop_furniture_other", "nightstand_1", 32, 0, 16, 16);
    addFrame("prop_furniture_other", "nightstand_2", 64, 0, 16, 16);
    addFrame("prop_furniture_other", "cabinet_0", 0, 48, 16, 32);
    addFrame("prop_furniture_other", "cabinet_1", 32, 48, 16, 32);
    addFrame("prop_furniture_other", "cabinet_2", 64, 48, 16, 32);
    addFrame("prop_furniture_other", "piano", 0, 319, 32, 33);
    addFrame("prop_furniture_other", "guitar", 33, 326, 14, 26);

    addFrame("prop_indoor_decor", "painting", 48, 32, 16, 12);
    addFrame("prop_indoor_decor", "crate", 64, 0, 16, 16);
    addFrame("prop_indoor_decor", "barrel_produce", 0, 136, 16, 24);
    addFrame("prop_indoor_decor", "barrel_water", 16, 136, 16, 24);
    addFrame("prop_indoor_decor", "barrel_fish", 32, 136, 16, 24);
    addFrame("prop_indoor_decor", "keg", 64, 230, 16, 26);
    addFrame("prop_indoor_decor", "grindstone", 16, 224, 16, 16);
    addFrame("prop_indoor_decor", "indoor_sign", 48, 0, 16, 16);
    addFrame("prop_indoor_decor", "stool", 50, 16, 12, 16);
    addFrame("prop_indoor_decor", "indoor_bench", 0, 112, 32, 16);

    addFrame("prop_standing_lamps", "lamp_0", 0, 0, 16, 32);
    addFrame("prop_standing_lamps", "lamp_1", 32, 0, 16, 32);
    addFrame("prop_standing_lamps", "lamp_2", 64, 0, 16, 32);
    addFrame("prop_standing_lamps", "lamp_3", 96, 0, 16, 32);
    addFrame("prop_standing_lamps", "table_lamp_0", 0, 198, 16, 26);
    addFrame("prop_standing_lamps", "table_lamp_1", 32, 198, 16, 26);
    addFrame("prop_standing_lamps", "table_lamp_2", 64, 198, 16, 26);
    addFrame("prop_standing_lamps", "table_lamp_3", 96, 198, 16, 26);

    addFrame("prop_placeable_deco", "item_0", 80, 48, 16, 16);
    addFrame("prop_placeable_deco", "item_1", 112, 48, 16, 16);
    addFrame("prop_placeable_deco", "item_2", 32, 112, 16, 16);
    addFrame("prop_placeable_deco", "item_3", 96, 0, 16, 16);
    addFrame("prop_placeable_deco", "item_4", 0, 16, 16, 16);
    addFrame("prop_placeable_deco", "item_5", 48, 16, 16, 16);

    // Flower planter barrels (barrels.png = 96x64)
    addFrame("prop_barrels", "barrel_green", 0, 32, 16, 32);
    addFrame("prop_barrels", "barrel_purple", 16, 32, 16, 32);
    addFrame("prop_barrels", "barrel_red", 32, 32, 16, 32);
    addFrame("prop_barrels", "barrel_pink", 48, 32, 16, 32);
    addFrame("prop_barrels", "barrel_blue", 80, 32, 16, 32);

    // Stacked firewood pile, fallen rustic logs & wrought-iron Farm Bell post!
    addFrame("outdoor_decor", "wood_pile", 0, 192, 16, 32);
    addFrame("outdoor_decor", "log_sprout", 3, 111, 29, 17);
    addFrame("outdoor_decor", "log_plain", 66, 112, 29, 14);
    addFrame("prop_signs", "sign_tall", 0, 16, 16, 32);
    addFrame("prop_signs", "hanging_post", 0, 152, 32, 40);

    this.createSharedAnimations();
    this.scene.start("TitleScene");
    window.dispatchEvent(new CustomEvent("meadowbrook:assets-ready"));
  }

  private createSharedAnimations(): void {
    const safeAnim = (key: string, texture: string, start: number, end: number, frameRate: number, repeat = -1) => {
      if (this.anims.exists(key) || !this.textures.exists(texture)) return;
      this.anims.create({
        key,
        frames: this.anims.generateFrameNumbers(texture, { start, end }),
        frameRate,
        repeat,
      });
    };

    safeAnim("water_shimmer", "water_mid_anim", 0, 7, 5);
    const addBeachWave = (key: string, baseFrame: number) => {
      if (this.anims.exists(key) || !this.textures.exists("beach_tiles")) return;
      this.anims.create({
        key,
        frames: [0, 5, 10, 15, 20, 25].map((off) => ({ key: "beach_tiles", frame: baseFrame + off })),
        frameRate: 3,
        repeat: -1,
      });
    };
    addBeachWave("beach_wave_n", 61);
    addBeachWave("beach_cove_nw", 3);
    addBeachWave("beach_cove_ne", 4);
    addBeachWave("beach_tip_ne", 60);
    addBeachWave("beach_tip_nw", 62);
    addBeachWave("beach_edge_e", 30);
    addBeachWave("beach_edge_w", 32);
    safeAnim("waterfall_flow", "waterfall_anim", 0, 5, 8);
    safeAnim("windmill_spin", "windmill_sail_anim", 0, 3, 5);
    safeAnim("chimney_puff", "chimney_smoke", 0, 9, 6);
    safeAnim("fountain_splash", "prop_fountain_anim", 0, 7, 7);
    const addSprinklerAnim = (key: string, tex: string) => {
      if (this.anims.exists(key) || !this.textures.exists(tex)) return;
      this.anims.create({
        key,
        frames: [0, 0, 1, 2, 3, 4, 3, 1].map((f) => ({ key: tex, frame: f })),
        frameRate: 7,
        repeat: -1,
      });
    };
    addSprinklerAnim("sprinkler_basic_spray", "prop_sprinkler_basic");
    addSprinklerAnim("sprinkler_quality_spray", "prop_sprinkler_quality");
    safeAnim("campfire_burn", "prop_campfire_anim", 0, 7, 8);
    safeAnim("fireplace_burn", "prop_fireplace_anim", 0, 7, 7);
    safeAnim("boat_bob", "prop_boat_anim", 0, 3, 3);
    safeAnim("bunting_wave", "prop_bunting_anim", 0, 7, 5);
    safeAnim("lantern_flicker", "lantern_posts", 0, 5, 5);
    safeAnim("flower_sway_1", "anim_flower_1", 0, 7, 4);
    safeAnim("flower_sway_2", "anim_flower_2", 0, 7, 4);
    safeAnim("grass_sway_1", "anim_grass_1", 0, 7, 4);
    safeAnim("lilypad_bob", "anim_lilypad", 0, 7, 4);
    safeAnim("cattail_sway", "anim_cattail", 0, 7, 4);
    safeAnim("water_rock_rip", "anim_water_rock", 0, 7, 4);
    safeAnim("bee_buzz", "ani_bee", 0, 3, 12);
    safeAnim("duck_swim", "ani_duck", 56, 57, 3);
    safeAnim("swan_swim", "ani_swan", 56, 57, 3);
    safeAnim("crow_idle", "ani_crow", 0, 1, 3);
    safeAnim("crow_hop", "ani_crow", 12, 17, 9);
    safeAnim("crow_peck", "ani_crow", 24, 35, 10);
    safeAnim("crow_flap", "ani_crow", 36, 38, 12);
    safeAnim("frog_idle", "ani_frog", 20, 29, 6);
    safeAnim("butterfly_fly", "ani_butterfly", 0, 1, 7);
    safeAnim("butterfly_fly_2", "ani_butterfly", 4, 5, 7);
    safeAnim("butterfly_fly_3", "ani_butterfly", 6, 7, 7);
    safeAnim("butterfly_fly_4", "ani_butterfly", 8, 9, 7);
    safeAnim("rain_splash", "weather_rain_impact", 0, 6, 14, 0);
    safeAnim("fish_bubbles", "fish_spot_anim", 0, 15, 7);

    // Doors, Forge & NPC idle loops (row 0 = idle down, 6 frames)
    safeAnim("door_open", "prop_wood_door_anim", 0, 5, 22, 0);
    if (!this.anims.exists("door_close") && this.textures.exists("prop_wood_door_anim")) {
      this.anims.create({
        key: "door_close",
        frames: [5, 4, 3, 2, 1, 0].map((f) => ({ key: "prop_wood_door_anim", frame: f })),
        frameRate: 20,
        repeat: 0,
      });
    }
    safeAnim("anvil_gleam", "prop_anvil_anim", 0, 7, 6);
    safeAnim("furnace_roar", "prop_furnace_anim", 0, 4, 8);
    safeAnim("npc_bob_idle", "npc_farmer_bob", 0, 5, 5);
    safeAnim("npc_jack_idle", "npc_lumberjack_jack", 0, 5, 5);
    safeAnim("npc_fin_idle", "npc_fisherman_fin", 0, 5, 5);
    safeAnim("npc_chloe_idle", "npc_chef_chloe", 0, 5, 5);
  }
}
