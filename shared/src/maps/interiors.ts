import type { BaseTile, MapDef } from "./types.ts";

function makeInteriorShell(
  width: number,
  height: number,
  floor: BaseTile,
  exitX: number
): BaseTile[][] {
  const tiles: BaseTile[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => floor)
  );
  for (let x = 0; x < width; x++) {
    tiles[0][x] = "wall";
    tiles[1][x] = "wall";
    tiles[2][x] = "wall";
    tiles[height - 1][x] = "wall";
  }
  for (let y = 0; y < height; y++) {
    tiles[y][0] = "wall";
    tiles[y][width - 1] = "wall";
  }
  tiles[height - 1][exitX] = floor;
  tiles[height - 1][exitX + 1] = floor;
  return tiles;
}

/**
 * 1. Bob's General Store & Family Home (Blossom Town Upper Terrace)
 * Inspired by Pierre's General Store: bright plaster shopfront + connected cozy living quarters!
 */
export function createBobShopMap(): MapDef {
  const width = 20;
  const height = 15;
  const tiles = makeInteriorShell(width, height, "wood_floor", 8);

  // Dark walnut planks in Bob's East Family Quarters (x=13..18)
  for (let y = 3; y <= 13; y++) {
    for (let x = 13; x <= 18; x++) {
      tiles[y][x] = "wood_floor_dark";
    }
  }
  // Architectural interior divider wall at x=12 with a generous 3-tile open archway (y=8..10)!
  for (let y = 3; y <= 7; y++) tiles[y][12] = "wall";
  for (let y = 11; y <= 13; y++) tiles[y][12] = "wall";

  const props: MapDef["props"] = [
    // North Wall windows, wall clock, painting & family hearth
    { kind: "window", tx: 4, ty: 1 },
    { kind: "clock_wall", tx: 7, ty: 1, variant: 2 },
    { kind: "window", tx: 9, ty: 1 },
    { kind: "fireplace", tx: 14, ty: 2, solid: true, solidW: 2 },
    { kind: "painting", tx: 17, ty: 1 },

    // Shopfront back wall stock & shelves
    { kind: "plant", tx: 1, ty: 3, variant: 1, solid: true },
    { kind: "bookshelf", tx: 2, ty: 3, solid: true, solidW: 2 },
    { kind: "indoor_sign", tx: 5, ty: 3, solid: true },
    { kind: "crate", tx: 7, ty: 3, solid: true },
    { kind: "keg", tx: 8, ty: 3, solid: true },
    { kind: "bookshelf", tx: 10, ty: 3, solid: true, solidW: 2 },

    // Long Oak Shop Counter (Farmer Bob stands behind at (6, 5)!)
    { kind: "counter", tx: 4, ty: 6, variant: 0, solid: true, solidW: 2 },
    { kind: "counter", tx: 6, ty: 6, variant: 0, solid: true, solidW: 2 },
    { kind: "counter", tx: 8, ty: 6, variant: 0, solid: true, solidW: 2 },
    { kind: "table_item", tx: 4, ty: 6, variant: 5 }, // honey jar on counter
    { kind: "table_item", tx: 7, ty: 6, variant: 0 }, // open seed ledger
    { kind: "table_item", tx: 9, ty: 6, variant: 2 }, // brass candle

    // Shop Floor displays, barrels, sage rug & floor lamp
    { kind: "rug", tx: 5, ty: 8, variant: 2 },
    { kind: "barrel_produce", tx: 2, ty: 8, solid: true },
    { kind: "barrel_produce", tx: 2, ty: 9, solid: true },
    { kind: "keg", tx: 2, ty: 10, solid: true },
    { kind: "crate", tx: 3, ty: 8, solid: true },
    { kind: "flower_barrel", tx: 3, ty: 10, variant: 2, solid: true },
    { kind: "lamp", tx: 10, ty: 9, variant: 2, solid: true },
    { kind: "plant", tx: 1, ty: 12, variant: 0, solid: true },
    { kind: "flower_barrel", tx: 11, ty: 12, variant: 1, solid: true },

    // Bob's East Family Quarters (piano, sofa, kitchen nook, cozy bed!)
    { kind: "stove", tx: 13, ty: 3, variant: 1, solid: true },
    { kind: "sink", tx: 16, ty: 3, variant: 0, solid: true },
    { kind: "fridge", tx: 18, ty: 3, solid: true },
    { kind: "rug", tx: 14, ty: 6, variant: 7 },
    { kind: "piano", tx: 15, ty: 5, solid: true, solidW: 2 },
    { kind: "sofa", tx: 14, ty: 8, solid: true, solidW: 2 },
    { kind: "bed", tx: 17, ty: 11, variant: 2, solid: true },
    { kind: "lamp", tx: 13, ty: 12, variant: 0, solid: true },
    { kind: "plant", tx: 18, ty: 12, variant: 2, solid: true },

    // Welcome mat
    { kind: "doormat", tx: 8, ty: 13, variant: 2 },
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
      rect: { x: 8, y: 13, w: 2, h: 2 },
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
      label: "Farmer Bob",
    },
    {
      id: "bob_seed_almanac",
      kind: "inspect",
      tx: 2,
      ty: 3,
      radiusTiles: 2.0,
      label: "Seed Almanac",
      message: "Bob's Seed Guide: Strawberries, Blueberries, and Cranberries keep producing harvests all season!",
    },
    {
      id: "bob_notice",
      kind: "inspect",
      tx: 5,
      ty: 3,
      radiusTiles: 2.0,
      label: "Store Notice",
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
      ty: 5,
      radiusTiles: 2.0,
      label: "Play Piano",
      message: "You tap a warm, sunlit melody on Bob's upright parlor piano!",
    },
    {
      id: "bob_fireplace",
      kind: "fireplace",
      tx: 14,
      ty: 3,
      radiusTiles: 2.0,
      label: "Toggle Hearth",
    },
    {
      id: "bob_bed",
      kind: "inspect",
      tx: 17,
      ty: 11,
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
    defaultSpawn: { tx: 9, ty: 12 },
  };
}

