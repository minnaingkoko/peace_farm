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
  | "wall"
  | "cliff"
  | "hill_wall"
  | "hill_stairs"
  | "plaza_wall"
  | "plaza_stairs";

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
    | "pond_frog";
  tx: number;
  ty: number;
  variant?: number;
  solid?: boolean;
  /** Exact collision width/height in tiles (defaults to 1x1 when solid is true) */
  solidW?: number;
  solidH?: number;
  label?: string;
}

export interface NpcPlacement {
  id: string;
  name: string;
  role: "general_store" | "carpenter" | "fisherman";
  textureKey: string;
  tx: number;
  ty: number;
  greeting: string;
}

export interface InteractSpot {
  id: string;
  kind: "shipping_bin" | "mailbox" | "farm_bell" | "bed" | "npc" | "feed_trough" | "starter_chest";
  tx: number;
  ty: number;
  radiusTiles: number;
  label: string;
  npcId?: string;
}

export interface MapDef {
  id: ZoneId;
  name: string;
  width: number;
  height: number;
  isIndoor: boolean;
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
