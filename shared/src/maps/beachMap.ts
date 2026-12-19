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

  // Northern grassy bluff & path coming from Farm
  fillRect(tiles, 0, 0, width, 4, "grass");
  fillRect(tiles, 16, 0, 3, 7, "dirt");

  // Rolling turquoise Ocean (south half y=14..23)
  fillRect(tiles, 0, 14, width, 10, "water");
  // Slight cove curves
  fillRect(tiles, 0, 13, 6, 1, "water");
  fillRect(tiles, 30, 13, 6, 1, "water");

  // Iconic Wooden Fishing Pier extending out into the ocean!
  fillRect(tiles, 16, 12, 3, 9, "deck");
  fillRect(tiles, 14, 18, 7, 3, "deck");

  const buildings: MapDef["buildings"] = [
    {
      id: "fisherman_cabin",
      textureKey: "bldg_fisherman", // 96x112 = 6x7 tiles
      tx: 23,
      ty: 9,
      solid: { x: 23, y: 4, w: 6, h: 6 },
      glowOffsets: [{ dx: 3.5, dy: -2, radius: 52 }],
    },
  ];

  const props: MapDef["props"] = [
    { kind: "boat", tx: 22, ty: 16 },
    { kind: "lantern", tx: 15, ty: 12, solid: true },
    { kind: "lantern", tx: 19, ty: 12, solid: true },
    { kind: "lantern", tx: 14, ty: 18, solid: true },
    { kind: "lantern", tx: 20, ty: 18, solid: true },
    { kind: "bench", tx: 11, ty: 10, solid: true },
    { kind: "sign", tx: 19, ty: 3, solid: true, label: "North -> Meadowbrook Farm" },
    { kind: "flower", tx: 7, ty: 3, variant: 1 },
    { kind: "flower", tx: 12, ty: 3, variant: 3 },
  ];

  const npcs: MapDef["npcs"] = [
    {
      id: "npc_fisherman_fin",
      name: "Fisherman Fin",
      role: "fisherman",
      textureKey: "npc_fisherman_fin",
      tx: 25,
      ty: 11,
      greeting: "Ahoy! Cast your rod off the pier—I pay top coin for fresh catches!",
    },
  ];

  const warps: MapDef["warps"] = [
    {
      id: "to_farm",
      rect: { x: 16, y: 0, w: 3, h: 1 },
      targetZone: "farm",
      targetTx: 10,
      targetTy: 31,
      targetFacing: "up",
    },
  ];

  const interactSpots: MapDef["interactSpots"] = [
    {
      id: "shop_fin",
      kind: "npc",
      npcId: "npc_fisherman_fin",
      tx: 25,
      ty: 11,
      radiusTiles: 2.3,
      label: "Talk to Fisherman Fin (Sell Fish & Supplies)",
    },
  ];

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
    props,
    npcs,
    warps,
    interactSpots,
    defaultSpawn: { tx: 17, ty: 3 },
  };
}