/**
 * 2. Jack's Forge & Ranch (Blossom Town West Blacksmith)
 * Inspired by Clint's Blacksmith & Robin's Workshop: stone walls, slate floor, roaring furnaces & anvil!
 */
export function createJackForgeMap(): MapDef {
  const width = 17;
  const height = 14;
  const tiles = makeInteriorShell(width, height, "stone_floor", 7);

  // Warm dark hardwood floor in Jack's East Carpenter & Ranch Study (x=11..15)
  for (let y = 3; y <= 12; y++) {
    for (let x = 11; x <= 15; x++) {
      tiles[y][x] = "wood_floor_dark";
    }
  }

  const props: MapDef["props"] = [
    // North wall clock, windows & framed painting
    { kind: "clock_wall", tx: 9, ty: 1, variant: 0 },
    { kind: "window", tx: 12, ty: 1 },
    { kind: "painting", tx: 13, ty: 1 },
    { kind: "window", tx: 14, ty: 1 },

    // West Forge Bay: twin glowing Furnaces, gleaming Anvil, quench barrels & grindstone!
    { kind: "furnace", tx: 2, ty: 3, solid: true },
    { kind: "furnace", tx: 4, ty: 3, solid: true },
    { kind: "anvil", tx: 3, ty: 5, solid: true },
    { kind: "barrel_water", tx: 1, ty: 5, solid: true },
    { kind: "grindstone", tx: 1, ty: 7, solid: true },
    { kind: "crate", tx: 2, ty: 9, solid: true },
    { kind: "crate", tx: 1, ty: 10, solid: true },
    { kind: "barrel_water", tx: 2, ty: 10, solid: true },
    { kind: "indoor_sign", tx: 6, ty: 3, solid: true },

    // Dark Walnut Tool & Ranch Counter (Blacksmith Jack stands behind at (8, 5)!)
    { kind: "counter", tx: 6, ty: 6, variant: 2, solid: true, solidW: 2 },
    { kind: "counter", tx: 8, ty: 6, variant: 2, solid: true, solidW: 2 },
    { kind: "table_item", tx: 6, ty: 6, variant: 2 }, // forge candle
    { kind: "table_item", tx: 9, ty: 6, variant: 0 }, // upgrade order book

    // East Carpenter & Livestock Study Nook
    { kind: "rug", tx: 11, ty: 6, variant: 5 },
    { kind: "desk", tx: 12, ty: 3, variant: 1, solid: true, solidW: 2 },
    { kind: "table_item", tx: 12, ty: 3, variant: 0 }, // ranch blueprints
    { kind: "bookshelf", tx: 14, ty: 3, solid: true, solidW: 2 },
    { kind: "lamp", tx: 11, ty: 5, variant: 3, solid: true },
    { kind: "bed", tx: 14, ty: 9, variant: 0, solid: true },
    { kind: "indoor_bench", tx: 12, ty: 11, solid: true, solidW: 2 },
    { kind: "plant", tx: 15, ty: 11, variant: 0, solid: true },

    // Welcome mat
    { kind: "doormat", tx: 7, ty: 12, variant: 5 },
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
      rect: { x: 7, y: 12, w: 2, h: 2 },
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
      label: "Blacksmith Jack",
    },
    {
      id: "jack_furnace",
      kind: "inspect",
      tx: 2,
      ty: 3,
      radiusTiles: 2.2,
      label: "Inspect Furnace",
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
      label: "Grindstone",
      message: "A well-worn whetstone for keeping hoes, axes, and pickaxes razor sharp.",
    },
    {
      id: "jack_desk",
      kind: "inspect",
      tx: 12,
      ty: 3,
      radiusTiles: 2.0,
      label: "Ranch Ledger",
      message: "Jack's Livestock Notes: Feed hay at the pasture trough and ring your Farm Bell to gather animals!",
    },
    {
      id: "jack_bed",
      kind: "inspect",
      tx: 14,
      ty: 9,
      radiusTiles: 1.9,
      label: "Jack's Bed",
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
    defaultSpawn: { tx: 8, ty: 11 },
  };
}

