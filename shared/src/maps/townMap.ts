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

export function createTownMap(): MapDef {
  const width = 42;
  const height = 32;
  const tiles = createGrid(width, height, "grass");

  // Northern stone cliff ridge (3 rows tall)
  fillRect(tiles, 0, 0, width, 3, "cliff");

  // Town River running N-S on the eastern side (x=28..33), tapering into the 3-tile waterfall mouth at y=3
  fillRect(tiles, 28, 4, 6, 28, "water");
  fillRect(tiles, 29, 3, 4, 1, "water");

  // Main entrance road from Farm (West, y=14..16) with cobble paving -> Grand Stone Town Square -> Carved Stone Bridge across river -> East cottage lane!
  fillRect(tiles, 0, 14, 11, 3, "dirt");
  fillRect(tiles, 3, 14, 7, 3, "cobble");
  fillRect(tiles, 10, 11, 17, 11, "pavement");
  fillRect(tiles, 27, 14, 11, 3, "pavement");
  fillRect(tiles, 36, 13, 2, 1, "pavement"); // connects cleanly to East Blue Cottage front door!
  fillRect(tiles, 28, 14, 6, 3, "bridge_stone");

  // North-South side lanes in town
  fillRect(tiles, 17, 8, 3, 20, "pavement");

  // Tight base-wall collision rects (zero invisible walls!)
  const buildings: MapDef["buildings"] = [
    {
      id: "town_inn",
      textureKey: "bldg_inn", // 240x192 = 15x12 tiles
      tx: 11,
      ty: 10,
      solidRects: [{ x: 11, y: 6, w: 15, h: 5 }],
      glowOffsets: [
        { dx: 3.5, dy: -2.0, radius: 58 },
        { dx: 7.5, dy: -2.5, radius: 64 },
        { dx: 11.5, dy: -2.0, radius: 58 },
      ],
      chimneyOffset: { dx: 6.2, dy: -10.5 },
    },
    {
      id: "blacksmith",
      textureKey: "bldg_blacksmith", // 160x128 = 10x8 tiles
      tx: 1,
      ty: 11,
      solidRects: [{ x: 1, y: 8, w: 10, h: 4 }],
      glowOffsets: [{ dx: 5, dy: -2, radius: 56 }],
    },
    {
      id: "stall_seeds",
      textureKey: "bldg_stall", // 48x48 = 3x3 tiles
      frame: 1,
      tx: 13,
      ty: 24,
      solidRects: [{ x: 13, y: 23, w: 3, h: 2 }],
      glowOffsets: [{ dx: 1.5, dy: -1.5, radius: 44 }],
    },
    {
      id: "stall_produce",
      textureKey: "bldg_stall",
      frame: 0,
      tx: 17,
      ty: 24,
      solidRects: [{ x: 17, y: 23, w: 3, h: 2 }],
    },
    {
      id: "stall_crafts",
      textureKey: "bldg_stall",
      frame: 2,
      tx: 21,
      ty: 24,
      solidRects: [{ x: 21, y: 23, w: 3, h: 2 }],
    },
    {
      id: "town_cottage_east",
      textureKey: "bldg_house_blue", // 96x128 = 6x8 tiles
      tx: 35,
      ty: 12,
      solidRects: [{ x: 35, y: 9, w: 6, h: 4 }],
      glowOffsets: [{ dx: 3, dy: -2, radius: 48 }],
    },
    {
      id: "town_cottage_south",
      textureKey: "bldg_house_stone", // 112x96 = 7x6 tiles
      tx: 3,
      ty: 28,
      solidRects: [{ x: 3, y: 25, w: 7, h: 4 }],
      glowOffsets: [{ dx: 3.5, dy: -2, radius: 48 }],
    },
  ];

  // REAL carved stone-arch bridge spanning Town River (x=27..34, y=13..17)!
  const bridges: MapDef["bridges"] = [
    { kind: "stone_h", tx: 27, ty: 13 },
  ];

  const props: MapDef["props"] = [
    // Animated waterfall pouring down northern cliff into river!
    { kind: "waterfall", tx: 30, ty: 3 },
    // Town Square Fountain (2 tiles wide: x=18..19, y=16)
    { kind: "fountain", tx: 18, ty: 16, solid: true, solidW: 2 },
    // Street lanterns
    { kind: "lantern", tx: 11, ty: 12, solid: true },
    { kind: "lantern", tx: 25, ty: 12, solid: true },
    { kind: "lantern", tx: 11, ty: 20, solid: true },
    { kind: "lantern", tx: 25, ty: 20, solid: true },
    { kind: "lantern", tx: 35, ty: 13, solid: true },
    // Wooden benches (exact 2-tile width)
    { kind: "bench", tx: 13, ty: 13, solid: true, solidW: 2 },
    { kind: "bench", tx: 21, ty: 13, solid: true, solidW: 2 },
    // Festive bunting & road sign
    { kind: "bunting", tx: 15, ty: 21 },
    { kind: "sign", tx: 2, ty: 13, solid: true, label: "West -> Meadowbrook Farm" },
    // Flower planter barrels beside Inn, Blacksmith, Town Fountain, and Market Stalls!
    { kind: "flower_barrel", tx: 10, ty: 10, variant: 1, solid: true },
    { kind: "flower_barrel", tx: 26, ty: 10, variant: 2, solid: true },
    { kind: "flower_barrel", tx: 16, ty: 16, variant: 4, solid: true },
    { kind: "flower_barrel", tx: 21, ty: 16, variant: 3, solid: true },
    { kind: "flower_barrel", tx: 12, ty: 24, variant: 3, solid: true },
    { kind: "flower_barrel", tx: 24, ty: 24, variant: 4, solid: true },
    { kind: "wood_pile", tx: 2, ty: 27, solid: true },
    // Lush trimmed town hedges framing the riverside promenade (just like Kenmi's town demo!)
    { kind: "hedge", tx: 26, ty: 4, solid: true },
    { kind: "hedge", tx: 26, ty: 5, solid: true },
    { kind: "hedge", tx: 26, ty: 6, solid: true },
    { kind: "hedge", tx: 26, ty: 7, solid: true },
    { kind: "hedge", tx: 26, ty: 8, solid: true },
    { kind: "hedge", tx: 26, ty: 20, solid: true },
    { kind: "hedge", tx: 26, ty: 21, solid: true },
    { kind: "hedge", tx: 26, ty: 22, solid: true },
    // Scenic framing trees in town parks
    { kind: "fruit_tree", tx: 3, ty: 21, variant: 0, solid: true },
    { kind: "small_tree", tx: 7, ty: 21, variant: 1, solid: true },
    { kind: "small_tree", tx: 37, ty: 22, variant: 0, solid: true },
    { kind: "fruit_tree", tx: 39, ty: 26, variant: 2, solid: true },
    // River life: swans, ducks, lilypads, cattails!
    { kind: "swim_swan", tx: 30, ty: 21 },
    { kind: "swim_duck", tx: 31, ty: 10 },
    { kind: "lilypad", tx: 29, ty: 20, variant: 0 },
    { kind: "lilypad", tx: 32, ty: 24, variant: 2 },
    { kind: "cattail", tx: 28, ty: 10, variant: 0 },
    { kind: "cattail", tx: 33, ty: 26, variant: 1 },
    { kind: "water_rock", tx: 29, ty: 27, variant: 0 },
    // Town flowers
    { kind: "flower", tx: 12, ty: 18, variant: 0 },
    { kind: "flower", tx: 24, ty: 18, variant: 2 },
    { kind: "flower", tx: 36, ty: 20, variant: 4 },
  ];

  const npcs: MapDef["npcs"] = [
    {
      id: "npc_farmer_bob",
      name: "Farmer Bob",
      role: "general_store",
      textureKey: "npc_farmer_bob",
      tx: 15,
      ty: 25,
      greeting: "Welcome to Blossom Market! Fresh seasonal seeds & supplies ready for your farm.",
    },
    {
      id: "npc_lumberjack_jack",
      name: "Blacksmith Jack",
      role: "carpenter",
      textureKey: "npc_lumberjack_jack",
      tx: 6,
      ty: 13,
      greeting: "Need stronger tools or a new chicken, cow, or sheep for your pasture?",
    },
  ];

  const warps: MapDef["warps"] = [
    {
      id: "to_farm",
      rect: { x: 0, y: 14, w: 1, h: 3 },
      targetZone: "farm",
      targetTx: 41,
      targetTy: 11,
      targetFacing: "left",
    },
  ];

  const interactSpots: MapDef["interactSpots"] = [
    {
      id: "shop_bob",
      kind: "npc",
      npcId: "npc_farmer_bob",
      tx: 15,
      ty: 25,
      radiusTiles: 2.3,
      label: "Talk to Farmer Bob (Seeds & Shop)",
    },
    {
      id: "shop_jack",
      kind: "npc",
      npcId: "npc_lumberjack_jack",
      tx: 6,
      ty: 13,
      radiusTiles: 2.3,
      label: "Talk to Blacksmith Jack (Upgrades & Animals)",
    },
  ];

  return {
    id: "town",
    name: "Blossom Town",
    width,
    height,
    isIndoor: false,
    tiles,
    farmableRects: [],
    animalPastureRects: {},
    buildings,
    bridges,
    props,
    npcs,
    warps,
    interactSpots,
    defaultSpawn: { tx: 3, ty: 15 },
  };
}
