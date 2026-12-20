import type { BaseTile, MapDef } from "./types.ts";

function fillRect(
  tiles: BaseTile[][],
  x: number,
  y: number,
  w: number,
  h: number,
  t: BaseTile
): void {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      if (yy >= 0 && yy < tiles.length && xx >= 0 && xx < tiles[0].length) {
        tiles[yy][xx] = t;
      }
    }
  }
}

function createWallGrid(width: number, height: number): BaseTile[][] {
  return Array.from({ length: height }, () => Array.from({ length: width }, () => "wall" as BaseTile));
}

/**
 * 1. Bob's General Store & Family Home (Blossom Town Upper Terrace — 22x16, 3 Partitioned Rooms!)
 * - West General Store (x=1..12, y=3..14) — herringbone oak parquet, counter with Farmer Bob, produce aisles
 * - SE Family Parlor (x=14..20, y=9..14) — diagonal cedar floor, upright piano, crimson rug & sofa
 * - NE Private Kitchen & Bedroom (x=14..20, y=3..6) — separated by a real 2-row horizontal plaster partition wall!
 */
export function createBobShopMap(): MapDef {
  const width = 22;
  const height = 16;
  const tiles = createWallGrid(width, height);

  // Room 1: General Store front hall
  fillRect(tiles, 1, 3, 12, 12, "wood_parquet");
  // Room 2: SE Family Living Parlor
  fillRect(tiles, 14, 9, 7, 6, "wood_diag");
  // Room 3: NE Private Kitchen & Bedroom (partitioned by 2-row wall at y=7..8!)
  fillRect(tiles, 14, 3, 7, 4, "wood_floor");

  // Wide 3-tile timber archway between Store <-> Family Parlor (x=13, y=9..11)
  fillRect(tiles, 13, 9, 1, 3, "wood_parquet");
  // Clean 2-tile doorway between Family Parlor <-> Private Kitchen/Bedroom (x=18..19, y=7..8)
  fillRect(tiles, 18, 7, 2, 2, "wood_floor");

  // South exit doorway opening (x=6..7, y=15)
  tiles[15][6] = "wood_parquet";
  tiles[15][7] = "wood_parquet";

  const props: MapDef["props"] = [
    // ==================== ROOM 1: GENERAL STORE ====================
    { kind: "window", tx: 3, ty: 1 },
    { kind: "clock_wall", tx: 6, ty: 1, variant: 2 },
    { kind: "window", tx: 9, ty: 1 },
    { kind: "bookshelf", tx: 1, ty: 3, solid: true, solidW: 2 },
    { kind: "indoor_sign", tx: 3, ty: 3, solid: true },
    { kind: "bookshelf", tx: 10, ty: 3, solid: true, solidW: 2 },

    // Long Oak Shop Counter (Farmer Bob stands cleanly behind at (6, 5)!)
    { kind: "counter", tx: 4, ty: 6, variant: 0, solid: true, solidW: 2 },
    { kind: "counter", tx: 6, ty: 6, variant: 0, solid: true, solidW: 2 },
    { kind: "counter", tx: 8, ty: 6, variant: 0, solid: true, solidW: 2 },
    { kind: "table_item", tx: 4, ty: 6, variant: 5 }, // honey jar
    { kind: "table_item", tx: 7, ty: 6, variant: 0 }, // open seed ledger
    { kind: "table_item", tx: 9, ty: 6, variant: 2 }, // brass candle

    // Store Aisles & Native-Scale 3x3 Sage Green Rug
    { kind: "rug", tx: 6, ty: 10, variant: 2 },
    { kind: "barrel_produce", tx: 2, ty: 8, solid: true },
    { kind: "barrel_produce", tx: 2, ty: 9, solid: true },
    { kind: "keg", tx: 2, ty: 10, solid: true },
    { kind: "crate", tx: 3, ty: 8, solid: true },
    { kind: "flower_barrel", tx: 3, ty: 10, variant: 2, solid: true },
    { kind: "lamp", tx: 11, ty: 8, variant: 2, solid: true },
    { kind: "plant", tx: 1, ty: 13, variant: 0, solid: true },
    { kind: "flower_barrel", tx: 11, ty: 13, variant: 1, solid: true },
    { kind: "doormat", tx: 6, ty: 14, variant: 2 },

    // ==================== ROOM 2: SE FAMILY PARLOR ====================
    { kind: "painting", tx: 17, ty: 8 }, // hung cleanly beside the piano on the plaster partition wall!
    { kind: "piano", tx: 15, ty: 9, solid: true, solidW: 2 },
    { kind: "rug", tx: 17, ty: 11, variant: 7 },
    { kind: "sofa", tx: 15, ty: 13, solid: true, solidW: 2 },
    { kind: "lamp", tx: 14, ty: 13, variant: 0, solid: true },
    { kind: "plant", tx: 20, ty: 13, variant: 2, solid: true },

    // ==================== ROOM 3: NE KITCHEN & BEDROOM ====================
    { kind: "window", tx: 15, ty: 1 },
    { kind: "fireplace", tx: 17, ty: 2, solid: true, solidW: 2 },
    { kind: "window", tx: 19, ty: 1 },
    { kind: "stove", tx: 14, ty: 3, variant: 1, solid: true },
    { kind: "sink", tx: 15, ty: 3, variant: 0, solid: true },
    { kind: "fridge", tx: 16, ty: 3, solid: true },
    { kind: "nightstand", tx: 19, ty: 4, variant: 0, solid: true },
    { kind: "table_lamp", tx: 19, ty: 4, variant: 0 },
    { kind: "bed", tx: 20, ty: 4, variant: 2, solid: true },
    { kind: "rug_oval", tx: 16, ty: 5, variant: 7 },
  ];

  const npcs: MapDef["npcs"] = [
    {
      id: "npc_farmer_bob",
      name: "Farmer Bob",
      role: "general_store",
      textureKey: "npc_farmer_bob",
      tx: 6,
      ty: 5,
      greeting: "Welcome to Bob's General Store! Browse fresh seasonal seeds & farm goods.",
    },
  ];

  const warps: MapDef["warps"] = [
    {
      id: "exit_bob_shop",
      rect: { x: 6, y: 14, w: 2, h: 2 },
      targetZone: "town",
      targetTx: 17,
      targetTy: 10,
      targetFacing: "down",
      isDoor: true,
      doorLabel: "Exit to Town",
    },
  ];

  const interactSpots: MapDef["interactSpots"] = [
    {
      id: "shop_bob",
      kind: "npc",
      npcId: "npc_farmer_bob",
      tx: 6,
      ty: 5,
      radiusTiles: 3.1,
      label: "Talk to Farmer Bob",
    },
    {
      id: "bob_seed_almanac",
      kind: "inspect",
      tx: 1,
      ty: 3,
      radiusTiles: 2.0,
      label: "Seed Almanac",
      message: "Bob's Seed Guide: Strawberries, Blueberries, and Cranberries keep producing harvests all season!",
    },
    {
      id: "bob_notice",
      kind: "inspect",
      tx: 3,
      ty: 3,
      radiusTiles: 2.0,
      label: "Store Board",
      message: "Notice: Sell crops directly across the counter, or drop them in your Farm Shipping Bin overnight.",
    },
    {
      id: "bob_produce",
      kind: "inspect",
      tx: 2,
      ty: 8,
      radiusTiles: 2.0,
      label: "Produce Barrel",
      message: "Crisp Meadowbrook apples and valley berries—freshly sorted for Blossom Town neighbors.",
    },
    {
      id: "bob_piano",
      kind: "piano",
      tx: 15,
      ty: 9,
      radiusTiles: 2.0,
      label: "Play Piano",
      message: "You tap a warm, sunlit melody on Bob's upright parlor piano!",
    },
    {
      id: "bob_fireplace",
      kind: "fireplace",
      tx: 17,
      ty: 3,
      radiusTiles: 2.0,
      label: "Toggle Hearth",
    },
    {
      id: "bob_bed",
      kind: "inspect",
      tx: 20,
      ty: 4,
      radiusTiles: 1.9,
      label: "Bob's Bed",
      message: "That's Farmer Bob's bed! Head home to your own Farmhouse when it's time to sleep.",
    },
  ];

  return {
    id: "bob_shop",
    name: "Bob's General Store",
    width,
    height,
    isIndoor: true,
    interiorTheme: "plaster",
    tiles,
    farmableRects: [],
    animalPastureRects: {},
    buildings: [],
    bridges: [],
    props,
    npcs,
    warps,
    interactSpots,
    defaultSpawn: { tx: 6, ty: 13 },
  };
}

