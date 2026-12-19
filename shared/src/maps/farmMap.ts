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

export function createFarmMap(): MapDef {
  const width = 44;
  const height = 34;
  const tiles = createGrid(width, height, "grass");

  // Northern stone cliff ridge (3 rows tall so Stone_Cliff renders grass rim + cobble face + shadow foot!)
  fillRect(tiles, 0, 0, width, 3, "cliff");

  // Organic meandering dirt paths:
  // 1) Farmhouse front patio & main East road to Blossom Town (x=43)
  fillRect(tiles, 6, 10, 9, 2, "dirt");
  fillRect(tiles, 14, 10, 30, 3, "dirt");
  // 2) South road down through the farm toward the wooden bridge & Sunny Cove Beach (y=33)
  fillRect(tiles, 9, 12, 3, 22, "dirt");
  // 3) Branch east to the pond dock & windmill
  fillRect(tiles, 12, 24, 16, 2, "dirt");
  // 4) Cobble doorstep right in front of Farmhouse porch
  fillRect(tiles, 6, 10, 4, 2, "cobble");

  // Farm Pond (SE quadrant: clean rounded 10x10 basin x=29..38, y=20..29 so all 4 corners curve seamlessly!)
  fillRect(tiles, 29, 20, 10, 10, "water");
  // Wooden fishing dock extending cleanly into the pond
  fillRect(tiles, 27, 24, 4, 2, "deck");

  // Natural flowing creek at the south edge crossed by a real rustic wooden bridge!
  fillRect(tiles, 2, 30, 18, 2, "water");
  fillRect(tiles, 9, 30, 3, 2, "bridge_wood");

  // Buildings with EXACT pixel-tight ground-floor collision rects (zero invisible walls!)
  const buildings: MapDef["buildings"] = [
    {
      id: "farmhouse",
      textureKey: "bldg_farmhouse", // 144x128 = 9x8 tiles anchored bottom-left at (5, 9)
      tx: 5,
      ty: 9,
      // L-shaped tight base: left wing hits y=9 (door at 7,9 exempt), right wing ends at y=8!
      solidRects: [
        { x: 5, y: 6, w: 5, h: 4 },
        { x: 10, y: 6, w: 4, h: 3 },
      ],
      glowOffsets: [
        { dx: 3.5, dy: -2.0, radius: 56 },
        { dx: 5.5, dy: -2.4, radius: 46 },
        { dx: 7.2, dy: -2.4, radius: 46 },
      ],
      chimneyOffset: { dx: 4.1, dy: -6.9 },
    },
    {
      id: "silo",
      textureKey: "bldg_silo", // 48x80 = 3x5 tiles
      tx: 21,
      ty: 8,
      solidRects: [{ x: 21, y: 7, w: 3, h: 2 }],
    },
    {
      id: "coop",
      textureKey: "bldg_coop", // 80x128 (frame 0) = 5x8 tiles
      frame: 0,
      tx: 25,
      ty: 8,
      solidRects: [{ x: 25, y: 6, w: 5, h: 3 }],
    },
    {
      id: "barn",
      textureKey: "bldg_barn", // 128x144 = 8x9 tiles
      tx: 32,
      ty: 8,
      solidRects: [{ x: 32, y: 5, w: 8, h: 4 }],
    },
    {
      id: "windmill",
      textureKey: "bldg_windmill", // 64x112 (frame 0) = 4x7 tiles
      frame: 0,
      tx: 38,
      ty: 18,
      solidRects: [{ x: 38, y: 16, w: 4, h: 3 }],
      windmillSailOffset: { dx: 2.0, dy: -4.2 },
    },
  ];

  const bridges: MapDef["bridges"] = [
    { kind: "wood_v", tx: 9, ty: 29 },
  ];

  const props: MapDef["props"] = [
    // Shipping Bin right next to farmhouse front porch!
    { kind: "shipping_bin", tx: 15, ty: 9, solid: true, label: "Shipping Bin" },

    // Farmhouse cozy yard details (straight from Kenmi's demo!)
    { kind: "flower_barrel", tx: 4, ty: 9, variant: 1, solid: true },
    { kind: "flower_barrel", tx: 10, ty: 9, variant: 3, solid: true },
    { kind: "wood_pile", tx: 4, ty: 7, solid: true },
    { kind: "beehive", tx: 13, ty: 9, solid: true },
    // White picket fence framing farmhouse front yard (south side of yard)
    { kind: "white_fence", tx: 4, ty: 12, solid: true },
    { kind: "white_fence", tx: 5, ty: 12, solid: true },
    { kind: "white_fence", tx: 6, ty: 12, solid: true },
    { kind: "white_fence", tx: 7, ty: 12, solid: true },
    { kind: "bench", tx: 13, ty: 13, solid: true, solidW: 2 },
    { kind: "white_fence", tx: 16, ty: 13, solid: true },
    { kind: "white_fence", tx: 17, ty: 13, solid: true },
    { kind: "white_fence", tx: 18, ty: 13, solid: true },

    // Warm street lanterns along main roads
    { kind: "lantern", tx: 14, ty: 9, solid: true },
    { kind: "lantern", tx: 22, ty: 9, solid: true },
    { kind: "lantern", tx: 36, ty: 9, solid: true },
    { kind: "lantern", tx: 8, ty: 20, solid: true },
    { kind: "lantern", tx: 26, ty: 23, solid: true },

    // Wooden direction signs
    { kind: "sign", tx: 41, ty: 9, solid: true, label: "East -> Blossom Town" },
    { kind: "sign", tx: 12, ty: 29, solid: true, label: "South -> Sunny Beach" },

    // Farmyard stone well (2 tiles wide) & Coop/Barn details
    { kind: "well", tx: 18, ty: 7, solid: true, solidW: 2 },
    { kind: "nest", tx: 30, ty: 8, variant: 2 },
    { kind: "hay", tx: 31, ty: 7, solid: true },
    { kind: "hay", tx: 31, ty: 8, solid: true },
    { kind: "bench", tx: 26, ty: 21, solid: true, solidW: 2 },

    // Lush fruit orchard & small trees framing the valley perimeter (visual richness!)
    { kind: "fruit_tree", tx: 2, ty: 8, variant: 0, solid: true }, // Apple tree
    { kind: "fruit_tree", tx: 41, ty: 6, variant: 1, solid: true }, // Peach tree
    { kind: "fruit_tree", tx: 41, ty: 21, variant: 2, solid: true }, // Cherry tree
    { kind: "small_tree", tx: 1, ty: 16, variant: 0, solid: true },
    { kind: "small_tree", tx: 1, ty: 26, variant: 1, solid: true },
    { kind: "small_tree", tx: 41, ty: 27, variant: 0, solid: true },
    { kind: "small_tree", tx: 26, ty: 28, variant: 1, solid: true },

    // Pond life (lilypads, cattails, water rocks, swimming duck & pond frog!)
    { kind: "lilypad", tx: 32, ty: 23, variant: 0 },
    { kind: "lilypad", tx: 36, ty: 26, variant: 1 },
    { kind: "lilypad", tx: 33, ty: 27, variant: 2 },
    { kind: "cattail", tx: 30, ty: 21, variant: 0 },
    { kind: "cattail", tx: 37, ty: 22, variant: 1 },
    { kind: "cattail", tx: 36, ty: 28, variant: 0 },
    { kind: "water_rock", tx: 31, ty: 28, variant: 0 },
    { kind: "swim_duck", tx: 34, ty: 24 },
    { kind: "pond_frog", tx: 32, ty: 23 },

    // Animated swaying flower patches around house, well & pond
    { kind: "flower", tx: 3, ty: 10, variant: 0 },
    { kind: "flower", tx: 4, ty: 11, variant: 1 },
    { kind: "flower", tx: 17, ty: 9, variant: 2 },
    { kind: "flower", tx: 20, ty: 9, variant: 3 },
    { kind: "flower", tx: 26, ty: 20, variant: 4 },
    { kind: "flower", tx: 40, ty: 22, variant: 1 },
  ];

  // Fenced grazing pasture right below the main road (x=25..36, y=14..19, wide entrance gate x=29..31)
  for (let x = 25; x <= 36; x++) {
    if (x < 29 || x > 31) {
      props.push({ kind: "fence_h", tx: x, ty: 14, solid: true });
    }
    props.push({ kind: "fence_h", tx: x, ty: 19, solid: true });
  }
  for (let y = 15; y <= 18; y++) {
    props.push({ kind: "fence_v", tx: 25, ty: y, solid: true });
    props.push({ kind: "fence_v", tx: 36, ty: y, solid: true });
  }
  // Water trough (2 tiles wide: x=26..27, y=15) & hay bale + straw nest inside pasture
  props.push({ kind: "trough", tx: 26, ty: 15, solid: true, solidW: 2, label: "Animal Feed Trough" });
  props.push({ kind: "hay", tx: 34, ty: 15, solid: true });
  props.push({ kind: "nest", tx: 26, ty: 18, variant: 1 });

  const warps: MapDef["warps"] = [
    {
      id: "enter_farmhouse",
      rect: { x: 6, y: 9, w: 2, h: 1 },
      targetZone: "farmhouse",
      targetTx: 7,
      targetTy: 10,
      targetFacing: "up",
      isDoor: true,
    },
    {
      id: "to_town",
      rect: { x: 43, y: 10, w: 1, h: 3 },
      targetZone: "town",
      targetTx: 2,
      targetTy: 15,
      targetFacing: "right",
    },
    {
      id: "to_beach",
      rect: { x: 9, y: 33, w: 3, h: 1 },
      targetZone: "beach",
      targetTx: 17,
      targetTy: 2,
      targetFacing: "down",
    },
  ];

  const interactSpots: MapDef["interactSpots"] = [
    {
      id: "shipping_bin",
      kind: "shipping_bin",
      tx: 15,
      ty: 9,
      radiusTiles: 2.0,
      label: "Shipping Bin (Sell Overnight)",
    },
    {
      id: "feed_trough",
      kind: "feed_trough",
      tx: 27,
      ty: 15,
      radiusTiles: 2.2,
      label: "Feed Animals (Use Hay)",
    },
  ];

  return {
    id: "farm",
    name: "Meadowbrook Farm",
    width,
    height,
    isIndoor: false,
    tiles,
    farmableRects: [
      { x: 2, y: 13, w: 7, h: 15 },
      { x: 13, y: 14, w: 11, h: 10 },
      { x: 13, y: 26, w: 12, h: 4 },
    ],
    animalPastureRects: {
      coop: { x: 26, y: 15, w: 5, h: 4 },
      barn: { x: 31, y: 15, w: 5, h: 4 },
    },
    buildings,
    bridges,
    props,
    npcs: [],
    warps,
    interactSpots,
    defaultSpawn: { tx: 8, ty: 11 },
  };
}
