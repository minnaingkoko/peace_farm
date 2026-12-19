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

  // Natural cliff northern border (rows 0..1)
  fillRect(tiles, 0, 0, width, 2, "cliff");

  // Dirt paths:
  // 1) Farmhouse front yard & path east to Town
  fillRect(tiles, 6, 10, 9, 2, "dirt");
  fillRect(tiles, 14, 10, 30, 3, "dirt"); // Main E-W road leading to Town (x=43)
  // 2) Path south from farmhouse yard toward fields & beach
  fillRect(tiles, 9, 12, 3, 22, "dirt"); // Main N-S road leading to Beach (y=33)
  // 3) Branch east to pond dock
  fillRect(tiles, 12, 24, 17, 2, "dirt");
  // 4) Animal pasture dirt yard inside fence (NE quadrant)
  fillRect(tiles, 25, 4, 15, 5, "grass");

  // Farm Pond (SE quadrant: x=29..39, y=20..29)
  fillRect(tiles, 29, 21, 10, 8, "water");
  fillRect(tiles, 30, 20, 8, 1, "water");
  fillRect(tiles, 30, 29, 8, 1, "water");
  // Wooden fishing dock extending into the pond
  fillRect(tiles, 27, 24, 4, 2, "deck");

  // Small decorative stream at south road crossing -> wooden bridge!
  fillRect(tiles, 4, 30, 14, 2, "water");
  fillRect(tiles, 9, 30, 3, 2, "bridge_wood");

  // Buildings (anchor tx, ty is bottom-left tile of sprite)
  const buildings: MapDef["buildings"] = [
    {
      id: "farmhouse",
      textureKey: "bldg_farmhouse", // 144x128 = 9x8 tiles
      tx: 5,
      ty: 9,
      solid: { x: 5, y: 4, w: 9, h: 6 },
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
      solid: { x: 21, y: 6, w: 3, h: 3 },
    },
    {
      id: "coop",
      textureKey: "bldg_coop", // 80x128 (frame 0) = 5x8 tiles
      frame: 0,
      tx: 25,
      ty: 8,
      solid: { x: 25, y: 4, w: 5, h: 4 },
    },
    {
      id: "barn",
      textureKey: "bldg_barn", // 128x144 = 8x9 tiles
      tx: 32,
      ty: 8,
      solid: { x: 32, y: 3, w: 8, h: 6 },
    },
    {
      id: "windmill",
      textureKey: "bldg_windmill", // 64x112 (frame 0) = 4x7 tiles
      frame: 0,
      tx: 38,
      ty: 18,
      solid: { x: 38, y: 15, w: 4, h: 4 },
      windmillSailOffset: { dx: 2.0, dy: -4.2 },
    },
  ];

  // Scenic props & fenced animal yard
  const props: MapDef["props"] = [
    // Shipping Bin right next to farmhouse front porch!
    { kind: "shipping_bin", tx: 15, ty: 9, solid: true, label: "Shipping Bin" },
    // Lanterns along farm paths
    { kind: "lantern", tx: 14, ty: 9, solid: true },
    { kind: "lantern", tx: 22, ty: 9, solid: true },
    { kind: "lantern", tx: 36, ty: 9, solid: true },
    { kind: "lantern", tx: 8, ty: 20, solid: true },
    { kind: "lantern", tx: 26, ty: 23, solid: true },
    // Signs pointing to Town & Beach
    { kind: "sign", tx: 41, ty: 9, solid: true, label: "East -> Blossom Town" },
    { kind: "sign", tx: 12, ty: 29, solid: true, label: "South -> Sunny Beach" },
    // Well & pasture decor
    { kind: "well", tx: 18, ty: 7, solid: true },
    { kind: "trough", tx: 29, ty: 9, solid: true, label: "Feed Trough" },
    { kind: "hay", tx: 30, ty: 6, solid: true },
    { kind: "hay", tx: 31, ty: 6, solid: true },
    { kind: "bench", tx: 27, ty: 21, solid: true },
    // Pond lilypads & cattails
    { kind: "lilypad", tx: 32, ty: 23, variant: 0 },
    { kind: "lilypad", tx: 35, ty: 26, variant: 1 },
    { kind: "lilypad", tx: 33, ty: 27, variant: 2 },
    { kind: "cattail", tx: 30, ty: 21, variant: 0 },
    { kind: "cattail", tx: 37, ty: 22, variant: 1 },
    { kind: "cattail", tx: 36, ty: 28, variant: 0 },
    // Wild decorative flowers around house & edges
    { kind: "flower", tx: 3, ty: 9, variant: 0 },
    { kind: "flower", tx: 4, ty: 11, variant: 1 },
    { kind: "flower", tx: 17, ty: 9, variant: 2 },
    { kind: "flower", tx: 3, ty: 16, variant: 3 },
    { kind: "flower", tx: 26, ty: 18, variant: 4 },
    { kind: "flower", tx: 40, ty: 21, variant: 1 },
  ];

  // Pasture wooden fence perimeter (enclosing x=24..41, y=13..18 south of main road? No, keep pasture north of road at y=3..9? Wait — let's put animal pasture at x=24..41, y=3..9 is buildings, so animals roam in fenced yard y=13..18, x=24..36 OR right in front of Coop/Barn!
  // Let's put fenced grazing yard right below Coop & Barn at x=25..36, y=14..19 (easy to walk in via wide gate at x=29..31)!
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
  // Hay & water trough inside the fenced pasture
  props.push({ kind: "trough", tx: 27, ty: 15, solid: true, label: "Animal Feed Trough" });
  props.push({ kind: "hay", tx: 34, ty: 15, solid: true });

  const warps: MapDef["warps"] = [
    {
      id: "enter_farmhouse",
      rect: { x: 7, y: 9, w: 2, h: 1 },
      targetZone: "farmhouse",
      targetTx: 7,
      targetTy: 11,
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
      radiusTiles: 2.0,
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
    // Generous farmable zones: west meadow (x=2..8, y=13..28) & central meadow (x=13..24, y=14..23 & x=13..25, y=26..31)
    farmableRects: [
      { x: 2, y: 13, w: 7, h: 15 },
      { x: 13, y: 14, w: 11, h: 10 },
      { x: 13, y: 26, w: 12, h: 5 },
    ],
    animalPastureRects: {
      coop: { x: 26, y: 15, w: 5, h: 4 },
      barn: { x: 31, y: 15, w: 5, h: 4 },
    },
    buildings,
    props,
    npcs: [],
    warps,
    interactSpots,
    defaultSpawn: { tx: 8, ty: 11 },
  };
}