/**
 * 2. Jack's Forge & Ranch (Blossom Town West Blacksmith — 19x15, 3 Partitioned Rooms!)
 * - West Forge & Service Counter (x=1..10, y=3..13) — stone flagstone & slate tile, twin furnaces & anvil
 * - SE Carpenter & Ranch Study (x=12..17, y=9..13) — dark walnut planks, blueprint desk & burgundy rug
 * - NE Private Bedroom (x=12..17, y=3..6) — separated by a 2-row horizontal stone partition wall!
 */
export function createJackForgeMap(): MapDef {
  const width = 19;
  const height = 15;
  const tiles = createWallGrid(width, height);

  // Room 1: Smelting Forge Bay (flagstone) + Counter Area (clean slate tiles)
  fillRect(tiles, 1, 3, 5, 11, "stone_floor");
  fillRect(tiles, 6, 3, 5, 11, "stone_tile");
  // Room 2: SE Carpenter & Ranch Study
  fillRect(tiles, 12, 9, 6, 5, "wood_floor_dark");
  // Room 3: NE Private Bedroom (partitioned by y=7..8 wall!)
  fillRect(tiles, 12, 3, 6, 4, "wood_diag");

  // Wide 3-tile doorway from Forge -> Carpenter Study (x=11, y=9..11)
  fillRect(tiles, 11, 9, 1, 3, "stone_tile");
  // Clean 2-tile doorway from Carpenter Study -> Private Bedroom (x=15..16, y=7..8)
  fillRect(tiles, 15, 7, 2, 2, "wood_floor_dark");

  // South exit doorway opening (x=7..8, y=14)
  tiles[14][7] = "stone_tile";
  tiles[14][8] = "stone_tile";

  const props: MapDef["props"] = [
    // ==================== ROOM 1: SMELTING FORGE & COUNTER ====================
    { kind: "clock_wall", tx: 8, ty: 1, variant: 0 },
    { kind: "furnace", tx: 2, ty: 3, solid: true },
    { kind: "furnace", tx: 4, ty: 3, solid: true },
    { kind: "anvil", tx: 3, ty: 5, solid: true },
    { kind: "barrel_water", tx: 1, ty: 5, solid: true },
    { kind: "grindstone", tx: 1, ty: 7, solid: true },
    { kind: "crate", tx: 1, ty: 10, solid: true },
    { kind: "crate", tx: 2, ty: 10, solid: true },
    { kind: "barrel_water", tx: 2, ty: 11, solid: true },

    // Dark Walnut Service Counter (Blacksmith Jack stands cleanly behind at (8, 5)!)
    { kind: "counter", tx: 6, ty: 6, variant: 2, solid: true, solidW: 2 },
    { kind: "counter", tx: 8, ty: 6, variant: 2, solid: true, solidW: 2 },
    { kind: "table_item", tx: 6, ty: 6, variant: 2 }, // forge candle
    { kind: "table_item", tx: 9, ty: 6, variant: 0 }, // upgrade order ledger
    { kind: "doormat", tx: 7, ty: 13, variant: 5 },

    // ==================== ROOM 2: SE CARPENTER & RANCH STUDY ====================
    { kind: "painting", tx: 13, ty: 8 }, // hung on south-facing stone partition wall!
    { kind: "desk", tx: 12, ty: 9, variant: 1, solid: true, solidW: 2 },
    { kind: "table_item", tx: 12, ty: 9, variant: 0 }, // ranch blueprints
    { kind: "stool", tx: 12, ty: 10, solid: true },
    { kind: "rug", tx: 14, ty: 11, variant: 5 },
    { kind: "indoor_bench", tx: 15, ty: 13, solid: true, solidW: 2 },
    { kind: "lamp", tx: 17, ty: 10, variant: 3, solid: true },
    { kind: "plant", tx: 17, ty: 12, variant: 0, solid: true },

    // ==================== ROOM 3: NE PRIVATE BEDROOM ====================
    { kind: "window", tx: 13, ty: 1 },
    { kind: "window", tx: 16, ty: 1 },
    { kind: "bookshelf", tx: 12, ty: 3, solid: true, solidW: 2 },
    { kind: "wardrobe", tx: 14, ty: 3, variant: 2, solid: true, solidW: 2 },
    { kind: "nightstand", tx: 16, ty: 4, variant: 2, solid: true },
    { kind: "table_lamp", tx: 16, ty: 4, variant: 3 },
    { kind: "bed", tx: 17, ty: 4, variant: 0, solid: true },
    { kind: "rug_round", tx: 14, ty: 5, variant: 5 },
  ];

  const npcs: MapDef["npcs"] = [
    {
      id: "npc_lumberjack_jack",
      name: "Blacksmith Jack",
      role: "carpenter",
      textureKey: "npc_lumberjack_jack",
      tx: 8,
      ty: 5,
      greeting: "Step up to the forge! Bring ore for stronger tools, or adopt happy pasture animals.",
    },
  ];

  const warps: MapDef["warps"] = [
    {
      id: "exit_jack_forge",
      rect: { x: 7, y: 13, w: 2, h: 2 },
      targetZone: "town",
      targetTx: 3,
      targetTy: 12,
      targetFacing: "down",
      isDoor: true,
      doorLabel: "Exit to Town",
    },
  ];

  const interactSpots: MapDef["interactSpots"] = [
    {
      id: "shop_jack",
      kind: "npc",
      npcId: "npc_lumberjack_jack",
      tx: 8,
      ty: 5,
      radiusTiles: 3.1,
      label: "Talk to Blacksmith Jack",
    },
    {
      id: "jack_furnace",
      kind: "inspect",
      tx: 2,
      ty: 3,
      radiusTiles: 2.2,
      label: "Smelting Furnace",
      message: "The smelter glows white-hot! Copper, Iron, and Gold ores melt cleanly inside.",
    },
    {
      id: "jack_anvil",
      kind: "anvil",
      tx: 3,
      ty: 5,
      radiusTiles: 1.9,
      label: "Tap Anvil",
      message: "CLANG! Sparks dance off Jack's heavy steel anvil.",
    },
    {
      id: "jack_grindstone",
      kind: "inspect",
      tx: 1,
      ty: 7,
      radiusTiles: 1.9,
      label: "Whetstone Grindstone",
      message: "A well-worn whetstone for keeping hoes, axes, and pickaxes razor sharp.",
    },
    {
      id: "jack_desk",
      kind: "inspect",
      tx: 12,
      ty: 9,
      radiusTiles: 2.0,
      label: "Ranch Ledger",
      message: "Jack's Livestock Notes: Feed hay at the pasture trough and ring your Farm Bell to gather animals!",
    },
    {
      id: "jack_bookshelf",
      kind: "inspect",
      tx: 12,
      ty: 3,
      radiusTiles: 2.0,
      label: "Smithing Manual",
      message: "Forging Guide: Copper tools reach 2 tiles, Iron reaches 3 tiles, and Gold reaches a full 3x3 square!",
    },
    {
      id: "jack_bed",
      kind: "inspect",
      tx: 17,
      ty: 4,
      radiusTiles: 1.9,
      label: "Jack's Cot",
      message: "That's Blacksmith Jack's cot! Smells faintly of oak sawdust and forge embers.",
    },
  ];

  return {
    id: "jack_forge",
    name: "Jack's Forge & Ranch",
    width,
    height,
    isIndoor: true,
    interiorTheme: "stone",
    tiles,
    farmableRects: [],
    animalPastureRects: {},
    buildings: [],
    bridges: [],
    props,
    npcs,
    warps,
    interactSpots,
    defaultSpawn: { tx: 7, ty: 12 },
  };
}

