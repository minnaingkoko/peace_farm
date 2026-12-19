import type { ZoneId } from "../types.ts";

export type BaseTile =
  | "grass"
  | "dirt"
  | "cobble"
  | "pavement"
  | "sand"
  | "water"
  | "bridge_wood"
  | "bridge_stone"
  | "deck"
  | "wood_floor"
  | "wall"
  | "cliff";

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
  /** Solid collision footprint in tiles */
  solid: RectTiles;
  /** Optional warm night glow points in tile offsets from (tx, ty) */
  glowOffsets?: Array<{ dx: number; dy: number; radius?: number }>;
  /** Optional chimney smoke tile offset */
  chimneyOffset?: { dx: number; dy: number };
  /** Optional spinning windmill sail offset */
  windmillSailOffset?: { dx: number; dy: number };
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
    | "rug"
    | "plant"
    | "flower"
    | "lilypad"
    | "cattail"
    | "waterfall"
    | "fence_h"
    | "fence_v"
    | "shipping_bin"
    | "bunting";
  tx: number;
  ty: number;
  variant?: number;
  solid?: boolean;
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
  kind: "shipping_bin" | "bed" | "npc" | "feed_trough" | "starter_chest";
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
  props: StaticPropPlacement[];
  npcs: NpcPlacement[];
  warps: WarpPoint[];
  interactSpots: InteractSpot[];
  defaultSpawn: { tx: number; ty: number };
}
