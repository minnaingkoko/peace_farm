import type { ZoneId } from "../types.ts";

export type BaseTile =
  | "grass"
  | "dirt"
  | "cobble"
  | "cobble_warm"
  | "pavement"
  | "sand"
  | "water"
  | "bridge_wood"
  | "bridge_stone"
  | "deck"
  | "wood_floor"
  | "wood_floor_dark"
  | "wood_parquet"
  | "wood_diag"
  | "stone_floor"
  | "stone_tile"
  | "tile_checker"
  | "tile_red"
  | "void"
  | "wall"
  | "cliff"
  | "hill_wall"
  | "hill_stairs"
  | "plaza_wall"
  | "plaza_stairs";

export type InteriorWallTheme = "wood" | "plaster" | "stone" | "brick";

export type FootstepSurface = "grass" | "stone" | "wood" | "water";

export interface RectTiles {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface WarpPoint {
  id: string;
  rect: RectTiles; // trigger area in tiles
  targetZone: ZoneId;
  targetTx: number;
  targetTy: number;
  targetFacing: "down" | "up" | "left" | "right";
  isDoor?: boolean;
  /** Prompt label shown at the door (e.g. "Enter Farmhouse", "Enter Bob's Store") */
  doorLabel?: string;
  /** Exact exterior pixel anchor for the animated swinging door overlay */
  doorVisual?: {
    x: number;
    y: number;
    depth: number;
  };
}

export interface BuildingPlacement {
  id: string;
  textureKey: string;
  /** Bottom-left anchor tile in world grid */
  tx: number;
  ty: number;
  /** Optional frame for multi-variant sheets like Coop/Stalls/Windmill */
  frame?: number;
  /** Exact tight ground-floor solid collision rectangles (supports L-shaped buildings!) */
  solidRects: RectTiles[];
  /** Optional warm night glow points in tile offsets from (tx, ty) */
  glowOffsets?: Array<{ dx: number; dy: number; radius?: number }>;
  /** Optional chimney smoke tile offset */
  chimneyOffset?: { dx: number; dy: number };
  /** Optional spinning windmill sail offset */
  windmillSailOffset?: { dx: number; dy: number };
}

export interface BridgePlacement {
  kind: "wood_v" | "wood_h" | "stone_h";
  /** Top-left tile of bridge graphic */
  tx: number;
  ty: number;
}

export interface StaticPropPlacement {
  kind:
    | "lantern"
    | "sign"
    | "well"
    | "hay"
    | "trough"
    | "bench"
    | "fountain"
    | "boat"
    | "bed"
    | "fireplace"
    | "table"
    | "chair"
    | "sofa"
    | "bookshelf"
    | "window"
    | "doormat"
    | "rug"
    | "plant"
    | "flower"
    | "flower_barrel"
    | "wood_pile"
    | "beehive"
    | "nest"
    | "hedge"
    | "white_fence"
    | "lilypad"
    | "cattail"
    | "water_rock"
    | "waterfall"
    | "fence_h"
    | "fence_v"
    | "stone_fence"
    | "bush"
    | "boulder"
    | "fallen_log"
    | "stump_decor"
    | "step_stone"
    | "shipping_bin"
    | "mailbox"
    | "farm_bell"
    | "bunting"
    | "fruit_tree"
    | "small_tree"
    | "swim_duck"
    | "swim_swan"
    | "pond_frog"
    | "counter"
    | "desk"
    | "wardrobe"
    | "nightstand"
    | "cabinet"
    | "stove"
    | "sink"
    | "fridge"
    | "pot_rack"
    | "clock_tall"
    | "clock_wall"
    | "lamp"
    | "table_lamp"
    | "painting"
    | "piano"
    | "guitar"
    | "anvil"
    | "furnace"
    | "grindstone"
    | "crate"
    | "barrel_produce"
    | "barrel_water"
    | "barrel_fish"
    | "keg"
    | "stool"
    | "indoor_bench"
    | "indoor_sign"
    | "table_item"
    | "rug_round"
    | "rug_oval";
  tx: number;
  ty: number;
  variant?: number;
  /** Optional world-pixel centering nudge (e.g. +8px to center a 3-tile rug on a 2-tile doorway/table axis) */
  offsetX?: number;
  offsetY?: number;
  solid?: boolean;
  /** Exact collision width/height in tiles (defaults to 1x1 when solid is true) */
  solidW?: number;
  solidH?: number;
  label?: string;
}

export interface NpcPlacement {
  id: string;
  name: string;
  role: "general_store" | "carpenter" | "fisherman" | "bakery";
  textureKey: string;
  tx: number;
  ty: number;
  greeting: string;
}

export interface InteractSpot {
  id: string;
  kind:
    | "shipping_bin"
    | "mailbox"
    | "farm_bell"
    | "bed"
    | "npc"
    | "feed_trough"
    | "starter_chest"
    | "inspect"
    | "fireplace"
    | "piano"
    | "guitar"
    | "anvil"
    | "clock";
  tx: number;
  ty: number;
  radiusTiles: number;
  label: string;
  npcId?: string;
  /** Cozy Stardew-style flavor message shown when inspecting an interior or world fixture */
  message?: string;
}

export interface MapDef {
  id: ZoneId;
  name: string;
  width: number;
  height: number;
  isIndoor: boolean;
  interiorTheme?: InteriorWallTheme;
  /**
   * Stardew-style thin vertical partition walls drawn ALONG a tile grid line (between column x-1 and x),
   * spanning rows y..y+len-1. They cost zero floor tiles and only block a thin 6px band.
   */
  thinWalls?: Array<{ x: number; y: number; len: number }>;
  /** Per-room wallpaper themes (a wall face tile picks the theme of the rect containing it) */
  roomThemes?: Array<{ x: number; y: number; w: number; h: number; theme: InteriorWallTheme }>;
  tiles: BaseTile[][]; // [y][x]
  farmableRects: RectTiles[];
  animalPastureRects: {
    coop?: RectTiles;
    barn?: RectTiles;
  };
  buildings: BuildingPlacement[];
  bridges: BridgePlacement[];
  props: StaticPropPlacement[];
  npcs: NpcPlacement[];
  warps: WarpPoint[];
  interactSpots: InteractSpot[];
  defaultSpawn: { tx: number; ty: number };
}
