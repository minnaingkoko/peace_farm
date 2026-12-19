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

  // Cliff border along top
  fillRect(tiles, 0, 0, width, 3, "cliff");

  // Town River running N-S on the eastern side (x=28..33)
  fillRect(tiles, 28, 3, 6, 29, "water");

  // Main entrance road from Farm (West, y=14..16) -> Town Square Plaza -> Stone Bridge across river
  fillRect(tiles, 0, 14, 12, 3, "dirt");
  fillRect(tiles, 10, 11, 17, 11, "pavement"); // Central Town Square!
  fillRect(tiles, 12, 13, 13, 7, "cobble"); // Cobble plaza core
  fillRect(tiles, 27, 14, 12, 3, "pavement");
  fillRect(tiles, 28, 14, 6, 3, "bridge_stone"); // Stone bridge across river!

  // North-South side lanes in town
  fillRect(tiles, 17, 7, 3, 22, "pavement");

  const buildings: MapDef["buildings"] = [
    {
      id: "town_inn",
      textureKey: "bldg_inn", // 240x192 = 15x12 tiles
      tx: 11,
      ty: 10,
      solid: { x: 11, y: 2, w: 15, h: 9 },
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
      solid: { x: 1, y: 6, w: 10, h: 6 },
      glowOffsets: [{ dx: 5, dy: -2, radius: 56 }],
    },
    {
      id: "stall_seeds",
      textureKey: "bldg_stall", // 48x48 = 3x3 tiles (frame 1 = green seed stall)
      frame: 1,
      tx: 13,
      ty: 24,
      solid: { x: 13, y: 22, w: 3, h: 3 },
      glowOffsets: [{ dx: 1.5, dy: -1.5, radius: 44 }],
    },
    {
      id: "stall_produce",
      textureKey: "bldg_stall", // frame 0 = red stall
      frame: 0,
      tx: 17,
      ty: 24,
      solid: { x: 17, y: 22, w: 3, h: 3 },
    },
    {
      id: "stall_crafts",
      textureKey: "bldg_stall", // frame 2 = blue stall
      frame: 2,
      tx: 21,
      ty: 24,
      solid: { x: 21, y: 22, w: 3, h: 3 },
    },
    {
      id: "town_cottage_east",
      textureKey: "bldg_house_blue", // 96x128 = 6x8 tiles
      tx: 35,
      ty: 12,
      solid: { x: 35, y: 7, w: 6, h: 6 },
      glowOffsets: [{ dx: 3, dy: -2, radius: 48 }],
    },
    {
      id: "town_cottage_south",
      textureKey: "bldg_house_stone", // 112x96 = 7x6 tiles
      tx: 3,
      ty: 28,
      solid: { x: 3, y: 24, w: 7, h: 5 },
      glowOffsets: [{ dx: 3.5, dy: -2, radius: 48 }],
    },
  ];

  const props: MapDef["props"] = [
    // Animated waterfall pouring down northern cliff into river!
    { kind: "waterfall", tx: 30, ty: 3 },
    // Town Square Fountain
    { kind: "fountain", tx: 18, ty: 16, solid: true },
    // Street lanterns casting cozy night light
    { kind: "lantern", tx: 11, ty: 12, solid: true },
    { kind: "lantern", tx: 25, ty: 12, solid: true },
    { kind: "lantern", tx: 11, ty: 20, solid: true },
    { kind: "lantern", tx: 25, ty: 20, solid: true },
    { kind: "lantern", tx: 35, ty: 14, solid: true },
    // Benches & festive bunting
    { kind: "bench", tx: 14, ty: 13, solid: true },
    { kind: "bench", tx: 21, ty: 13, solid: true },
    { kind: "bunting", tx: 15, ty: 21 },
    { kind: "sign", tx: 2, ty: 13, solid: true, label: "West -> Meadowbrook Farm" },
    // River lilypads & cattails
    { kind: "lilypad", tx: 29, ty: 20, variant: 0 },
    { kind: "lilypad", tx: 32, ty: 23, variant: 2 },
    { kind: "cattail", tx: 28, ty: 10, variant: 0 },
    { kind: "cattail", tx: 33, ty: 26, variant: 1 },
    // Town flower beds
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
    props,
    npcs,
    warps,
    interactSpots,
    defaultSpawn: { tx: 3, ty: 15 },
  };
}