/**
 * 3. Fin's Tackle & Harbor Cabin (Sunny Cove Beach — 18x14, Stepped 2-Room Coastal Shack!)
 * - West Harbor Tackle Shop (x=1..10, y=3..12) — dark deck planks, fish barrels, tackle counter with Fin
 * - East Captain's Hearth & Chart Room (x=12..16, y=3..10) — warmer timber planks, fireplace, sea charts & bunk!
 */
export function createFinCabinMap(): MapDef {
  const width = 18;
  const height = 14;
  const tiles = createWallGrid(width, height);

  // Room 1: Harbor Tackle Shop
  fillRect(tiles, 1, 3, 10, 10, "wood_floor_dark");
  // Room 2: Captain's Hearth & Chart Room (stepped south cutout!)
  fillRect(tiles, 12, 3, 5, 8, "wood_floor");
  fillRect(tiles, 12, 12, 6, 2, "void");

  // Open 3-tile cabin archway (x=11, y=7..9)
  fillRect(tiles, 11, 7, 1, 3, "wood_floor_dark");

  // South exit doorway opening (x=5..6, y=13)
  tiles[13][5] = "wood_floor_dark";
  tiles[13][6] = "wood_floor_dark";

  const props: MapDef["props"] = [
    // ==================== ROOM 1: HARBOR TACKLE SHOP ====================
    { kind: "window", tx: 3, ty: 1 },
    { kind: "clock_wall", tx: 6, ty: 1, variant: 1 },
    { kind: "barrel_fish", tx: 1, ty: 3, solid: true },
    { kind: "barrel_water", tx: 2, ty: 3, solid: true },
    { kind: "crate", tx: 3, ty: 3, solid: true },
    { kind: "indoor_sign", tx: 9, ty: 3, solid: true },
    { kind: "barrel_fish", tx: 1, ty: 6, solid: true },
    { kind: "barrel_water", tx: 1, ty: 7, solid: true },
    { kind: "crate", tx: 2, ty: 11, solid: true },

    // Dark Timber Tackle Counter (Fisherman Fin stands cleanly behind at (6, 5)!)
    { kind: "counter", tx: 4, ty: 6, variant: 2, solid: true, solidW: 2 },
    { kind: "counter", tx: 6, ty: 6, variant: 2, solid: true, solidW: 2 },
    { kind: "table_item", tx: 4, ty: 6, variant: 3 }, // hot tea mug
    { kind: "table_item", tx: 7, ty: 6, variant: 0 }, // tide logbook

    // Crisp 3x3 Ocean-Blue & Gold Rug + Teal Lamp
    { kind: "rug", tx: 6, ty: 9, variant: 6 },
    { kind: "lamp", tx: 10, ty: 5, variant: 1, solid: true },
    { kind: "doormat", tx: 5, ty: 12, variant: 6 },

    // ==================== ROOM 2: CAPTAIN'S QUARTERS ====================
    { kind: "window", tx: 12, ty: 1 },
    { kind: "fireplace", tx: 13, ty: 2, solid: true, solidW: 2 },
    { kind: "painting", tx: 16, ty: 1 },
    { kind: "bookshelf", tx: 15, ty: 3, solid: true, solidW: 2 },
    { kind: "table", tx: 13, ty: 6, solid: true, solidW: 2 },
    { kind: "table_item", tx: 13, ty: 6, variant: 2 }, // brass candle
    { kind: "table_item", tx: 14, ty: 6, variant: 0 }, // sea chart
    { kind: "chair", tx: 12, ty: 6, variant: 0, solid: true },
    { kind: "rug_round", tx: 13, ty: 8, variant: 6 },
    { kind: "nightstand", tx: 15, ty: 9, variant: 2, solid: true },
    { kind: "table_lamp", tx: 15, ty: 9, variant: 1 },
    { kind: "bed", tx: 16, ty: 9, variant: 1, solid: true },
    { kind: "plant", tx: 12, ty: 10, variant: 2, solid: true },
  ];

  const npcs: MapDef["npcs"] = [
    {
      id: "npc_fisherman_fin",
      name: "Fisherman Fin",
      role: "fisherman",
      textureKey: "npc_fisherman_fin",
      tx: 6,
      ty: 5,
      greeting: "Ahoy! Step out of the sea breeze—I pay +10% extra for every fresh fish!",
    },
  ];

  const warps: MapDef["warps"] = [
    {
      id: "exit_fin_cabin",
      rect: { x: 5, y: 12, w: 2, h: 2 },
      targetZone: "beach",
      targetTx: 25,
      targetTy: 10,
      targetFacing: "down",
      isDoor: true,
      doorLabel: "Exit to Beach",
    },
  ];

  const interactSpots: MapDef["interactSpots"] = [
    {
      id: "shop_fin",
      kind: "npc",
      npcId: "npc_fisherman_fin",
      tx: 6,
      ty: 5,
      radiusTiles: 3.1,
      label: "Talk to Fisherman Fin",
    },
    {
      id: "fin_barrels",
      kind: "inspect",
      tx: 1,
      ty: 6,
      radiusTiles: 2.0,
      label: "Catch Barrel",
      message: "Briny barrels packed with sea kelp, bait hooks, and fresh Sunny Cove trout!",
    },
    {
      id: "fin_almanac",
      kind: "inspect",
      tx: 15,
      ty: 3,
      radiusTiles: 2.0,
      label: "Sea Almanac",
      message: "Harbor Log: Rainy days bring rare river and ocean fish closer to the surface!",
    },
    {
      id: "fin_fireplace",
      kind: "fireplace",
      tx: 13,
      ty: 3,
      radiusTiles: 2.0,
      label: "Toggle Hearth",
    },
    {
      id: "fin_bunk",
      kind: "inspect",
      tx: 16,
      ty: 9,
      radiusTiles: 1.9,
      label: "Fin's Bunk",
      message: "A tidy sailor's bunk with a wool blanket that smells of sea salt.",
    },
  ];

  return {
    id: "fin_cabin",
    name: "Fin's Tackle Cabin",
    width,
    height,
    isIndoor: true,
    interiorTheme: "wood",
    tiles,
    farmableRects: [],
    animalPastureRects: {},
    buildings: [],
    bridges: [],
    props,
    npcs,
    warps,
    interactSpots,
    defaultSpawn: { tx: 5, ty: 11 },
  };
}

