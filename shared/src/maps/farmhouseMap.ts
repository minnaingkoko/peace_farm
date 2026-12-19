import type { BaseTile, MapDef } from "./types.ts";

export function createFarmhouseMap(): MapDef {
  const width = 16;
  const height = 14;
  const tiles: BaseTile[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => "wood_floor" as BaseTile)
  );

  // North paneled timber wall (rows 0..2); thin architectural border walls on sides/bottom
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
  // Exit doorway opening at bottom center (x=7..8, y=13)
  tiles[13][7] = "wood_floor";
  tiles[13][8] = "wood_floor";

  const props: MapDef["props"] = [
    // Warm fireplace centered on north wall (2 tiles wide: x=7..8, y=2)
    { kind: "fireplace", tx: 7, ty: 2, solid: true, solidW: 2 },
    // Real wooden windows flanking the fireplace on the north wall!
    { kind: "window", tx: 4, ty: 1 },
    { kind: "window", tx: 11, ty: 1 },
    // Colorful Bookshelf tucked on north-left wall (2 tiles wide: x=2..3, y=3)
    { kind: "bookshelf", tx: 2, ty: 3, solid: true, solidW: 2 },
    // Cozy crimson & gold woven rug in center (walkable!)
    { kind: "rug", tx: 6, ty: 6 },
    // Warm oak dining table centered on rug (EXACT 2-tile solid footprint x=7..8, y=7!)
    { kind: "table", tx: 7, ty: 7, solid: true, solidW: 2 },
    // Wooden chairs flanking the table
    { kind: "chair", tx: 6, ty: 7, variant: 0, solid: true },
    { kind: "chair", tx: 9, ty: 7, variant: 1, solid: true },
    // Cozy hearth sofa facing north fireplace
    { kind: "sofa", tx: 7, ty: 4, solid: true, solidW: 2 },
    // Leafy potted house plants in corners
    { kind: "plant", tx: 1, ty: 3, variant: 0, solid: true },
    { kind: "plant", tx: 14, ty: 3, variant: 1, solid: true },
    { kind: "plant", tx: 1, ty: 11, variant: 2, solid: true },
    { kind: "plant", tx: 14, ty: 11, variant: 0, solid: true },
    // Welcome doormat at front door
    { kind: "doormat", tx: 7, ty: 12 },
    // 4 Cozy Beds (2 left, 2 right)
    { kind: "bed", tx: 2, ty: 5, variant: 0, solid: false, label: "Sleep (Bed)" },
    { kind: "bed", tx: 2, ty: 9, variant: 1, solid: false, label: "Sleep (Bed)" },
    { kind: "bed", tx: 13, ty: 5, variant: 2, solid: false, label: "Sleep (Bed)" },
    { kind: "bed", tx: 13, ty: 9, variant: 3, solid: false, label: "Sleep (Bed)" },
  ];

  const warps: MapDef["warps"] = [
    {
      id: "exit_farmhouse",
      rect: { x: 7, y: 12, w: 2, h: 2 },
      targetZone: "farm",
      targetTx: 7,
      targetTy: 10,
      targetFacing: "down",
      isDoor: true,
    },
  ];

  const interactSpots: MapDef["interactSpots"] = [
    { id: "bed_1", kind: "bed", tx: 2, ty: 5, radiusTiles: 1.8, label: "Sleep in Bed" },
    { id: "bed_2", kind: "bed", tx: 2, ty: 9, radiusTiles: 1.8, label: "Sleep in Bed" },
    { id: "bed_3", kind: "bed", tx: 13, ty: 5, radiusTiles: 1.8, label: "Sleep in Bed" },
    { id: "bed_4", kind: "bed", tx: 13, ty: 9, radiusTiles: 1.8, label: "Sleep in Bed" },
  ];

  return {
    id: "farmhouse",
    name: "Farmhouse Interior",
    width,
    height,
    isIndoor: true,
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
