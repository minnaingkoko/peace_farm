import type { BaseTile, MapDef } from "./types.ts";

export function createFarmhouseMap(): MapDef {
  const width = 16;
  const height = 14;
  const tiles: BaseTile[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => "wood_floor" as BaseTile)
  );

  // Walls around perimeter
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
    // Warm fireplace at north wall center
    { kind: "fireplace", tx: 7, ty: 2, solid: true },
    // Cozy central rug
    { kind: "rug", tx: 6, ty: 6 },
    // Dining table & plants
    { kind: "table", tx: 6, ty: 7, solid: true },
    { kind: "plant", tx: 2, ty: 3, solid: true },
    { kind: "plant", tx: 13, ty: 3, solid: true },
    { kind: "plant", tx: 2, ty: 11, solid: true },
    { kind: "plant", tx: 13, ty: 11, solid: true },
    // 4 Cozy Beds (2 left side, 2 right side) so up to 4+ friends can hop in bed visually
    { kind: "bed", tx: 2, ty: 5, variant: 0, solid: false, label: "Sleep (Bed)" },
    { kind: "bed", tx: 2, ty: 8, variant: 1, solid: false, label: "Sleep (Bed)" },
    { kind: "bed", tx: 12, ty: 5, variant: 2, solid: false, label: "Sleep (Bed)" },
    { kind: "bed", tx: 12, ty: 8, variant: 3, solid: false, label: "Sleep (Bed)" },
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
    { id: "bed_2", kind: "bed", tx: 2, ty: 8, radiusTiles: 1.8, label: "Sleep in Bed" },
    { id: "bed_3", kind: "bed", tx: 12, ty: 5, radiusTiles: 1.8, label: "Sleep in Bed" },
    { id: "bed_4", kind: "bed", tx: 12, ty: 8, radiusTiles: 1.8, label: "Sleep in Bed" },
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
    props,
    npcs: [],
    warps,
    interactSpots,
    defaultSpawn: { tx: 7, ty: 10 },
  };
}