/**
 * 4. Chloe's Bakery & Cottage (Blossom Town East Blue Cottage — 20x15, Stepped 2-Wing Bakery & Home!)
 * - West Bakery Kitchen & Cafe Parlor (x=1..12, y=3..13) — warm brick wall, diamond kitchen tile, birch counter & rose seating
 * - East Private Cottage Bedroom & Music Alcove (x=14..18, y=3..11) — warm diagonal cedar, recipe shelf, bed & acoustic guitar!
 */
export function createChloeCottageMap(): MapDef {
  const width = 20;
  const height = 15;
  const tiles = createWallGrid(width, height);

  // Room 1: Bakery Kitchen (y=3..6) + Cafe Parlor (y=7..13)
  fillRect(tiles, 1, 3, 12, 4, "tile_checker");
  fillRect(tiles, 2, 3, 2, 2, "tile_red"); // cozy brick hearth apron under twin baking ovens!
  fillRect(tiles, 1, 7, 12, 7, "wood_floor");
  // Room 2: East Private Bedroom & Music Alcove (stepped south cutout!)
  fillRect(tiles, 14, 3, 5, 9, "wood_diag");
  fillRect(tiles, 14, 13, 6, 2, "void");

  // Open 3-tile cottage archway (x=13, y=8..10)
  fillRect(tiles, 13, 8, 1, 3, "wood_floor");

  // South exit doorway opening (x=6..7, y=14)
  tiles[14][6] = "wood_floor";
  tiles[14][7] = "wood_floor";

  const props: MapDef["props"] = [
    // ==================== ROOM 1: BAKERY KITCHEN & CAFE ====================
    { kind: "window", tx: 3, ty: 1 },
    { kind: "pot_rack", tx: 5, ty: 1 },
    { kind: "clock_wall", tx: 7, ty: 1, variant: 0 },
    { kind: "pot_rack", tx: 9, ty: 1 },
    { kind: "window", tx: 11, ty: 1 },

    // North Bakery Line (clean brick & tile behind Chef Chloe at x=6..8!)
    { kind: "fridge", tx: 1, ty: 3, solid: true },
    { kind: "stove", tx: 2, ty: 3, variant: 0, solid: true },
    { kind: "stove", tx: 3, ty: 3, variant: 0, solid: true },
    { kind: "sink", tx: 4, ty: 3, variant: 2, solid: true },
    { kind: "keg", tx: 10, ty: 3, solid: true },
    { kind: "barrel_produce", tx: 11, ty: 3, solid: true },

    // Birch Bakery Display Counter (Chef Chloe stands cleanly centered at (7, 5)!)
    { kind: "counter", tx: 4, ty: 6, variant: 1, solid: true, solidW: 2 },
    { kind: "counter", tx: 6, ty: 6, variant: 1, solid: true, solidW: 2 },
    { kind: "counter", tx: 8, ty: 6, variant: 1, solid: true, solidW: 2 },
    { kind: "table_item", tx: 4, ty: 6, variant: 4 }, // berry jam
    { kind: "table_item", tx: 6, ty: 6, variant: 5 }, // wild honey
    { kind: "table_item", tx: 9, ty: 6, variant: 1 }, // spiced cider pot
    { kind: "lamp", tx: 11, ty: 5, variant: 3, solid: true },

    // Cafe Parlor Seating + Native 3x3 Soft Rose Rug
    { kind: "rug", tx: 6, ty: 10, variant: 3 },
    { kind: "table", tx: 2, ty: 9, solid: true, solidW: 2 },
    { kind: "table_item", tx: 2, ty: 9, variant: 3 },
    { kind: "table_item", tx: 3, ty: 9, variant: 2 },
    { kind: "chair", tx: 1, ty: 9, variant: 0, solid: true },
    { kind: "chair", tx: 4, ty: 9, variant: 1, solid: true },
    { kind: "table", tx: 10, ty: 9, solid: true, solidW: 2 },
    { kind: "table_item", tx: 11, ty: 9, variant: 4 },
    { kind: "chair", tx: 9, ty: 9, variant: 0, solid: true },
    { kind: "chair", tx: 12, ty: 9, variant: 1, solid: true },
    { kind: "flower_barrel", tx: 1, ty: 12, variant: 3, solid: true },
    { kind: "flower_barrel", tx: 12, ty: 12, variant: 2, solid: true },
    { kind: "doormat", tx: 6, ty: 13, variant: 3 },

    // ==================== ROOM 2: PRIVATE COTTAGE BEDROOM ====================
    { kind: "painting", tx: 15, ty: 1 },
    { kind: "window", tx: 17, ty: 1 },
    { kind: "bookshelf", tx: 14, ty: 3, solid: true, solidW: 2 },
    { kind: "wardrobe", tx: 17, ty: 3, variant: 1, solid: true, solidW: 2 },
    { kind: "nightstand", tx: 17, ty: 6, variant: 1, solid: true },
    { kind: "table_lamp", tx: 17, ty: 6, variant: 3 },
    { kind: "bed", tx: 18, ty: 6, variant: 3, solid: true },
    { kind: "rug_round", tx: 15, ty: 8, variant: 3 },
    { kind: "guitar", tx: 18, ty: 10, solid: true },
    { kind: "lamp", tx: 14, ty: 11, variant: 3, solid: true },
    { kind: "plant", tx: 17, ty: 11, variant: 1, solid: true },
  ];

  const npcs: MapDef["npcs"] = [
    {
      id: "npc_chef_chloe",
      name: "Chef Chloe",
      role: "bakery",
      textureKey: "npc_chef_chloe",
      tx: 7,
      ty: 5,
      greeting: "Fresh from the oven! Grab homemade meals to keep your energy full on the farm.",
    },
  ];

  const warps: MapDef["warps"] = [
    {
      id: "exit_chloe_cottage",
      rect: { x: 6, y: 13, w: 2, h: 2 },
      targetZone: "town",
      targetTx: 37,
      targetTy: 13,
      targetFacing: "down",
      isDoor: true,
      doorLabel: "Exit to Town",
    },
  ];

  const interactSpots: MapDef["interactSpots"] = [
    {
      id: "shop_chloe",
      kind: "npc",
      npcId: "npc_chef_chloe",
      tx: 7,
      ty: 5,
      radiusTiles: 3.1,
      label: "Talk to Chef Chloe",
    },
    {
      id: "chloe_oven",
      kind: "inspect",
      tx: 2,
      ty: 3,
      radiusTiles: 2.0,
      label: "Baking Oven",
      message: "Mmm! The warm scent of honey biscuits, roasted apples, and melted cheese fills the room.",
    },
    {
      id: "chloe_recipes",
      kind: "inspect",
      tx: 14,
      ty: 3,
      radiusTiles: 2.0,
      label: "Recipe Book",
      message: "Chloe's Note: Eat homemade food right from your hotbar or Backpack (E) whenever your energy runs low!",
    },
    {
      id: "chloe_cider",
      kind: "inspect",
      tx: 10,
      ty: 3,
      radiusTiles: 2.0,
      label: "Cider Keg",
      message: "A seasoned oak barrel slowly steeping Meadowbrook apples with cinnamon and wild honey.",
    },
    {
      id: "chloe_guitar",
      kind: "guitar",
      tx: 18,
      ty: 10,
      radiusTiles: 1.9,
      label: "Strum Guitar",
      message: "You strum a gentle acoustic chord—it rings warmly through Chloe's cottage!",
    },
    {
      id: "chloe_bed",
      kind: "inspect",
      tx: 18,
      ty: 6,
      radiusTiles: 1.9,
      label: "Chloe's Bed",
      message: "A cozy quilt dusted with the faint aroma of cinnamon and vanilla.",
    },
  ];

  return {
    id: "chloe_cottage",
    name: "Chloe's Bakery",
    width,
    height,
    isIndoor: true,
    interiorTheme: "brick",
    tiles,
    farmableRects: [],
    animalPastureRects: {},
    buildings: [],
    bridges: [],
    props,
    npcs,
    warps,
    interactSpots,
    defaultSpawn: { tx: 6, ty: 12 },
  };
}

