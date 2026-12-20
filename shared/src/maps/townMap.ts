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

  // 1. Northern stone cliff ridge (3 rows tall)
  fillRect(tiles, 0, 0, width, 3, "cliff");

  // 2. Town River running N-S on the eastern side with gentle wider swan cove south of the stone bridge!
  fillRect(tiles, 28, 4, 6, 28, "water");
  fillRect(tiles, 29, 3, 4, 1, "water"); // tapers cleanly into 3-tile waterfall mouth
  fillRect(tiles, 27, 21, 7, 7, "water"); // organic rounded riverside cove below the bridge!

  // 3. Stardew Pelican-Town-inspired MULTI-LEVEL Town Center!
  // - Spacious 2-tile-deep Upper Town Inn Terrace (y=10..11)
  fillRect(tiles, 11, 10, 15, 2, "pavement");
  // - Real 2-row Sandstone Plaza Retaining Wall (y=12..13) + TWO wide Stone Staircases!
  fillRect(tiles, 11, 12, 15, 2, "plaza_wall");
  //   Central Grand Staircase (x=17..19) descending straight from Town Inn to Fountain Square!
  fillRect(tiles, 17, 12, 3, 2, "plaza_stairs");
  //   Western Side Staircase (x=12..14, 3 tiles wide so crisp stone step treads show in the middle!)
  fillRect(tiles, 12, 12, 3, 2, "plaza_stairs");

  // - Raised scenic grassy earthen overlook on the SE bank across the river!
  fillRect(tiles, 35, 20, 7, 2, "hill_wall");
  fillRect(tiles, 37, 20, 2, 2, "hill_stairs");

  // - Lower Fountain Square (y=14..22) with CHAMFERED rounded outer corners & 2 lush recessed green park flowerbeds!
  fillRect(tiles, 10, 14, 17, 9, "pavement");
  //   Chamfer the outer plaza corners (tucked with bushes!) so nothing looks like a sharp square box
  tiles[14][10] = "grass";
  tiles[14][26] = "grass";
  tiles[22][10] = "grass";
  tiles[22][26] = "grass";
  //   Two recessed Pelican-Town style green park flowerbeds flanking the splashing Fountain!
  fillRect(tiles, 12, 17, 3, 3, "grass");
  fillRect(tiles, 22, 17, 3, 3, "grass");

  // - Warm sandstone cobblestone approach road from Farm (West, y=15..17) -> Town Square
  fillRect(tiles, 0, 15, 11, 3, "dirt");
  fillRect(tiles, 3, 15, 7, 3, "cobble_warm");
  // - Blacksmith dusty workyard connecting cleanly to Jack's front door (x=3, y=12) & west road!
  fillRect(tiles, 3, 12, 6, 3, "dirt");

  // - South Promenade to Market Stalls (stone steps into cozy warm cobblestone market courtyard!)
  fillRect(tiles, 17, 23, 3, 4, "pavement");
  fillRect(tiles, 12, 25, 13, 3, "dirt");
  fillRect(tiles, 13, 25, 11, 3, "cobble_warm");
  // - Curved path leading directly to Blossom Library & Study front door (x=5, y=30)!
  fillRect(tiles, 10, 26, 3, 5, "dirt");
  fillRect(tiles, 4, 30, 7, 1, "dirt");

  // - Carved Stone Bridge crossing Town River (y=15..17) -> East Cottage doorstep & hillside steps!
  fillRect(tiles, 27, 15, 12, 3, "pavement");
  fillRect(tiles, 36, 13, 2, 2, "pavement"); // connects directly to East Blue Cottage front door
  fillRect(tiles, 37, 18, 2, 2, "pavement"); // clean stone approach straight down to SE hillside steps!
  fillRect(tiles, 28, 15, 6, 3, "bridge_stone");

  // 4. Tight base-wall collision rects (zero invisible walls!)
  const buildings: MapDef["buildings"] = [
    {
      id: "town_inn",
      textureKey: "bldg_inn", // 240x192 = 15x12 tiles — elevated on Upper Terrace!
      tx: 11,
      ty: 9,
      solidRects: [{ x: 11, y: 5, w: 15, h: 5 }],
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
      ty: 25,
      solidRects: [{ x: 13, y: 24, w: 3, h: 2 }],
      glowOffsets: [{ dx: 1.5, dy: -1.5, radius: 44 }],
    },
    {
      id: "stall_produce",
      textureKey: "bldg_stall",
      frame: 0,
      tx: 17,
      ty: 25,
      solidRects: [{ x: 17, y: 24, w: 3, h: 2 }],
    },
    {
      id: "stall_crafts",
      textureKey: "bldg_stall",
      frame: 2,
      tx: 21,
      ty: 25,
      solidRects: [{ x: 21, y: 24, w: 3, h: 2 }],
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
      ty: 29,
      solidRects: [{ x: 3, y: 26, w: 7, h: 4 }],
      glowOffsets: [{ dx: 3.5, dy: -2, radius: 48 }],
    },
  ];

  // REAL carved stone-arch bridge spanning Town River (x=27..34, y=14..18)!
  const bridges: MapDef["bridges"] = [
    { kind: "stone_h", tx: 27, ty: 14 },
  ];

  const props: MapDef["props"] = [
    // Animated waterfall pouring flush down northern cliff into river!
    { kind: "waterfall", tx: 30, ty: 3 },
    // Town Square Fountain (2 tiles wide: x=18..19, y=18)
    { kind: "fountain", tx: 18, ty: 18, solid: true, solidW: 2 },
    // Upper terrace low stone balcony railings along y=11 (leaving y=10 wide open for strolling!)
    { kind: "stone_fence", tx: 15, ty: 11, solid: true },
    { kind: "stone_fence", tx: 16, ty: 11, solid: true },
    { kind: "stone_fence", tx: 20, ty: 11, solid: true },
    { kind: "stone_fence", tx: 21, ty: 11, solid: true },
    { kind: "stone_fence", tx: 22, ty: 11, solid: true },
    { kind: "stone_fence", tx: 23, ty: 11, solid: true },
    { kind: "stone_fence", tx: 24, ty: 11, solid: true },
    // Street lanterns framing terrace stairs, plaza corners & river bridge
    { kind: "lantern", tx: 11, ty: 14, solid: true },
    { kind: "lantern", tx: 25, ty: 14, solid: true },
    { kind: "lantern", tx: 11, ty: 21, solid: true },
    { kind: "lantern", tx: 25, ty: 21, solid: true },
    { kind: "lantern", tx: 35, ty: 14, solid: true },
    // Wooden park benches facing the Fountain & flowerbeds!
    { kind: "bench", tx: 13, ty: 15, solid: true, solidW: 2 },
    { kind: "bench", tx: 22, ty: 15, solid: true, solidW: 2 },
    // Festive bunting & readable shop/road signs
    { kind: "bunting", tx: 15, ty: 22 },
    { kind: "sign", tx: 2, ty: 14, solid: true, label: "West: Meadowbrook Farm" },
    { kind: "sign", tx: 19, ty: 10, solid: true, label: "Bob's General Store — Seeds & Goods" },
    { kind: "sign", tx: 2, ty: 12, solid: true, label: "Jack's Forge & Ranch — Tools & Animals" },
    { kind: "sign", tx: 39, ty: 13, solid: true, label: "Chloe's Bakery & Kitchen" },
    { kind: "sign", tx: 7, ty: 30, solid: true, label: "Blossom Library & Study" },
    // Flower planter barrels beside Inn terrace, Fountain, and Market Stalls!
    { kind: "flower_barrel", tx: 11, ty: 11, variant: 1, solid: true },
    { kind: "flower_barrel", tx: 25, ty: 11, variant: 2, solid: true },
    { kind: "flower_barrel", tx: 16, ty: 18, variant: 4, solid: true },
    { kind: "flower_barrel", tx: 21, ty: 18, variant: 3, solid: true },
    { kind: "flower_barrel", tx: 12, ty: 25, variant: 3, solid: true },
    { kind: "flower_barrel", tx: 24, ty: 25, variant: 4, solid: true },
    { kind: "wood_pile", tx: 2, ty: 28, solid: true },
    { kind: "wood_pile", tx: 1, ty: 12, solid: true },

    // Lush recessed green park flowerbeds (left: x=12..14, y=17..19; right: x=22..24, y=17..19)
    { kind: "bush", tx: 13, ty: 18, variant: 0, solid: true },
    { kind: "flower", tx: 12, ty: 17, variant: 0 },
    { kind: "flower", tx: 14, ty: 17, variant: 1 },
    { kind: "flower", tx: 12, ty: 19, variant: 2 },
    { kind: "flower", tx: 14, ty: 19, variant: 3 },
    { kind: "bush", tx: 23, ty: 18, variant: 1, solid: true },
    { kind: "flower", tx: 22, ty: 17, variant: 3 },
    { kind: "flower", tx: 24, ty: 17, variant: 0 },
    { kind: "flower", tx: 22, ty: 19, variant: 1 },
    { kind: "flower", tx: 24, ty: 19, variant: 2 },

    // Bushes & mossy rocks softening chamfered plaza corners, cliff bases & river banks!
    { kind: "bush", tx: 10, ty: 14, variant: 2, solid: true },
    { kind: "bush", tx: 26, ty: 14, variant: 0, solid: true },
    { kind: "bush", tx: 10, ty: 22, variant: 1, solid: true },
    { kind: "bush", tx: 26, ty: 22, variant: 2, solid: true },
    { kind: "bush", tx: 2, ty: 18, variant: 0, solid: true },
    { kind: "bush", tx: 9, ty: 19, variant: 1, solid: true },
    { kind: "bush", tx: 34, ty: 8, variant: 2, solid: true },
    { kind: "bush", tx: 35, ty: 19, variant: 0, solid: true },
    { kind: "bush", tx: 40, ty: 19, variant: 1, solid: true },
    { kind: "boulder", tx: 27, ty: 4, variant: 0, solid: true },
    { kind: "boulder", tx: 34, ty: 4, variant: 1, solid: true },
    { kind: "boulder", tx: 35, ty: 22, variant: 0, solid: true },
    { kind: "boulder", tx: 26, ty: 28, variant: 2, solid: true },
    { kind: "step_stone", tx: 10, ty: 16, variant: 0 },
    { kind: "step_stone", tx: 38, ty: 22, variant: 2 },

    // Lush trimmed town hedges framing the riverside promenade
    { kind: "hedge", tx: 26, ty: 4, solid: true },
    { kind: "hedge", tx: 26, ty: 5, solid: true },
    { kind: "hedge", tx: 26, ty: 6, solid: true },
    { kind: "hedge", tx: 26, ty: 7, solid: true },
    { kind: "hedge", tx: 26, ty: 8, solid: true },
    { kind: "hedge", tx: 26, ty: 19, solid: true },
    { kind: "hedge", tx: 26, ty: 20, solid: true },
    // Scenic framing trees in town parks
    { kind: "fruit_tree", tx: 3, ty: 22, variant: 0, solid: true },
    { kind: "small_tree", tx: 7, ty: 22, variant: 1, solid: true },
    { kind: "small_tree", tx: 36, ty: 25, variant: 0, solid: true },
    { kind: "fruit_tree", tx: 39, ty: 26, variant: 2, solid: true },
    // River life: swans, ducks, lilypads, cattails!
    { kind: "swim_swan", tx: 29, ty: 23 },
    { kind: "swim_duck", tx: 31, ty: 10 },
    { kind: "lilypad", tx: 29, ty: 21, variant: 0 },
    { kind: "lilypad", tx: 32, ty: 25, variant: 2 },
    { kind: "cattail", tx: 28, ty: 10, variant: 0 },
    { kind: "cattail", tx: 33, ty: 26, variant: 1 },
    { kind: "water_rock", tx: 28, ty: 26, variant: 0 },
    // Town flowers
    { kind: "flower", tx: 36, ty: 19, variant: 4 },
    { kind: "flower", tx: 39, ty: 23, variant: 1 },
  ];

  // All town villagers now live and work cozy indoors behind their doors!
  const npcs: MapDef["npcs"] = [];

  const warps: MapDef["warps"] = [
    {
      id: "to_farm",
      rect: { x: 0, y: 15, w: 1, h: 3 },
      targetZone: "farm",
      targetTx: 41,
      targetTy: 11,
      targetFacing: "left",
    },
    {
      id: "enter_bob_shop",
      rect: { x: 17, y: 9, w: 1, h: 1 },
      targetZone: "bob_shop",
      targetTx: 6,
      targetTy: 13,
      targetFacing: "up",
      isDoor: true,
      doorLabel: "Enter Bob's Store",
      doorVisual: { x: 11 * 16 + 104, y: 10 * 16 - 16, depth: 10 * 16 - 1 },
    },
    {
      id: "enter_jack_forge",
      rect: { x: 3, y: 11, w: 1, h: 1 },
      targetZone: "jack_forge",
      targetTx: 7,
      targetTy: 12,
      targetFacing: "up",
      isDoor: true,
      doorLabel: "Enter Jack's Forge",
      doorVisual: { x: 1 * 16 + 40, y: 12 * 16 - 16, depth: 12 * 16 - 1 },
    },
    {
      id: "enter_chloe_cottage",
      rect: { x: 37, y: 12, w: 1, h: 1 },
      targetZone: "chloe_cottage",
      targetTx: 6,
      targetTy: 12,
      targetFacing: "up",
      isDoor: true,
      doorLabel: "Enter Chloe's Bakery",
      doorVisual: { x: 35 * 16 + 40, y: 13 * 16 - 16, depth: 13 * 16 - 1 },
    },
    {
      id: "enter_village_study",
      rect: { x: 5, y: 29, w: 1, h: 1 },
      targetZone: "village_study",
      targetTx: 5,
      targetTy: 11,
      targetFacing: "up",
      isDoor: true,
      doorLabel: "Enter Blossom Library",
      doorVisual: { x: 3 * 16 + 40, y: 30 * 16 - 14, depth: 30 * 16 - 1 },
    },
  ];

  const interactSpots: MapDef["interactSpots"] = [];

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
    defaultSpawn: { tx: 3, ty: 16 },
  };
}
