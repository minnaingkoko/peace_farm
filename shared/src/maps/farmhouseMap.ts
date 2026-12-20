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
 * Classic Stardew Valley Upgraded Farmhouse (19x14, 2 Spacious Asymmetric Rooms!):
 * - West Living, Kitchen & Hearth Hall (x=1..11, y=3..12) — warm honey planks + NW diamond kitchen nook
 * - East Partitioned Bedroom Wing (x=12..17, y=3..11) — sleek 6px Stardew thin cutaway wall (x=12),
 *   cream plaster bedroom wallpaper, diagonal cedar planks, 4 co-op beds, nightstands & wardrobe!
 */
export function createFarmhouseMap(): MapDef {
  const width = 19;
  const height = 14;
  const tiles: BaseTile[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => "wall" as BaseTile)
  );

  // West Main Living & Kitchen Hall
  fillRect(tiles, 1, 3, 11, 10, "wood_floor");
  fillRect(tiles, 1, 3, 5, 3, "tile_checker"); // tidy NW kitchen corner

  // East Partitioned Bedroom Wing (subtle Stardew stepped cutout below!)
  fillRect(tiles, 12, 3, 6, 9, "wood_diag");
  fillRect(tiles, 13, 13, 6, 1, "void");

  // South front exit doorway opening (x=6..7, y=13)
  tiles[13][6] = "wood_floor";
  tiles[13][7] = "wood_floor";

  // Sleek 6px Stardew thin vertical wall dividing Living Hall (x=1..11) <-> Bedroom (x=12..17)
  // Wide 3-tile open bedroom doorway at y=6..8!
  const thinWalls: MapDef["thinWalls"] = [
    { x: 12, y: 1, len: 5 }, // spans y=1..5 (connects seamlessly into top wall!)
    { x: 12, y: 9, len: 4 }, // spans y=9..12 (connects cleanly through stepped corner to south wall!)
  ];

  // Distinct room wallpaper per wing (warm wood living room + cozy cream plaster bedroom!)
  const roomThemes: MapDef["roomThemes"] = [
    { x: 1, y: 1, w: 11, h: 2, theme: "wood" },
    { x: 12, y: 1, w: 6, h: 2, theme: "plaster" },
  ];

  const props: MapDef["props"] = [
    // ==================== WEST LIVING, KITCHEN & HEARTH HALL (x=1..11) ====================
    { kind: "pot_rack", tx: 3, ty: 1 },
    { kind: "window", tx: 5, ty: 1 },
    { kind: "painting", tx: 7, ty: 1 },
    { kind: "fireplace", tx: 8, ty: 2, solid: true, solidW: 2 },
    { kind: "window", tx: 10, ty: 1 },

    // NW Kitchen Nook (fridge, sink, glowing stove & oak prep counter)
    { kind: "fridge", tx: 1, ty: 3, solid: true },
    { kind: "sink", tx: 2, ty: 3, variant: 0, solid: true },
    { kind: "stove", tx: 3, ty: 3, variant: 0, solid: true },
    { kind: "counter", tx: 4, ty: 3, variant: 0, solid: true, solidW: 2 },
    { kind: "table_item", tx: 4, ty: 3, variant: 1 }, // simmering soup pot
    { kind: "table_item", tx: 5, ty: 3, variant: 5 }, // wild honey jar
    { kind: "stool", tx: 4, ty: 4, solid: true },

    // North Living Wall (Bookshelf, Hearth, Starter Chest at (10,3), Grandfather Clock)
    { kind: "bookshelf", tx: 6, ty: 3, solid: true, solidW: 2 },
    // Note: (10, 3) stays open for the Starter Shared Chest!
    { kind: "clock_tall", tx: 11, ty: 3, solid: true },

    // Center Living & Dining Area (exact pixel alignment on x=6..7 doorway centerline!)
    { kind: "sofa", tx: 8, ty: 5, solid: true, solidW: 2 },
    { kind: "rug", tx: 6, ty: 8, variant: 7, offsetX: 8 },
    { kind: "table", tx: 6, ty: 8, solid: true, solidW: 2 },
    { kind: "table_item", tx: 6, ty: 8, variant: 2 }, // brass candle
    { kind: "table_item", tx: 7, ty: 8, variant: 3 }, // ceramic mug
    { kind: "chair", tx: 5, ty: 8, variant: 0, solid: true },
    { kind: "chair", tx: 8, ty: 8, variant: 1, solid: true },
    { kind: "lamp", tx: 1, ty: 11, variant: 0, solid: true },
    { kind: "plant", tx: 2, ty: 11, variant: 1, solid: true },
    { kind: "plant", tx: 11, ty: 11, variant: 0, solid: true },
    { kind: "doormat", tx: 6, ty: 12, variant: 7 },

    // ==================== EAST PARTITIONED BEDROOM WING (x=12..17, center x=14.5) ====================
    { kind: "painting", tx: 13, ty: 1 },
    { kind: "window", tx: 14, ty: 1, offsetX: 8 },
    { kind: "painting", tx: 16, ty: 1 },
    { kind: "nightstand", tx: 12, ty: 4, variant: 0, solid: true },
    { kind: "table_lamp", tx: 12, ty: 4, variant: 0 },
    { kind: "bed", tx: 13, ty: 4, variant: 0, solid: false, label: "Sleep (Bed)" },
    { kind: "bed", tx: 16, ty: 4, variant: 2, solid: false, label: "Sleep (Bed)" },
    { kind: "nightstand", tx: 17, ty: 4, variant: 0, solid: true },
    { kind: "table_lamp", tx: 17, ty: 4, variant: 0 },
    { kind: "rug_round", tx: 14, ty: 6, variant: 7 },
    { kind: "bed", tx: 13, ty: 9, variant: 1, solid: false, label: "Sleep (Bed)" },
    { kind: "bed", tx: 16, ty: 9, variant: 3, solid: false, label: "Sleep (Bed)" },
    { kind: "wardrobe", tx: 14, ty: 11, variant: 0, solid: true, solidW: 2 },
    { kind: "plant", tx: 12, ty: 11, variant: 2, solid: true },
    { kind: "plant", tx: 17, ty: 11, variant: 0, solid: true },
  ];

  const warps: MapDef["warps"] = [
    {
      id: "exit_farmhouse",
      rect: { x: 6, y: 12, w: 2, h: 2 },
      targetZone: "farm",
      targetTx: 7,
      targetTy: 10,
      targetFacing: "down",
      isDoor: true,
      doorLabel: "Exit to Farm",
    },
  ];

  const interactSpots: MapDef["interactSpots"] = [
    { id: "bed_1", kind: "bed", tx: 13, ty: 4, radiusTiles: 1.8, label: "Sleep in Bed" },
    { id: "bed_2", kind: "bed", tx: 16, ty: 4, radiusTiles: 1.8, label: "Sleep in Bed" },
    { id: "bed_3", kind: "bed", tx: 13, ty: 9, radiusTiles: 1.8, label: "Sleep in Bed" },
    { id: "bed_4", kind: "bed", tx: 16, ty: 9, radiusTiles: 1.8, label: "Sleep in Bed" },
    {
      id: "fh_fireplace",
      kind: "fireplace",
      tx: 8,
      ty: 3,
      radiusTiles: 2.0,
      label: "Toggle Hearth",
      message: "Warm embers crackle gently in the farmhouse hearth.",
    },
    {
      id: "fh_bookshelf",
      kind: "inspect",
      tx: 6,
      ty: 3,
      radiusTiles: 2.0,
      label: "Farm Almanac",
      message: "Almanac Tip: Watered crops grow overnight, and sprinklers water adjacent soil every dawn!",
    },
    {
      id: "fh_clock",
      kind: "clock",
      tx: 11,
      ty: 3,
      radiusTiles: 1.9,
      label: "Grandfather Clock",
    },
    {
      id: "fh_stove",
      kind: "inspect",
      tx: 3,
      ty: 3,
      radiusTiles: 1.9,
      label: "Hearth Stove",
      message: "A cozy pot of farmhouse vegetable soup is simmering gently on the hearth stove.",
    },
    {
      id: "fh_fridge",
      kind: "inspect",
      tx: 1,
      ty: 3,
      radiusTiles: 1.9,
      label: "Farmhouse Fridge",
      message: "Chilled valley milk, fresh eggs, and crisp berries are neatly stacked inside!",
    },
    {
      id: "fh_wardrobe",
      kind: "inspect",
      tx: 14,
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
    thinWalls,
    roomThemes,
    tiles,
    farmableRects: [],
    animalPastureRects: {},
    buildings: [],
    bridges: [],
    props,
    npcs: [],
    warps,
    interactSpots,
    defaultSpawn: { tx: 6, ty: 11 },
  };
}