/**
 * 3. Fin's Tackle & Harbor Shop (Sunny Cove Beach)
 * Inspired by Willy's Fish Shop on the Pier: weathered timber planks, ocean-blue rugs & catch barrels!
 */
export function createFinCabinMap(): MapDef {
  const width = 15;
  const height = 13;
  const tiles = makeInteriorShell(width, height, "wood_floor_dark", 6);

  const props: MapDef["props"] = [
    // North wall sea windows, ocean-blue clock, painting & cozy cabin fireplace
    { kind: "window", tx: 3, ty: 1 },
    { kind: "clock_wall", tx: 7, ty: 1, variant: 1 },
    { kind: "painting", tx: 9, ty: 1 },
    { kind: "fireplace", tx: 11, ty: 2, solid: true, solidW: 2 },

    // Harbor gear, live-well barrels & tide chart
    { kind: "barrel_fish", tx: 1, ty: 3, solid: true },
    { kind: "barrel_water", tx: 2, ty: 3, solid: true },
    { kind: "crate", tx: 3, ty: 3, solid: true },
    { kind: "indoor_sign", tx: 5, ty: 3, solid: true },
    { kind: "bookshelf", tx: 8, ty: 3, solid: true, solidW: 2 },
    { kind: "barrel_fish", tx: 1, ty: 6, solid: true },
    { kind: "barrel_water", tx: 1, ty: 7, solid: true },
    { kind: "crate", tx: 2, ty: 10, solid: true },

    // Dark Harbor Tackle Counter (Fisherman Fin stands behind at (6, 5)!)
    { kind: "counter", tx: 4, ty: 6, variant: 2, solid: true, solidW: 2 },
    { kind: "counter", tx: 6, ty: 6, variant: 2, solid: true, solidW: 2 },
    { kind: "table_item", tx: 4, ty: 6, variant: 3 }, // hot tea mug
    { kind: "table_item", tx: 7, ty: 6, variant: 0 }, // harbor tide logbook

    // Cozy Coastal Living Nook
    { kind: "rug", tx: 5, ty: 7, variant: 6 },
    { kind: "lamp", tx: 10, ty: 5, variant: 1, solid: true },
    { kind: "table", tx: 11, ty: 6, solid: true, solidW: 2 },
    { kind: "table_item", tx: 11, ty: 6, variant: 2 }, // brass candle
    { kind: "chair", tx: 10, ty: 6, variant: 0, solid: true },
    { kind: "bed", tx: 13, ty: 9, variant: 1, solid: true },
    { kind: "plant", tx: 12, ty: 10, variant: 2, solid: true },

    // Ocean blue & gold welcome mat
    { kind: "doormat", tx: 6, ty: 11, variant: 6 },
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
      rect: { x: 6, y: 11, w: 2, h: 2 },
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
      label: "Fisherman Fin",
    },
    {
      id: "fin_barrels",
      kind: "inspect",
      tx: 1,
      ty: 6,
      radiusTiles: 2.0,
      label: "Inspect Catch",
      message: "Briny barrels packed with sea kelp, bait hooks, and fresh Sunny Cove trout!",
    },
    {
      id: "fin_almanac",
      kind: "inspect",
      tx: 8,
      ty: 3,
      radiusTiles: 2.0,
      label: "Tide Chart",
      message: "Harbor Log: Rainy days bring rare river and ocean fish closer to the surface!",
    },
    {
      id: "fin_fireplace",
      kind: "fireplace",
      tx: 11,
      ty: 3,
      radiusTiles: 2.0,
      label: "Toggle Hearth",
    },
    {
      id: "fin_bunk",
      kind: "inspect",
      tx: 13,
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
    defaultSpawn: { tx: 7, ty: 10 },
  };
}

