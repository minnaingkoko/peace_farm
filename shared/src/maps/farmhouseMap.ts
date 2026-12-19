import type { BaseTile, MapDef } from "./types.ts";

export function createFarmhouseMap(): MapDef {
  const width = 18;
  const height = 14;
  const tiles: BaseTile[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => "wood_floor" as BaseTile)
  );

  // Cozy checkered tile Kitchen Corner in the NE wing (x=12..16, y=3..6)
  for (let y = 3; y <= 6; y++) {
    for (let x = 12; x <= 16; x++) {
      tiles[y][x] = "tile_checker";
    }
  }

  // North paneled timber wall (rows 0..2); crisp cutaway border walls on sides/bottom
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
  // Exit doorway opening at bottom center (x=8..9, y=13)
  tiles[13][8] = "wood_floor";
  tiles[13][9] = "wood_floor";

  const props: MapDef["props"] = [
    // North wall architectural details: hearth, windows, framed painting, kitchen pot rack!
    { kind: "fireplace", tx: 7, ty: 2, solid: true, solidW: 2 },
    { kind: "window", tx: 4, ty: 1 },
    { kind: "window", tx: 11, ty: 1 },
    { kind: "painting", tx: 6, ty: 1 },
    { kind: "pot_rack", tx: 14, ty: 1 },

    // Living room north fixtures (leaving (10, 3) open for the Starter Shared Chest!)
    { kind: "plant", tx: 1, ty: 3, variant: 0, solid: true },
    { kind: "bookshelf", tx: 2, ty: 3, solid: true, solidW: 2 },
    { kind: "clock_tall", tx: 5, ty: 3, solid: true },

    // NE Kitchen Nook: fridge, oak sink, glowing hearth stove & prep counter!
    { kind: "fridge", tx: 12, ty: 3, solid: true },
    { kind: "sink", tx: 13, ty: 3, variant: 0, solid: true },
    { kind: "stove", tx: 14, ty: 3, variant: 0, solid: true },
    { kind: "counter", tx: 15, ty: 3, variant: 0, solid: true, solidW: 2 },
    { kind: "table_item", tx: 15, ty: 3, variant: 1 }, // simmering soup pot
    { kind: "table_item", tx: 16, ty: 3, variant: 3 }, // ceramic mug

    // Center Living Area: cozy hearth sofa, royal crimson rug, oak dining table & floor lamp!
    { kind: "sofa", tx: 7, ty: 5, solid: true, solidW: 2 },
    { kind: "lamp", tx: 11, ty: 5, variant: 0, solid: true },
    { kind: "rug", tx: 6, ty: 6, variant: 7 },
    { kind: "table", tx: 7, ty: 7, solid: true, solidW: 2 },
    { kind: "table_item", tx: 7, ty: 7, variant: 2 }, // brass candle
    { kind: "table_item", tx: 8, ty: 7, variant: 3 }, // warm mug
    { kind: "chair", tx: 6, ty: 7, variant: 0, solid: true },
    { kind: "chair", tx: 9, ty: 7, variant: 1, solid: true },

    // Co-op Sleeping Quarters (4 beds, oak wardrobe & leafy houseplants!)
    { kind: "bed", tx: 2, ty: 6, variant: 0, solid: false, label: "Sleep (Bed)" },
    { kind: "bed", tx: 2, ty: 9, variant: 1, solid: false, label: "Sleep (Bed)" },
    { kind: "bed", tx: 15, ty: 7, variant: 2, solid: false, label: "Sleep (Bed)" },
    { kind: "bed", tx: 15, ty: 10, variant: 3, solid: false, label: "Sleep (Bed)" },
    { kind: "wardrobe", tx: 3, ty: 11, variant: 0, solid: true, solidW: 2 },
    { kind: "plant", tx: 1, ty: 11, variant: 2, solid: true },
    { kind: "plant", tx: 16, ty: 11, variant: 1, solid: true },

    // Welcome doormat at south front exit
    { kind: "doormat", tx: 8, ty: 12, variant: 7 },
  ];

  const warps: MapDef["warps"] = [
    {
      id: "exit_farmhouse",
      rect: { x: 8, y: 12, w: 2, h: 2 },
      targetZone: "farm",
      targetTx: 7,
      targetTy: 10,
      targetFacing: "down",
      isDoor: true,
      doorLabel: "Exit to Farm",
    },
  ];

  const interactSpots: MapDef["interactSpots"] = [
    { id: "bed_1", kind: "bed", tx: 2, ty: 6, radiusTiles: 1.8, label: "Sleep" },
    { id: "bed_2", kind: "bed", tx: 2, ty: 9, radiusTiles: 1.8, label: "Sleep" },
    { id: "bed_3", kind: "bed", tx: 15, ty: 7, radiusTiles: 1.8, label: "Sleep" },
    { id: "bed_4", kind: "bed", tx: 15, ty: 10, radiusTiles: 1.8, label: "Sleep" },
    {
      id: "fh_fireplace",
      kind: "fireplace",
      tx: 7,
      ty: 3,
      radiusTiles: 2.0,
      label: "Toggle Hearth",
      message: "Warm embers crackle gently in the farmhouse hearth.",
    },
    {
      id: "fh_bookshelf",
      kind: "inspect",
      tx: 2,
      ty: 3,
      radiusTiles: 2.0,
      label: "Farm Almanac",
      message: "Almanac Tip: Watered crops grow overnight, and sprinklers water adjacent soil every dawn!",
    },
    {
      id: "fh_clock",
      kind: "clock",
      tx: 5,
      ty: 3,
      radiusTiles: 1.9,
      label: "Check Clock",
    },
    {
      id: "fh_stove",
      kind: "inspect",
      tx: 14,
      ty: 3,
      radiusTiles: 1.9,
      label: "Check Stove",
      message: "A cozy pot of farmhouse vegetable soup is simmering gently on the hearth stove.",
    },
    {
      id: "fh_fridge",
      kind: "inspect",
      tx: 12,
      ty: 3,
      radiusTiles: 1.9,
      label: "Open Fridge",
      message: "Chilled valley milk, fresh eggs, and crisp berries are neatly stacked inside!",
    },
    {
      id: "fh_wardrobe",
      kind: "inspect",
      tx: 3,
      ty: 11,
      radiusTiles: 1.9,
      label: "Check Wardrobe",
      message: "Clean overalls, straw hats, and cozy flannels neatly pressed for the season.",
    },
  ];

  return {
    id: "farmhouse",
    name: "Farmhouse Interior",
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
    npcs: [],
    warps,
    interactSpots,
    defaultSpawn: { tx: 8, ty: 11 },
  };
}
