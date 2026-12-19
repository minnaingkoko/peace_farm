import type { BaseTile, MapDef } from "./types.ts";

function createGrid(w: number, h: number, fill: BaseTile): BaseTile[][] {
  return Array.from({ length: h }, () => Array.from({ length: w }, () => fill));
}

function fillRect(
  grid: BaseTile[][],
  x: number,
  y: number,
  w: number,
  h: number,
  tile: BaseTile
): void {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      if (yy >= 0 && yy < grid.length && xx >= 0 && xx < grid[0].length) {
        grid[yy][xx] = tile;
      }
    }
  }
}

export function createBeachMap(): MapDef {
  const width = 36;
  const height = 24;
  const tiles = createGrid(width, height, "sand");

  // 1. Gently curving northern grassy coastal bluff (flanks dip down organically!)
  fillRect(tiles, 0, 0, width, 4, "grass");
  fillRect(tiles, 0, 4, 10, 2, "grass");
  fillRect(tiles, 0, 6, 5, 1, "grass");
  fillRect(tiles, 28, 4, 8, 2, "grass");
  fillRect(tiles, 31, 6, 5, 1, "grass");
  // Subtle coastal rocky bluff ledges tucked into far west/east green flanks
  fillRect(tiles, 0, 5, 4, 2, "hill_wall");
  fillRect(tiles, 32, 5, 4, 2, "hill_wall");
  // Sandy trail coming down from Meadowbrook Farm
  fillRect(tiles, 16, 0, 3, 5, "dirt");

  // 2. Rolling turquoise Ocean with gentle curved sandy headlands on east & west!
  fillRect(tiles, 0, 14, width, 10, "water");
  fillRect(tiles, 0, 13, 5, 1, "water"); // gentle west cove curve
  fillRect(tiles, 31, 13, 5, 1, "water"); // gentle east cove curve

  // 3. Iconic solid Wooden Fishing Pier extending out into the ocean!
  fillRect(tiles, 16, 12, 3, 9, "deck");
  fillRect(tiles, 14, 18, 7, 3, "deck");

  const buildings: MapDef["buildings"] = [
    {
      id: "fisherman_cabin",
      textureKey: "bldg_fisherman", // 96x112 = 6x7 tiles
      tx: 23,
      ty: 9,
      solidRects: [{ x: 23, y: 6, w: 6, h: 4 }],
      glowOffsets: [{ dx: 3.5, dy: -2, radius: 52 }],
    },
  ];

  const props: MapDef["props"] = [
    { kind: "boat", tx: 22, ty: 16 },
    { kind: "lantern", tx: 15, ty: 12, solid: true },
    { kind: "lantern", tx: 19, ty: 12, solid: true },
    { kind: "lantern", tx: 14, ty: 18, solid: true },
    { kind: "lantern", tx: 20, ty: 18, solid: true },
    { kind: "bench", tx: 10, ty: 10, solid: true, solidW: 2 },
    { kind: "flower_barrel", tx: 22, ty: 9, variant: 4, solid: true },
    { kind: "wood_pile", tx: 29, ty: 9, solid: true },
    { kind: "sign", tx: 19, ty: 3, solid: true, label: "North: Meadowbrook Farm" },
    { kind: "sign", tx: 27, ty: 10, solid: true, label: "Fin's Tackle Shop (+10% on Fish!)" },
    // Natural coastal bushes, driftwood logs, boulders & stepping stones!
    { kind: "bush", tx: 5, ty: 6, variant: 0, solid: true },
    { kind: "bush", tx: 10, ty: 5, variant: 1, solid: true },
    { kind: "bush", tx: 29, ty: 6, variant: 2, solid: true },
    { kind: "bush", tx: 21, ty: 4, variant: 0, solid: true },
    { kind: "fallen_log", tx: 5, ty: 10, variant: 1, solid: true, solidW: 2 },
    { kind: "boulder", tx: 3, ty: 9, variant: 0, solid: true },
    { kind: "boulder", tx: 30, ty: 10, variant: 1, solid: true },
    { kind: "small_tree", tx: 2, ty: 3, variant: 0, solid: true },
    { kind: "small_tree", tx: 33, ty: 3, variant: 1, solid: true },
    { kind: "water_rock", tx: 7, ty: 16, variant: 0 },
    { kind: "water_rock", tx: 28, ty: 17, variant: 0 },
    { kind: "flower", tx: 7, ty: 3, variant: 1 },
    { kind: "flower", tx: 12, ty: 3, variant: 3 },
    { kind: "flower", tx: 27, ty: 3, variant: 0 },
  ];

  // Fisherman Fin now runs his cozy tackle shop indoors!
  const npcs: MapDef["npcs"] = [];

  const warps: MapDef["warps"] = [
    {
      id: "to_farm",
      rect: { x: 16, y: 0, w: 3, h: 1 },
      targetZone: "farm",
      targetTx: 11,
      targetTy: 31,
      targetFacing: "up",
    },
    {
      id: "enter_fin_cabin",
      rect: { x: 25, y: 9, w: 1, h: 1 },
      targetZone: "fin_cabin",
      targetTx: 7,
      targetTy: 10,
      targetFacing: "up",
      isDoor: true,
      doorLabel: "Enter Fin's Cabin",
      doorVisual: { x: 23 * 16 + 40, y: 10 * 16 - 16, depth: 10 * 16 - 1 },
    },
  ];

  const interactSpots: MapDef["interactSpots"] = [];

  return {
    id: "beach",
    name: "Sunny Cove Beach",
    width,
    height,
    isIndoor: false,
    tiles,
    farmableRects: [],
    animalPastureRects: {},
    buildings,
    bridges: [],
    props,
    npcs,
    warps,
    interactSpots,
    defaultSpawn: { tx: 17, ty: 3 },
  };
}