/**
 * 5. Blossom Library & Music Conservatory (Blossom Town SW Stone Cottage — 19x14, Stepped 2-Room Hall!)
 * - West Main Reading Hall (x=1..11, y=3..12) — warm parquet, crimson hearth apron, bookshelves & study desks
 * - East Music Conservatory & Archives (x=13..17, y=3..10) — diagonal cedar, upright piano, acoustic guitar & rare tomes!
 */
export function createVillageStudyMap(): MapDef {
  const width = 19;
  const height = 14;
  const tiles = createWallGrid(width, height);

  // Room 1: Main Reading Hall
  fillRect(tiles, 1, 3, 11, 10, "wood_parquet");
  fillRect(tiles, 5, 3, 3, 2, "tile_red"); // crimson hearth apron
  // Room 2: East Music Conservatory & Archives (stepped south cutout!)
  fillRect(tiles, 13, 3, 5, 8, "wood_diag");
  fillRect(tiles, 13, 12, 6, 2, "void");

  // Open 3-tile library archway (x=12, y=7..9)
  fillRect(tiles, 12, 7, 1, 3, "wood_parquet");

  // South exit doorway opening (x=5..6, y=13)
  tiles[13][5] = "wood_parquet";
  tiles[13][6] = "wood_parquet";

  const props: MapDef["props"] = [
    // ==================== ROOM 1: MAIN READING HALL ====================
    { kind: "window", tx: 3, ty: 1 },
    { kind: "fireplace", tx: 5, ty: 2, solid: true, solidW: 2 },
    { kind: "painting", tx: 8, ty: 1 },
    { kind: "window", tx: 11, ty: 1 },

    { kind: "bookshelf", tx: 1, ty: 3, solid: true, solidW: 2 },
    { kind: "clock_tall", tx: 4, ty: 3, solid: true },
    { kind: "bookshelf", tx: 8, ty: 3, solid: true, solidW: 2 },
    { kind: "cabinet", tx: 10, ty: 3, variant: 0, solid: true },

    { kind: "rug", tx: 6, ty: 8, variant: 4 },
    { kind: "desk", tx: 2, ty: 7, variant: 1, solid: true, solidW: 2 },
    { kind: "table_item", tx: 2, ty: 7, variant: 0 }, // open chronicle
    { kind: "table_item", tx: 3, ty: 7, variant: 2 }, // brass candle
    { kind: "stool", tx: 2, ty: 8, solid: true },
    { kind: "desk", tx: 9, ty: 7, variant: 0, solid: true, solidW: 2 },
    { kind: "table_item", tx: 9, ty: 7, variant: 2 }, // reading candle
    { kind: "stool", tx: 10, ty: 8, solid: true },
    { kind: "lamp", tx: 1, ty: 10, variant: 2, solid: true },
    { kind: "plant", tx: 1, ty: 11, variant: 0, solid: true },
    { kind: "indoor_bench", tx: 8, ty: 11, solid: true, solidW: 2 },
    { kind: "doormat", tx: 5, ty: 12, variant: 4 },

    // ==================== ROOM 2: MUSIC CONSERVATORY & ARCHIVES ====================
    { kind: "window", tx: 15, ty: 1 },
    { kind: "bookshelf", tx: 13, ty: 3, solid: true, solidW: 2 },
    { kind: "cabinet", tx: 17, ty: 3, variant: 0, solid: true },
    { kind: "piano", tx: 14, ty: 6, solid: true, solidW: 2 },
    { kind: "guitar", tx: 17, ty: 6, solid: true },
    { kind: "rug_round", tx: 15, ty: 8, variant: 4 },
    { kind: "indoor_bench", tx: 14, ty: 10, solid: true, solidW: 2 },
    { kind: "lamp", tx: 13, ty: 10, variant: 0, solid: true },
    { kind: "plant", tx: 17, ty: 10, variant: 2, solid: true },
  ];

  const warps: MapDef["warps"] = [
    {
      id: "exit_village_study",
      rect: { x: 5, y: 12, w: 2, h: 2 },
      targetZone: "town",
      targetTx: 5,
      targetTy: 30,
      targetFacing: "down",
      isDoor: true,
      doorLabel: "Exit to Town",
    },
  ];

  const interactSpots: MapDef["interactSpots"] = [
    {
      id: "study_farming",
      kind: "inspect",
      tx: 1,
      ty: 3,
      radiusTiles: 2.0,
      label: "Farming Guide",
      message: "Valley Guide Vol. I: Plant Pumpkins in Autumn and Melons in Summer for top Shipping Bin profits!",
    },
    {
      id: "study_clock",
      kind: "clock",
      tx: 4,
      ty: 3,
      radiusTiles: 1.9,
      label: "Grandfather Clock",
    },
    {
      id: "study_fireplace",
      kind: "fireplace",
      tx: 5,
      ty: 3,
      radiusTiles: 2.0,
      label: "Toggle Hearth",
    },
    {
      id: "study_fishing",
      kind: "inspect",
      tx: 8,
      ty: 3,
      radiusTiles: 2.0,
      label: "Fishing Tome",
      message: "Angler's Compendium: Pond, Blossom River, and Sunny Cove Ocean each shelter unique seasonal fish.",
    },
    {
      id: "study_history",
      kind: "inspect",
      tx: 13,
      ty: 3,
      radiusTiles: 2.0,
      label: "Valley History",
      message: "Chronicles of Meadowbrook: Founded by farmers, smiths, bakers, and sailors who built this cozy valley together.",
    },
    {
      id: "study_piano",
      kind: "piano",
      tx: 14,
      ty: 6,
      radiusTiles: 2.0,
      label: "Play Piano",
      message: "Clear piano notes echo softly through the conservatory!",
    },
    {
      id: "study_guitar",
      kind: "guitar",
      tx: 17,
      ty: 6,
      radiusTiles: 1.9,
      label: "Strum Guitar",
      message: "A gentle folk chord drifts across the warm study room.",
    },
  ];

  return {
    id: "village_study",
    name: "Blossom Library",
    width,
    height,
    isIndoor: true,
    interiorTheme: "plaster",
    tiles,
    farmableRects: [],
    animalPastureRects: {},
    buildings: [],
    bridges: [],
    props,
    npcs: [],
    warps,
    interactSpots,
    defaultSpawn: { tx: 5, ty: 11 },
  };
}
