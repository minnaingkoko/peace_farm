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

/**
 * Upgraded 3-Room Stepped Stardew Farmhouse:
 * - West Bedroom Wing (x=1..6, y=3..11) — warm diagonal cedar planks, 4 co-op beds, nightstands & wardrobe
 * - Central Hearth Hall (x=8..13, y=3..13) — warm honey planks, fireplace, dining table, sofa & Starter Chest
 * - East Kitchen & Pantry (x=15..19, y=3..11) — diamond kitchen tiles, fridge, oak sink, hearth stove & prep counter
 */
export function createFarmhouseMap(): MapDef {
  const width = 21;
  const height = 15;
  const tiles: BaseTile[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => "wall" as BaseTile)
  );

  // Carve West Bedroom Wing
  fillRect(tiles, 1, 3, 6, 9, "wood_diag");
  // Carve Central Hearth & Entry Hall
  fillRect(tiles, 8, 3, 6, 11, "wood_floor");
  // Carve East Kitchen & Pantry Wing
  fillRect(tiles, 15, 3, 5, 9, "tile_checker");

  // Open generous 3-tile timber archways between Living Hall <-> Bedroom (x=7) and Living Hall <-> Kitchen (x=14)
  fillRect(tiles, 7, 7, 1, 3, "wood_floor");
  fillRect(tiles, 14, 7, 1, 3, "wood_floor");

  // Authentic stepped Stardew exterior cutaway corners (void below side wings!)
  fillRect(tiles, 0, 13, 7, 2, "void");
  fillRect(tiles, 15, 13, 6, 2, "void");

  // South front exit doorway opening (x=10..11, y=14)
  tiles[14][10] = "wood_floor";
  tiles[14][11] = "wood_floor";

  const props: MapDef["props"] = [
    // ==================== WEST BEDROOM WING (x=1..6) ====================
    { kind: "window", tx: 3, ty: 1 },
    { kind: "painting", tx: 5, ty: 1 },
    { kind: "rug_round", tx: 3, ty: 6, variant: 7 },
    { kind: "nightstand", tx: 1, ty: 4, variant: 0, solid: true },
    { kind: "table_lamp", tx: 1, ty: 4, variant: 0 },
    { kind: "bed", tx: 2, ty: 4, variant: 0, solid: false, label: "Sleep (Bed)" },
    { kind: "bed", tx: 5, ty: 4, variant: 2, solid: false, label: "Sleep (Bed)" },
    { kind: "nightstand", tx: 6, ty: 4, variant: 0, solid: true },
    { kind: "table_lamp", tx: 6, ty: 4, variant: 0 },
    { kind: "bed", tx: 2, ty: 9, variant: 1, solid: false, label: "Sleep (Bed)" },
    { kind: "bed", tx: 5, ty: 9, variant: 3, solid: false, label: "Sleep (Bed)" },
    { kind: "wardrobe", tx: 3, ty: 11, variant: 0, solid: true, solidW: 2 },
    { kind: "plant", tx: 1, ty: 11, variant: 2, solid: true },
    { kind: "plant", tx: 6, ty: 11, variant: 0, solid: true },

    // ==================== CENTRAL HEARTH & LIVING HALL (x=8..13) ====================
    { kind: "window", tx: 10, ty: 1 },
    { kind: "fireplace", tx: 11, ty: 2, solid: true, solidW: 2 },
    { kind: "bookshelf", tx: 8, ty: 3, solid: true, solidW: 2 },
    // Note: (10, 3) stays open for the Starter Shared Chest!
    { kind: "clock_tall", tx: 13, ty: 3, solid: true },
    { kind: "sofa", tx: 10, ty: 5, solid: true, solidW: 2 },
    { kind: "rug", tx: 10, ty: 8, variant: 7 },
    { kind: "table", tx: 10, ty: 8, solid: true, solidW: 2 },
    { kind: "table_item", tx: 10, ty: 8, variant: 2 }, // brass candle
    { kind: "table_item", tx: 11, ty: 8, variant: 3 }, // ceramic mug
    { kind: "chair", tx: 9, ty: 8, variant: 0, solid: true },
    { kind: "chair", tx: 12, ty: 8, variant: 1, solid: true },
    { kind: "plant", tx: 8, ty: 12, variant: 1, solid: true },
    { kind: "lamp", tx: 13, ty: 12, variant: 0, solid: true },
    { kind: "doormat", tx: 10, ty: 13, variant: 7 },

    // ==================== EAST KITCHEN & PANTRY (x=15..19) ====================
    { kind: "pot_rack", tx: 17, ty: 1 },
    { kind: "window", tx: 19, ty: 1 },
    { kind: "fridge", tx: 15, ty: 3, solid: true },
    { kind: "sink", tx: 16, ty: 3, variant: 0, solid: true },
    { kind: "stove", tx: 17, ty: 3, variant: 0, solid: true },
    { kind: "counter", tx: 18, ty: 3, variant: 0, solid: true, solidW: 2 },
    { kind: "table_item", tx: 18, ty: 3, variant: 1 }, // simmering soup pot
    { kind: "table_item", tx: 19, ty: 3, variant: 5 }, // wild honey jar
    { kind: "stool", tx: 18, ty: 5, solid: true },
    { kind: "rug_oval", tx: 17, ty: 7, variant: 4 },
    { kind: "lamp", tx: 15, ty: 11, variant: 0, solid: true },
    { kind: "cabinet", tx: 17, ty: 11, variant: 0, solid: true },
    { kind: "plant", tx: 19, ty: 11, variant: 0, solid: true },
  ];

  const warps: MapDef["warps"] = [
    {
      id: "exit_farmhouse",
      rect: { x: 10, y: 13, w: 2, h: 2 },
      targetZone: "farm",
      targetTx: 7,
      targetTy: 10,
      targetFacing: "down",
      isDoor: true,
      doorLabel: "Exit to Farm",
    },
  ];

  const interactSpots: MapDef["interactSpots"] = [
    { id: "bed_1", kind: "bed", tx: 2, ty: 4, radiusTiles: 1.8, label: "Sleep in Bed" },
    { id: "bed_2", kind: "bed", tx: 5, ty: 4, radiusTiles: 1.8, label: "Sleep in Bed" },
    { id: "bed_3", kind: "bed", tx: 2, ty: 9, radiusTiles: 1.8, label: "Sleep in Bed" },
    { id: "bed_4", kind: "bed", tx: 5, ty: 9, radiusTiles: 1.8, label: "Sleep in Bed" },
    {
      id: "fh_fireplace",
      kind: "fireplace",
      tx: 11,
      ty: 3,
      radiusTiles: 2.0,
      label: "Toggle Hearth",
      message: "Warm embers crackle gently in the farmhouse hearth.",
    },
    {
      id: "fh_bookshelf",
      kind: "inspect",
      tx: 8,
      ty: 3,
      radiusTiles: 2.0,
      label: "Farm Almanac",
      message: "Almanac Tip: Watered crops grow overnight, and sprinklers water adjacent soil every dawn!",
    },
    {
      id: "fh_clock",
      kind: "clock",
      tx: 13,
      ty: 3,
      radiusTiles: 1.9,
      label: "Grandfather Clock",
    },
    {
      id: "fh_stove",
      kind: "inspect",
      tx: 17,
      ty: 3,
      radiusTiles: 1.9,
      label: "Hearth Stove",
      message: "A cozy pot of farmhouse vegetable soup is simmering gently on the hearth stove.",
    },
    {
      id: "fh_fridge",
      kind: "inspect",
      tx: 15,
      ty: 3,
      radiusTiles: 1.9,
      label: "Farmhouse Fridge",
      message: "Chilled valley milk, fresh eggs, and crisp berries are neatly stacked inside!",
    },
    {
      id: "fh_wardrobe",
      kind: "inspect",
      tx: 3,
      ty: 11,
      radiusTiles: 1.9,
      label: "Oak Wardrobe",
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
    defaultSpawn: { tx: 10, ty: 12 },
  };
}
