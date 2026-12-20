import type { ZoneId } from "../types.ts";
import { TILE_SIZE } from "../constants.ts";
import type { FootstepSurface, MapDef, RectTiles, WarpPoint } from "./types.ts";
import { createFarmMap } from "./farmMap.ts";
import { createFarmhouseMap } from "./farmhouseMap.ts";
import { createTownMap } from "./townMap.ts";
import { createBeachMap } from "./beachMap.ts";
import {
  createBobShopMap,
  createJackForgeMap,
  createFinCabinMap,
  createChloeCottageMap,
  createVillageStudyMap,
} from "./interiors.ts";

export const MAPS: Record<ZoneId, MapDef> = {
  farm: createFarmMap(),
  farmhouse: createFarmhouseMap(),
  town: createTownMap(),
  beach: createBeachMap(),
  bob_shop: createBobShopMap(),
  jack_forge: createJackForgeMap(),
  fin_cabin: createFinCabinMap(),
  chloe_cottage: createChloeCottageMap(),
  village_study: createVillageStudyMap(),
};

function pointInRect(tx: number, ty: number, r: RectTiles): boolean {
  return tx >= r.x && tx < r.x + r.w && ty >= r.y && ty < r.y + r.h;
}

export function isInBounds(zone: ZoneId, tx: number, ty: number): boolean {
  const m = MAPS[zone];
  return tx >= 0 && ty >= 0 && tx < m.width && ty < m.height;
}

export function isStaticSolidTile(zone: ZoneId, tx: number, ty: number): boolean {
  const m = MAPS[zone];
  if (!isInBounds(zone, tx, ty)) return true;

  const base = m.tiles[ty][tx];
  if (
    base === "water" ||
    base === "wall" ||
    base === "void" ||
    base === "cliff" ||
    base === "hill_wall" ||
    base === "plaza_wall"
  ) {
    return true;
  }

  // Exterior building doors stay SOLID while closed so players open them via F, click, or pushing up!
  for (const b of m.buildings) {
    for (const r of b.solidRects) {
      if (pointInRect(tx, ty, r)) {
        return true;
      }
    }
  }

  for (const p of m.props) {
    if (!p.solid) continue;
    const sw = p.solidW ?? 1;
    const sh = p.solidH ?? 1;
    if (tx >= p.tx && tx < p.tx + sw && ty >= p.ty && ty < p.ty + sh) {
      return true;
    }
  }

  for (const n of m.npcs) {
    if (n.tx === tx && n.ty === ty) return true;
  }

  return false;
}

/** True when a pixel-space collision box overlaps any thin Stardew-style partition wall line in this zone. */
export function thinWallBlocksBox(
  zone: ZoneId,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number
): boolean {
  const walls = MAPS[zone]?.thinWalls;
  if (!walls) return false;
  for (const tw of walls) {
    const lx = tw.x * TILE_SIZE;
    if (maxX < lx - 3 || minX > lx + 3) continue;
    const y0 = tw.y * TILE_SIZE;
    const y1 = (tw.y + tw.len) * TILE_SIZE;
    if (maxY < y0 || minY >= y1) continue;
    return true;
  }
  return false;
}

export function isWaterTile(zone: ZoneId, tx: number, ty: number): boolean {
  if (!isInBounds(zone, tx, ty)) return false;
  return MAPS[zone].tiles[ty][tx] === "water";
}

export function isFarmableTile(zone: ZoneId, tx: number, ty: number): boolean {
  if (zone !== "farm") return false;
  const m = MAPS.farm;
  if (!isInBounds("farm", tx, ty)) return false;
  if (m.tiles[ty][tx] !== "grass") return false;
  if (isStaticSolidTile("farm", tx, ty)) return false;
  return m.farmableRects.some((r) => pointInRect(tx, ty, r));
}

export function findWarpAt(zone: ZoneId, tx: number, ty: number): WarpPoint | undefined {
  return MAPS[zone].warps.find((w) => pointInRect(tx, ty, w.rect));
}

/** Find a nearby door warp within `maxDist` tiles of (tx, ty) */
export function findDoorWarpNear(
  zone: ZoneId,
  tx: number,
  ty: number,
  maxDist = 1.85
): WarpPoint | undefined {
  let best: WarpPoint | undefined;
  let bestD = maxDist;
  for (const w of MAPS[zone].warps) {
    if (!w.isDoor) continue;
    const cx = w.rect.x + (w.rect.w - 1) * 0.5;
    const cy = w.rect.y + (w.rect.h - 1) * 0.5;
    const d = Math.hypot(tx - cx, ty - cy);
    if (d <= bestD) {
      bestD = d;
      best = w;
    }
  }
  return best;
}

export function getSurfaceAt(zone: ZoneId, tx: number, ty: number): FootstepSurface {
  if (!isInBounds(zone, tx, ty)) return "grass";
  const tile = MAPS[zone].tiles[ty][tx];
  switch (tile) {
    case "cobble":
    case "cobble_warm":
    case "pavement":
    case "bridge_stone":
    case "hill_stairs":
    case "plaza_stairs":
    case "stone_floor":
    case "stone_tile":
    case "tile_checker":
    case "tile_red":
      return "stone";
    case "wood_floor":
    case "wood_floor_dark":
    case "wood_parquet":
    case "wood_diag":
    case "bridge_wood":
    case "deck":
      return "wood";
    case "water":
      return "water";
    default:
      return "grass";
  }
}

export function hasAdjacentWater(zone: ZoneId, tx: number, ty: number): boolean {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (isWaterTile(zone, tx + dx, ty + dy)) return true;
    }
  }
  return false;
}