/**
 * 4. Chloe's Bakery & Kitchen (Blossom Town East Blue Cottage across the stone river bridge)
 * Cozy brick-walled village bakery selling homemade energy foods!
 */
export function createChloeCottageMap(): MapDef {
  const width = 16;
  const height = 14;
  const tiles = makeInteriorShell(width, height, "wood_floor", 7);

  // Classic checkered kitchen floor behind the bakery counter (y=3..6)
  for (let y = 3; y <= 6; y++) {
    for (let x = 1; x <= 14; x++) {
      tiles[y][x] = "tile_checker";
    }
  }

  const props: MapDef["props"] = [
    // Warm brick north wall: windows, hanging copper pans, bakery clock & art!
    { kind: "window", tx: 3, ty: 1 },
    { kind: "pot_rack", tx: 6, ty: 1 },
    { kind: "clock_wall", tx: 8, ty: 1, variant: 0 },
    { kind: "pot_rack", tx: 10, ty: 1 },
    { kind: "window", tx: 12, ty: 1 },
    { kind: "painting", tx: 14, ty: 1 },

    // North Bakery Kitchen line: fridge, twin glowing baking ovens, rose sink, cider keg & cookbook shelf!
    { kind: "fridge", tx: 1, ty: 3, solid: true },
    { kind: "stove", tx: 2, ty: 3, variant: 0, solid: true },
    { kind: "stove", tx: 3, ty: 3, variant: 0, solid: true },
    { kind: "sink", tx: 4, ty: 3, variant: 2, solid: true },
    { kind: "keg", tx: 10, ty: 3, solid: true },
    { kind: "barrel_produce", tx: 11, ty: 3, solid: true },
    { kind: "bookshelf", tx: 13, ty: 3, solid: true, solidW: 2 },

    // Birch Bakery Display Counter (Chef Chloe stands behind at (6, 5)!)
    { kind: "counter", tx: 4, ty: 6, variant: 1, solid: true, solidW: 2 },
    { kind: "counter", tx: 6, ty: 6, variant: 1, solid: true, solidW: 2 },
    { kind: "counter", tx: 8, ty: 6, variant: 1, solid: true, solidW: 2 },
    { kind: "table_item", tx: 4, ty: 6, variant: 4 }, // berry jam jar
    { kind: "table_item", tx: 7, ty: 6, variant: 5 }, // wild honey jar
    { kind: "table_item", tx: 9, ty: 6, variant: 1 }, // warm spiced cider pot

    // Cozy Village Cafe Seating Lounge (rose rug, two cafe tables, acoustic guitar & flowers!)
    { kind: "rug", tx: 6, ty: 8, variant: 3 },
    { kind: "lamp", tx: 10, ty: 5, variant: 3, solid: true },
    { kind: "table", tx: 2, ty: 9, solid: true, solidW: 2 },
    { kind: "table_item", tx: 2, ty: 9, variant: 3 },
    { kind: "table_item", tx: 3, ty: 9, variant: 2 },
    { kind: "chair", tx: 1, ty: 9, variant: 0, solid: true },
    { kind: "chair", tx: 4, ty: 9, variant: 1, solid: true },
    { kind: "table", tx: 11, ty: 9, solid: true, solidW: 2 },
    { kind: "table_item", tx: 12, ty: 9, variant: 4 },
    { kind: "chair", tx: 10, ty: 9, variant: 0, solid: true },
    { kind: "chair", tx: 13, ty: 9, variant: 1, solid: true },
    { kind: "guitar", tx: 14, ty: 7, solid: true },
    { kind: "flower_barrel", tx: 1, ty: 11, variant: 3, solid: true },
    { kind: "plant", tx: 14, ty: 11, variant: 1, solid: true },

    // Rose welcome mat
    { kind: "doormat", tx: 7, ty: 12, variant: 3 },
  ];

  const npcs: MapDef["npcs"] = [
    {
      id: "npc_chef_chloe",
      name: "Chef Chloe",
      role: "bakery",
      textureKey: "npc_chef_chloe",
      tx: 6,
      ty: 5,
      greeting: "Fresh from the oven! Grab homemade meals to keep your energy full on the farm.",
    },
  ];

  const warps: MapDef["warps"] = [
    {
      id: "exit_chloe_cottage",
      rect: { x: 7, y: 12, w: 2, h: 2 },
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
      tx: 6,
      ty: 5,
      radiusTiles: 3.1,
      label: "Chef Chloe",
    },
    {
      id: "chloe_oven",
      kind: "inspect",
      tx: 2,
      ty: 3,
      radiusTiles: 2.0,
      label: "Smell Oven",
      message: "Mmm! The warm scent of honey biscuits, roasted apples, and melted cheese fills the room.",
    },
    {
      id: "chloe_recipes",
      kind: "inspect",
      tx: 13,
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
      tx: 14,
      ty: 7,
      radiusTiles: 1.9,
      label: "Strum Guitar",
      message: "You strum a gentle acoustic chord—it rings warmly through Chloe's kitchen!",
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
    defaultSpawn: { tx: 7, ty: 11 },
  };
}

/**
 * 5. Blossom Library & Study (Blossom Town SW Stone Cottage)
 * Cozy public study & music parlor with readable valley lore, grandfather clock, piano & guitar!
 */
export function createVillageStudyMap(): MapDef {
  const width = 15;
  const height = 13;
  const tiles = makeInteriorShell(width, height, "wood_floor_dark", 6);

  // Warm crimson hearth tile apron right in front of the fireplace (x=6..8, y=3..4)
  for (let y = 3; y <= 4; y++) {
    for (let x = 6; x <= 8; x++) {
      tiles[y][x] = "tile_red";
    }
  }

  const props: MapDef["props"] = [
    // North wall hearth, sunlit windows & painting
    { kind: "window", tx: 3, ty: 1 },
    { kind: "fireplace", tx: 6, ty: 2, solid: true, solidW: 2 },
    { kind: "painting", tx: 9, ty: 1 },
    { kind: "window", tx: 11, ty: 1 },

    // Grand library bookshelves & Grandfather Clock
    { kind: "bookshelf", tx: 1, ty: 3, solid: true, solidW: 2 },
    { kind: "clock_tall", tx: 4, ty: 3, solid: true },
    { kind: "bookshelf", tx: 9, ty: 3, solid: true, solidW: 2 },
    { kind: "bookshelf", tx: 12, ty: 3, solid: true, solidW: 2 },

    // Study Desk, Honey Gold Rug, Upright Piano & Acoustic Guitar!
    { kind: "rug", tx: 5, ty: 6, variant: 4 },
    { kind: "desk", tx: 2, ty: 6, variant: 1, solid: true, solidW: 2 },
    { kind: "table_item", tx: 2, ty: 6, variant: 0 }, // open chronicle
    { kind: "table_item", tx: 3, ty: 6, variant: 2 }, // brass reading candle
    { kind: "stool", tx: 2, ty: 7, solid: true },
    { kind: "piano", tx: 10, ty: 6, solid: true, solidW: 2 },
    { kind: "guitar", tx: 13, ty: 6, solid: true },

    // Warm reading lamps, benches & corner plants
    { kind: "lamp", tx: 1, ty: 9, variant: 2, solid: true },
    { kind: "lamp", tx: 13, ty: 9, variant: 0, solid: true },
    { kind: "indoor_bench", tx: 3, ty: 9, solid: true, solidW: 2 },
    { kind: "indoor_bench", tx: 10, ty: 9, solid: true, solidW: 2 },
    { kind: "plant", tx: 1, ty: 10, variant: 0, solid: true },
    { kind: "plant", tx: 13, ty: 10, variant: 2, solid: true },

    // Gold welcome mat
    { kind: "doormat", tx: 6, ty: 11, variant: 4 },
  ];

  const warps: MapDef["warps"] = [
    {
      id: "exit_village_study",
      rect: { x: 6, y: 11, w: 2, h: 2 },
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
      label: "Check Clock",
    },
    {
      id: "study_fireplace",
      kind: "fireplace",
      tx: 6,
      ty: 3,
      radiusTiles: 2.0,
      label: "Toggle Hearth",
    },
    {
      id: "study_fishing",
      kind: "inspect",
      tx: 9,
      ty: 3,
      radiusTiles: 2.0,
      label: "Fishing Tome",
      message: "Angler's Compendium: Pond, Blossom River, and Sunny Cove Ocean each shelter unique seasonal fish.",
    },
    {
      id: "study_history",
      kind: "inspect",
      tx: 12,
      ty: 3,
      radiusTiles: 2.0,
      label: "Valley History",
      message: "Chronicles of Meadowbrook: Founded by farmers, smiths, bakers, and sailors who built this cozy valley together.",
    },
    {
      id: "study_piano",
      kind: "piano",
      tx: 10,
      ty: 6,
      radiusTiles: 2.0,
      label: "Play Piano",
      message: "Clear piano notes echo softly off the quiet library walls!",
    },
    {
      id: "study_guitar",
      kind: "guitar",
      tx: 13,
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
    defaultSpawn: { tx: 7, ty: 10 },
  };
}
