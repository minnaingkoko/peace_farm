import Phaser from "phaser";
import { MAPS, TILE_SIZE, type BaseTile, type Season, type ZoneId } from "@farm/shared";

export interface GlowLight {
  x: number;
  y: number;
  radius: number;
  color: number;
}

const SEASON_INDEX: Record<Season, number> = {
  spring: 1,
  summer: 2,
  autumn: 3,
  winter: 4,
};

const FARMLAND_4BIT_FRAME: Record<number, number> = {
  0: 0,
  1: 21,
  4: 7,
  5: 14,
  2: 22,
  8: 24,
  10: 23,
  6: 1,
  12: 3,
  3: 15,
  9: 17,
  14: 2,
  7: 8,
  13: 10,
  11: 16,
  15: 9,
};

export const FENCE_4BIT_FRAME: Record<number, number> = {
  0: 12,
  4: 0,
  5: 4,
  1: 8,
  2: 1,
  10: 2,
  8: 3,
  6: 5,
  14: 6,
  12: 7,
  7: 9,
  15: 10,
  13: 11,
  3: 13,
  11: 14,
  9: 15,
};

function isWaterLike(t: BaseTile | undefined): boolean {
  return t === "water" || t === "bridge_wood" || t === "bridge_stone" || t === "deck";
}

function isInteriorFloor(t: BaseTile | undefined): boolean {
  return (
    t === "wood_floor" ||
    t === "wood_floor_dark" ||
    t === "wood_parquet" ||
    t === "wood_diag" ||
    t === "stone_floor" ||
    t === "stone_tile" ||
    t === "tile_checker" ||
    t === "tile_red"
  );
}

interface DoorOverlay {
  container: Phaser.GameObjects.Container;
  leaf: Phaser.GameObjects.Sprite;
  warmGlow: Phaser.GameObjects.Rectangle;
  floorSpill: Phaser.GameObjects.Rectangle;
}

interface FireplaceRef {
  tx: number;
  ty: number;
  sprite: Phaser.GameObjects.Sprite;
  lit: boolean;
}

export class MapRenderer {
  private scene: Phaser.Scene;
  private staticGroup: Phaser.GameObjects.GameObject[] = [];
  private farmlandSprites = new Map<string, { dry: Phaser.GameObjects.Image; wet: Phaser.GameObjects.Image }>();
  private interiorWindows: Phaser.GameObjects.Image[] = [];
  private windowSunPatches: Phaser.GameObjects.Rectangle[] = [];
  private doorOverlays = new Map<string, DoorOverlay>();
  private fireplaces: FireplaceRef[] = [];
  private mailboxBadge: Phaser.GameObjects.Container | null = null;
  public meadowFlowerCoords = new Set<string>();
  public glowLights: GlowLight[] = [];
  public currentZone: ZoneId = "farm";
  public currentSeason: Season = "spring";

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  public clear(): void {
    for (const obj of this.staticGroup) {
      obj.destroy();
    }
    this.staticGroup = [];
    this.interiorWindows = [];
    this.windowSunPatches = [];
    this.doorOverlays.forEach((d) => d.container.destroy());
    this.doorOverlays.clear();
    this.fireplaces = [];
    this.mailboxBadge = null;
    this.meadowFlowerCoords.clear();
    this.farmlandSprites.forEach((pair) => {
      pair.dry.destroy();
      pair.wet.destroy();
    });
    this.farmlandSprites.clear();
    this.glowLights = [];
  }

  public playDoorOpen(warpId: string, onOpened?: () => void): void {
    const ov = this.doorOverlays.get(warpId);
    if (!ov) {
      onOpened?.();
      return;
    }
    ov.container.setVisible(true);
    ov.warmGlow.setAlpha(0.58);
    ov.floorSpill.setAlpha(0.26);
    ov.leaf.setFrame(0);
    ov.leaf.play("door_open");
    this.scene.time.delayedCall(210, () => {
      onOpened?.();
    });
  }

  public playDoorClose(warpId: string): void {
    const ov = this.doorOverlays.get(warpId);
    if (!ov) return;
    ov.container.setVisible(true);
    ov.warmGlow.setAlpha(0.42);
    ov.floorSpill.setAlpha(0.18);
    ov.leaf.setFrame(5);
    ov.leaf.play("door_close");
    ov.leaf.once("animationcomplete", () => {
      ov.container.setVisible(false);
    });
  }

  public toggleFireplaceNear(tx: number, ty: number): boolean | null {
    const fp = this.fireplaces.find((f) => Math.hypot(f.tx - tx, f.ty - ty) <= 2.4);
    if (!fp) return null;
    fp.lit = !fp.lit;
    if (fp.lit) {
      fp.sprite.clearTint();
      fp.sprite.play("fireplace_burn");
    } else {
      fp.sprite.stop();
      fp.sprite.setFrame(0);
      fp.sprite.setTint(0x6e6058);
    }
    return fp.lit;
  }

  public setUnreadMail(hasUnread: boolean): void {
    if (this.mailboxBadge) {
      this.mailboxBadge.setVisible(hasUnread);
    }
  }

  public updateInteriorWindows(minutesOfDay: number): void {
    if (this.interiorWindows.length === 0) return;
    const isNight = minutesOfDay >= 20 * 60 || minutesOfDay < 6 * 60;
    const isDusk = minutesOfDay >= 17 * 60 + 30 && !isNight;
    const frame = isNight ? "win_night" : isDusk ? "win_dawn" : "win_day";
    for (const w of this.interiorWindows) {
      if (w.frame.name !== frame) w.setFrame(frame);
    }
    const patchColor = isDusk ? 0xffb36b : 0xfff3c8;
    const patchAlpha = isNight ? 0 : isDusk ? 0.1 : 0.13;
    for (const p of this.windowSunPatches) {
      p.setFillStyle(patchColor, patchAlpha);
    }
  }

  public renderZone(zone: ZoneId, season: Season): void {
    this.clear();
    this.currentZone = zone;
    this.currentSeason = season;

    const map = MAPS[zone];
    const sIdx = SEASON_INDEX[season] || 1;
    const isWinter = season === "winter";
    const isAutumn = season === "autumn";
    const winterTint = isWinter ? 0xd9ecff : 0xffffff;
    const seasonalFoliageTint = isWinter ? 0xd9ecff : isAutumn ? 0xf2b96b : 0xffffff;

    const tileAt = (x: number, y: number): BaseTile | undefined =>
      y >= 0 && y < map.height && x >= 0 && x < map.width ? map.tiles[y][x] : undefined;

    const themeAt = (x: number, y: number) => {
      if (map.roomThemes) {
        for (const rt of map.roomThemes) {
          if (x >= rt.x && x < rt.x + rt.w && y >= rt.y && y < rt.y + rt.h) return rt.theme;
        }
      }
      return map.interiorTheme ?? "wood";
    };

    const hasThinWallAtSeam = (seamX: number, rowY: number): boolean => {
      if (!map.thinWalls) return false;
      return map.thinWalls.some((tw) => tw.x === seamX && rowY >= tw.y && rowY < tw.y + tw.len);
    };

    const hasThinWallColumn = (seamX: number): boolean => {
      if (!map.thinWalls) return false;
      return map.thinWalls.some((tw) => tw.x === seamX);
    };

    const drawFloorSprite = (x: number, y: number, tile: BaseTile, depth = 0) => {
      const px = x * TILE_SIZE + 8;
      const py = y * TILE_SIZE + 8;
      const texKey = `floor_${tile}`;
      const subFrame = (y % 2) * 2 + (x % 2);
      if (this.scene.textures.exists(texKey)) {
        this.staticGroup.push(this.scene.add.image(px, py, texKey, subFrame).setDepth(depth));
        return;
      }
      this.staticGroup.push(this.scene.add.image(px, py, "wood_floor", (y % 2) * 8 + 2 + (x % 2)).setDepth(depth));
    };

    const inFarmable = (x: number, y: number) =>
      map.farmableRects.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);

    // 1. Base terrain tiles with REAL autotiled shorelines, cliffs, cobble, paths & cozy interior walls!
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const tile = map.tiles[y][x];
        const px = x * TILE_SIZE + 8;
        const py = y * TILE_SIZE + 8;
        const hash = Math.abs((x * 73856093) ^ (y * 19349663) ^ (x * y * 83492791));

        if (tile === "grass") {
          const img = this.scene.add.image(px, py, `grass_mid_${sIdx}`).setDepth(0);
          if (isWinter) img.setTint(winterTint);
          this.staticGroup.push(img);

          // Rich non-flat meadow texture: tiny blossom clusters, clover tufts, swaying grass!
          if (!map.isIndoor) {
            const farmPlot = inFarmable(x, y);
            const mod = hash % 100;
            if (!farmPlot && mod < 9) {
              // Tiny wildflowers from Outdoor_Decor rows 0..2 cols 0..5
              const fRow = hash % 3;
              const fCol = (hash >> 3) % 6;
              const fl = this.scene.add.image(px, py, "outdoor_decor", fRow * 9 + fCol).setDepth(1);
              if (isWinter) fl.setAlpha(0.35);
              else if (isAutumn) fl.setTint(0xf5d496);
              this.staticGroup.push(fl);
              this.meadowFlowerCoords.add(`${x},${y}`);
            } else if (!farmPlot && mod >= 9 && mod < 16) {
              // Swaying grass blade tuft!
              const g = this.scene.add.sprite(px, py, "anim_grass_1").play("grass_sway_1").setDepth(1);
              if (isWinter) g.setTint(winterTint);
              else if (isAutumn) g.setTint(0xe8be6e);
              this.staticGroup.push(g);
              this.meadowFlowerCoords.add(`${x},${y}`);
            } else if (mod >= 16 && mod < (farmPlot ? 21 : 27)) {
              // Soft grass texture blade from Grass_Tiles
              const tuft = this.scene.add
                .image(px, py, `grass_tiles_${sIdx}`, 9 * 16 + (hash % 3) + 5)
                .setDepth(1)
                .setAlpha(0.75);
              if (isWinter) tuft.setTint(winterTint);
              this.staticGroup.push(tuft);
            }
          }
        } else if (tile === "dirt") {
          const img = this.scene.add.image(px, py, "path_mid").setDepth(0);
          if (isWinter) img.setTint(0xe8edf5);
          this.staticGroup.push(img);

          // Curved organic grass borders + inner corners where dirt meets grass
          const gN = tileAt(x, y - 1) === "grass";
          const gS = tileAt(x, y + 1) === "grass";
          const gW = tileAt(x - 1, y) === "grass";
          const gE = tileAt(x + 1, y) === "grass";
          const addEdge = (frame: number) => {
            const e = this.scene.add.image(px, py, `grass_tiles_${sIdx}`, frame).setDepth(1);
            if (isWinter) e.setTint(winterTint);
            this.staticGroup.push(e);
          };
          if (gN && gW) addEdge(0);
          else if (gN && gE) addEdge(2);
          else if (gS && gW) addEdge(32);
          else if (gS && gE) addEdge(34);
          else {
            if (gN) addEdge(1);
            if (gS) addEdge(33);
            if (gW) addEdge(16);
            if (gE) addEdge(18);
          }
          // Transparent-background diagonal inner grass corners (smooth road T-junctions & bends!)
          if (!gS && !gE && tileAt(x + 1, y + 1) === "grass") addEdge(48);
          if (!gS && !gW && tileAt(x - 1, y + 1) === "grass") addEdge(49);
          if (!gN && !gE && tileAt(x + 1, y - 1) === "grass") addEdge(64);
          if (!gN && !gW && tileAt(x - 1, y - 1) === "grass") addEdge(65);

          // Subtle pebbles only on interior dirt tiles (under grass border!)
          if (!gN && !gS && !gW && !gE && hash % 11 === 0) {
            const dec = this.scene.add.image(px, py, "path_decor", hash % 3).setDepth(0.5).setAlpha(0.85);
            this.staticGroup.push(dec);
          }
        } else if (tile === "sand") {
          // Beach_Tiles col 1 row 1 = warm beach sand
          const img = this.scene.add.image(px, py, "beach_tiles", 31).setDepth(0);
          this.staticGroup.push(img);
          // Subtle scattered sand shells/pebbles
          if (hash % 17 === 0) {
            const dec = this.scene.add.image(px, py, "beach_decor", hash % 4).setDepth(0.5).setAlpha(0.8);
            this.staticGroup.push(dec);
          }
          // Full curved grass-over-sand rim & inner corners where coastal bluff curves into sand!
          const sgN = tileAt(x, y - 1) === "grass";
          const sgS = tileAt(x, y + 1) === "grass";
          const sgW = tileAt(x - 1, y) === "grass";
          const sgE = tileAt(x + 1, y) === "grass";
          const addSandGrass = (frame: number) => {
            const e = this.scene.add.image(px, py, `grass_tiles_${sIdx}`, frame).setDepth(1);
            if (isWinter) e.setTint(winterTint);
            this.staticGroup.push(e);
          };
          if (sgN && sgW) addSandGrass(0);
          else if (sgN && sgE) addSandGrass(2);
          else if (sgS && sgW) addSandGrass(32);
          else if (sgS && sgE) addSandGrass(34);
          else {
            if (sgN) addSandGrass(1);
            if (sgS) addSandGrass(33);
            if (sgW) addSandGrass(16);
            if (sgE) addSandGrass(18);
          }
          if (!sgS && !sgE && tileAt(x + 1, y + 1) === "grass") addSandGrass(48);
          if (!sgS && !sgW && tileAt(x - 1, y + 1) === "grass") addSandGrass(49);
          if (!sgN && !sgE && tileAt(x + 1, y - 1) === "grass") addSandGrass(64);
          if (!sgN && !sgW && tileAt(x - 1, y - 1) === "grass") addSandGrass(65);
        } else if (tile === "cobble" || tile === "cobble_warm") {
          // Full 3x3 curved Cobble autotiling (stone or warm sandstone, blending cleanly with grass & dirt!)
          const sameCob = (t: BaseTile | undefined) => t === "cobble" || t === "cobble_warm";
          const cN = sameCob(tileAt(x, y - 1));
          const cS = sameCob(tileAt(x, y + 1));
          const cW = sameCob(tileAt(x - 1, y));
          const cE = sameCob(tileAt(x + 1, y));
          const col = !cW ? 0 : !cE ? 2 : 1;
          const row = !cN ? 0 : !cS ? 2 : 1;
          const under = this.scene.add.image(px, py, "path_mid").setDepth(0);
          const cobTex = tile === "cobble_warm" ? "cobble_warm" : "cobble_road";
          const cob = this.scene.add.image(px, py, cobTex, row * 3 + col).setDepth(0.6);
          this.staticGroup.push(under, cob);

          // Blend seamlessly into adjacent grass (outer edges + inner corners!)
          const gN = tileAt(x, y - 1) === "grass";
          const gS = tileAt(x, y + 1) === "grass";
          const gW = tileAt(x - 1, y) === "grass";
          const gE = tileAt(x + 1, y) === "grass";
          const addG = (frame: number) => {
            const e = this.scene.add.image(px, py, `grass_tiles_${sIdx}`, frame).setDepth(1);
            if (isWinter) e.setTint(winterTint);
            this.staticGroup.push(e);
          };
          if (gN && gW) addG(0);
          else if (gN && gE) addG(2);
          else if (gS && gW) addG(32);
          else if (gS && gE) addG(34);
          else {
            if (gN) addG(1);
            if (gS) addG(33);
            if (gW) addG(16);
            if (gE) addG(18);
          }
          if (!gS && !gE && tileAt(x + 1, y + 1) === "grass") addG(48);
          if (!gS && !gW && tileAt(x - 1, y + 1) === "grass") addG(49);
          if (!gN && !gE && tileAt(x + 1, y - 1) === "grass") addG(64);
          if (!gN && !gW && tileAt(x - 1, y - 1) === "grass") addG(65);
        } else if (tile === "pavement") {
          const frame = (x % 2) + (y % 2) * 9;
          const img = this.scene.add.image(px, py, "pavement_tiles", frame).setDepth(0);
          this.staticGroup.push(img);

          // Warm sandstone terrace parapet lip right above a plaza retaining wall!
          if (tileAt(x, y + 1) === "plaza_wall") {
            const leftIsWall = tileAt(x - 1, y + 1) === "plaza_wall";
            const rightIsWall = tileAt(x + 1, y + 1) === "plaza_wall";
            const lipFrame = !leftIsWall ? 27 : !rightIsWall ? 29 : 28;
            this.staticGroup.push(this.scene.add.image(px, py, "pavement_tiles", lipFrame).setDepth(1.4));
          }

          // Crisp stone plaza curbs & soft grass overhang where pavement borders grass!
          if (tileAt(x, y + 1) === "grass") {
            this.staticGroup.push(this.scene.add.rectangle(px, py + 7.2, 16, 2, 0x7a5e44, 0.78).setDepth(0.8));
          }
          if (tileAt(x, y - 1) === "grass") {
            this.staticGroup.push(this.scene.add.rectangle(px, py - 7.2, 16, 1.5, 0x9c7f62, 0.55).setDepth(0.8));
          }
          if (tileAt(x - 1, y) === "grass") {
            this.staticGroup.push(this.scene.add.rectangle(px - 7.2, py, 1.5, 16, 0x876a4f, 0.6).setDepth(0.8));
          }
          if (tileAt(x + 1, y) === "grass") {
            this.staticGroup.push(this.scene.add.rectangle(px + 7.2, py, 1.5, 16, 0x876a4f, 0.6).setDepth(0.8));
          }
        } else if (tile === "plaza_wall") {
          // Real 2-row Pelican-Town Sandstone Retaining Wall (Pavement_Tiles rows 4 & 6)!
          const gBg = this.scene.add.image(px, py, "pavement_tiles", (x % 2) + (y % 2) * 9).setDepth(0);
          const isTop = tileAt(x, y - 1) !== "plaza_wall" && tileAt(x, y - 1) !== "plaza_stairs";
          const leftSame = tileAt(x - 1, y) === "plaza_wall" || tileAt(x - 1, y) === "plaza_stairs";
          const rightSame = tileAt(x + 1, y) === "plaza_wall" || tileAt(x + 1, y) === "plaza_stairs";
          const col = !leftSame ? 0 : !rightSame ? 2 : 1;
          const row = isTop ? 4 : 6;
          const wallImg = this.scene.add.image(px, py, "pavement_tiles", row * 9 + col).setDepth(1.5);
          this.staticGroup.push(gBg, wallImg);
        } else if (tile === "plaza_stairs") {
          // Real Wide Stone Staircase descending cleanly through a sandstone retaining wall!
          const gBg = this.scene.add.image(px, py, "pavement_tiles", (x % 2) + (y % 2) * 9).setDepth(0);
          const isTop = tileAt(x, y - 1) !== "plaza_wall" && tileAt(x, y - 1) !== "plaza_stairs";
          const leftWall = tileAt(x - 1, y) === "plaza_wall";
          const rightWall = tileAt(x + 1, y) === "plaza_wall";
          const col = leftWall ? 3 : rightWall ? 5 : 4;
          const row = isTop ? 4 : 6;
          const stairImg = this.scene.add.image(px, py, "pavement_tiles", row * 9 + col).setDepth(1.5);
          this.staticGroup.push(gBg, stairImg);
        } else if (tile === "hill_wall") {
          // Multi-level natural grassy earthen hillside terrace (Grass_Tiles cols 8..10, rows 2 & 4)!
          const gBg = this.scene.add.image(px, py, zone === "beach" ? "beach_tiles" : `grass_mid_${sIdx}`, zone === "beach" ? 31 : undefined).setDepth(0);
          const isTop = tileAt(x, y - 1) !== "hill_wall" && tileAt(x, y - 1) !== "hill_stairs";
          const leftSame = tileAt(x - 1, y) === "hill_wall" || tileAt(x - 1, y) === "hill_stairs" || x === 0;
          const rightSame = tileAt(x + 1, y) === "hill_wall" || tileAt(x + 1, y) === "hill_stairs" || x === map.width - 1;
          const col = !leftSame ? 8 : !rightSame ? 10 : 9;
          const row = isTop ? 2 : 4;
          const cf = this.scene.add.image(px, py, `grass_tiles_${sIdx}`, row * 16 + col).setDepth(1.5);
          if (isWinter) {
            if (zone !== "beach") gBg.setTint(winterTint);
            cf.setTint(winterTint);
          }
          this.staticGroup.push(gBg, cf);
        } else if (tile === "hill_stairs") {
          // Walkable stone hillside steps nestled into an earthen grass slope (Grass_Tiles frames 6 & 7)!
          const gBg = this.scene.add.image(px, py, `grass_mid_${sIdx}`).setDepth(0);
          const leftWall = tileAt(x - 1, y) === "hill_wall";
          const frame = leftWall ? 6 : 7;
          const st = this.scene.add.image(px, py, `grass_tiles_${sIdx}`, frame).setDepth(1.5);
          if (isWinter) {
            gBg.setTint(winterTint);
            st.setTint(winterTint);
          }
          this.staticGroup.push(gBg, st);
        } else if (tile === "deck") {
          // Solid vertical wooden dock/pier planks (Wooden_Deck_Tiles frames 3 & 8 = 100% opaque!)
          const wBg = this.scene.add.sprite(px, py, "water_mid_anim").play("water_shimmer").setDepth(0);
          const plank = this.scene.add.image(px, py, "deck_tiles", y % 2 === 0 ? 3 : 8).setDepth(2);
          this.staticGroup.push(wBg, plank);

          // Crisp timber edge trim along outer pier sides
          if (tileAt(x - 1, y) === "water" || tileAt(x - 1, y) === "sand") {
            this.staticGroup.push(this.scene.add.rectangle(px - 7.5, py, 1, 16, 0x3b2213, 0.9).setDepth(2.1));
          }
          if (tileAt(x + 1, y) === "water" || tileAt(x + 1, y) === "sand") {
            this.staticGroup.push(this.scene.add.rectangle(px + 7.5, py, 1, 16, 0x3b2213, 0.9).setDepth(2.1));
          }
          // Grounded wooden fascia beam & pilings dipping cleanly into water on south pier edge!
          if (tileAt(x, y + 1) === "water") {
            this.staticGroup.push(this.scene.add.rectangle(px, py + 9, 16, 3, 0x5c361c).setDepth(2.2));
            this.staticGroup.push(this.scene.add.rectangle(px, py + 10.5, 16, 1, 0x2c180d).setDepth(2.25));
            this.staticGroup.push(this.scene.add.rectangle(px - 4, py + 12.5, 3, 5, 0x4b2a14).setDepth(2.15));
            this.staticGroup.push(this.scene.add.rectangle(px + 4, py + 12.5, 3, 5, 0x4b2a14).setDepth(2.15));
            this.staticGroup.push(this.scene.add.rectangle(px - 4, py + 15, 4, 1.5, 0x1e6091, 0.55).setDepth(2.1));
            this.staticGroup.push(this.scene.add.rectangle(px + 4, py + 15, 4, 1.5, 0x1e6091, 0.55).setDepth(2.1));
          }
        } else if (tile === "bridge_wood" || tile === "bridge_stone") {
          // Animated water flows cleanly underneath the REAL bridge sprite placed in step 2!
          const wBg = this.scene.add.sprite(px, py, "water_mid_anim").play("water_shimmer").setDepth(0);
          if (isWinter) wBg.setTint(0xa8d8ff);
          this.staticGroup.push(wBg);
        } else if (tile === "water") {
          const sp = this.scene.add.sprite(px, py, "water_mid_anim").play("water_shimmer").setDepth(0);
          if (isWinter) sp.setTint(0xa8d8ff);
          this.staticGroup.push(sp);

          // REAL Curved Grass-and-Bank Water Shoreline Autotiling (Water_Tile_1..4: 3 cols x 5 rows)!
          const landN = !isWaterLike(tileAt(x, y - 1)) && tileAt(x, y - 1) !== undefined;
          const landS = !isWaterLike(tileAt(x, y + 1)) && tileAt(x, y + 1) !== undefined;
          const landW = !isWaterLike(tileAt(x - 1, y)) && tileAt(x - 1, y) !== undefined;
          const landE = !isWaterLike(tileAt(x + 1, y)) && tileAt(x + 1, y) !== undefined;

          if (zone === "beach") {
            // Animated foamy beach surf washing along straight & curved sandy cove headlands!
            const landNW = !isWaterLike(tileAt(x - 1, y - 1)) && tileAt(x - 1, y - 1) !== undefined;
            const landNE = !isWaterLike(tileAt(x + 1, y - 1)) && tileAt(x + 1, y - 1) !== undefined;
            let waveAnim: string | null = null;
            let baseFrame = 61;
            if (landN && landW) {
              waveAnim = "beach_cove_nw";
              baseFrame = 3;
            } else if (landN && landE) {
              waveAnim = "beach_cove_ne";
              baseFrame = 4;
            } else if (landN) {
              waveAnim = "beach_wave_n";
              baseFrame = 61;
            } else if (landE) {
              waveAnim = "beach_edge_e";
              baseFrame = 30;
            } else if (landW) {
              waveAnim = "beach_edge_w";
              baseFrame = 32;
            } else if (landNE) {
              waveAnim = "beach_tip_ne";
              baseFrame = 60;
            } else if (landNW) {
              waveAnim = "beach_tip_nw";
              baseFrame = 62;
            }
            if (waveAnim) {
              const beachShore = this.scene.add.sprite(px, py, "beach_tiles", baseFrame).play(waveAnim).setDepth(1);
              this.staticGroup.push(beachShore);
            }
          } else {
            const wt = `water_tile_${sIdx}`;
            const addBank = (frame: number) => {
              const b = this.scene.add.image(px, py, wt, frame).setDepth(1);
              if (isWinter) b.setTint(winterTint);
              this.staticGroup.push(b);
            };
            if (landN || landS || landW || landE) {
              if (landN && landW) addBank(0);
              else if (landN && landE) addBank(2);
              else if (landS && landW) addBank(6);
              else if (landS && landE) addBank(8);
              else {
                if (landN) addBank(1);
                if (landS) addBank(7);
                if (landW) addBank(3);
                if (landE) addBank(5);
              }
            } else {
              // Smooth inner-corner banks when a diagonal neighbor is grass!
              const landNW = !isWaterLike(tileAt(x - 1, y - 1)) && tileAt(x - 1, y - 1) !== undefined;
              const landNE = !isWaterLike(tileAt(x + 1, y - 1)) && tileAt(x + 1, y - 1) !== undefined;
              const landSW = !isWaterLike(tileAt(x - 1, y + 1)) && tileAt(x - 1, y + 1) !== undefined;
              const landSE = !isWaterLike(tileAt(x + 1, y + 1)) && tileAt(x + 1, y + 1) !== undefined;
              if (landNW) addBank(13);
              else if (landNE) addBank(12);
              else if (landSW) addBank(10);
              else if (landSE) addBank(9);
            }
          }

          // Subtle animated fish ripples in open water
          if (!landN && !landS && !landW && !landE && (x * 37 + y * 91) % 39 === 0) {
            const fishSpot = this.scene.add.sprite(px, py, "fish_spot_anim").play("fish_bubbles").setDepth(1).setAlpha(0.7);
            this.staticGroup.push(fishSpot);
          }
        } else if (tile === "cliff") {
          // REAL 3-row Seamless River-Stone Cliff Wall (Stone_Cliff_1..4_Tile.png col 2 = continuous center!)
          const cliffCol = 2;
          let cliffRow = 3;
          if (y === 0) cliffRow = 2; // lush grass overhang into river stones!
          else if (y === 1) cliffRow = 3; // rounded river-cobble cliff face!
          else cliffRow = 5; // mossy grass foot + soft valley drop shadow!

          // Draw grass behind cliff foot so transparency blends seamlessly into the valley!
          const gBg = this.scene.add.image(px, py, `grass_mid_${sIdx}`).setDepth(0);
          const cf = this.scene.add.image(px, py, `cliff_tile_${sIdx}`, cliffRow * 14 + cliffCol).setDepth(1.5);
          if (isWinter) {
            gBg.setTint(winterTint);
            cf.setTint(winterTint);
          }
          this.staticGroup.push(gBg, cf);
        } else if (tile === "void") {
          // Empty cutaway exterior void for authentic stepped / L-shaped Stardew room silhouettes!
        } else if (isInteriorFloor(tile)) {
          drawFloorSprite(x, y, tile, 0);

          // Automatic crisp timber inlays for in-room floor transitions; open room doorways stay flush & inviting!
          const eastT = tileAt(x + 1, y);
          if (isInteriorFloor(eastT) && eastT !== tile && !hasThinWallAtSeam(x + 1, y)) {
            if (hasThinWallColumn(x + 1)) {
              // Flush 1px flat floor join line across open Stardew room doorways (never blocks doorway visually!)
              this.staticGroup.push(this.scene.add.rectangle(px + 8, py, 1, 16, 0x1c1008, 0.24).setDepth(0.85));
            } else {
              this.staticGroup.push(this.scene.add.rectangle(px + 7.5, py, 2.5, 16, 0x5c361c).setDepth(0.9));
              this.staticGroup.push(this.scene.add.rectangle(px + 6.3, py, 0.8, 16, 0x2a170c, 0.7).setDepth(0.92));
              this.staticGroup.push(this.scene.add.rectangle(px + 8.7, py, 0.8, 16, 0x2a170c, 0.7).setDepth(0.92));
            }
          }
          const southT = tileAt(x, y + 1);
          if (isInteriorFloor(southT) && southT !== tile) {
            this.staticGroup.push(this.scene.add.rectangle(px, py + 7.5, 16, 2.5, 0x5c361c).setDepth(0.9));
            this.staticGroup.push(this.scene.add.rectangle(px, py + 6.3, 16, 0.8, 0x2a170c, 0.7).setDepth(0.92));
            this.staticGroup.push(this.scene.add.rectangle(px, py + 8.7, 16, 0.8, 0x2a170c, 0.7).setDepth(0.92));
          }

          // Subtle warm daylight threshold glow on south indoor exit doorway opening!
          // (Flanking wall tiles already draw matching 6px Stardew cutaway vertical jambs via adjE/adjW.)
          if (map.isIndoor && y === map.height - 1) {
            this.staticGroup.push(this.scene.add.rectangle(px, py + 7, 16, 2, 0xffd27a, 0.35).setDepth(2.5));
          }
        } else if (tile === "wall") {
          const theme = themeAt(x, y);
          const nT = tileAt(x, y - 1);
          const sT = tileAt(x, y + 1);
          const wT = tileAt(x - 1, y);
          const eT = tileAt(x + 1, y);
          const drawThemeWallFace = (rowIdx: 0 | 1, depth: number) => {
            if (theme === "stone") {
              this.staticGroup.push(this.scene.add.image(px, py, "stone_wall_fill", rowIdx * 2 + (x % 2)).setDepth(depth));
            } else if (theme === "brick") {
              this.staticGroup.push(this.scene.add.image(px, py, "brick_wall_fill", rowIdx * 2 + (x % 2)).setDepth(depth));
            } else if (theme === "plaster") {
              const iwCol = x % 5 === 0 ? 7 : 1;
              const iwRow = rowIdx === 0 ? 3 : 4;
              this.staticGroup.push(this.scene.add.image(px, py, "interior_walls", iwRow * 14 + iwCol).setDepth(depth));
            } else {
              this.staticGroup.push(this.scene.add.image(px, py, "wood_wall_fill", rowIdx * 4 + (x % 4)).setDepth(depth));
            }
          };

          // 1. Exterior North Wall (rows 0..2)
          if (y <= 2 && x >= 1 && x <= map.width - 2) {
            if (y === 0) {
              // Sleek 6px Stardew cutaway top rim (matches thinWalls thickness!)
              this.staticGroup.push(this.scene.add.rectangle(px, py + 5, 16, 6, 0x0d0907).setDepth(2));
              this.staticGroup.push(this.scene.add.rectangle(px, py + 5, 16, 3.5, 0x3a2619).setDepth(2.1));
              this.staticGroup.push(this.scene.add.rectangle(px, py + 4, 16, 1, 0x593b27).setDepth(2.15));
            } else {
              drawThemeWallFace(y === 1 ? 0 : 1, 1.5);
              if (y === 2) {
                this.staticGroup.push(this.scene.add.rectangle(px, py + 7, 16, 2, 0x361e10).setDepth(1.8));
                this.staticGroup.push(this.scene.add.rectangle(px, py + 9, 16, 3, 0x000000, 0.2).setDepth(1.7));
              }
            }
          } else {
            const touchesOutside =
              x === 0 ||
              x === map.width - 1 ||
              y === 0 ||
              y === map.height - 1 ||
              nT === "void" ||
              sT === "void" ||
              wT === "void" ||
              eT === "void" ||
              tileAt(x - 1, y - 1) === "void" ||
              tileAt(x + 1, y - 1) === "void" ||
              tileAt(x - 1, y + 1) === "void" ||
              tileAt(x + 1, y + 1) === "void";

            if (!touchesOutside) {
              const depth = y * TILE_SIZE + 12;
              // 2. Interior Horizontal Partition Wall Face (south-facing wallpapered wall + baseboard!)
              if (isInteriorFloor(sT) && nT === "wall") {
                drawThemeWallFace(1, depth);
                this.staticGroup.push(this.scene.add.rectangle(px, py + 7, 16, 2, 0x361e10).setDepth(depth + 0.3));
                this.staticGroup.push(this.scene.add.rectangle(px, py + 10, 16, 4, 0x000000, 0.2).setDepth(1.4));
                // Clean 2px vertical edge cap where horizontal wall ends at an open doorway!
                if (isInteriorFloor(wT)) {
                  this.staticGroup.push(this.scene.add.rectangle(px - 7, py, 2, 16, 0x0d0907).setDepth(depth + 0.35));
                }
                if (isInteriorFloor(eT)) {
                  this.staticGroup.push(this.scene.add.rectangle(px + 7, py, 2, 16, 0x0d0907).setDepth(depth + 0.35));
                }
              } else if (sT === "wall" && isInteriorFloor(tileAt(x, y + 2))) {
                // 3. Sleek 6px Stardew Cutaway Cap atop a horizontal partition wall (north floor continues cleanly behind it!)
                if (isInteriorFloor(nT)) {
                  drawFloorSprite(x, y, nT!, 0);
                }
                this.staticGroup.push(this.scene.add.rectangle(px, py + 5, 16, 6, 0x0d0907).setDepth(depth));
                this.staticGroup.push(this.scene.add.rectangle(px, py + 5, 16, 3.5, 0x3a2619).setDepth(depth + 0.1));
                this.staticGroup.push(this.scene.add.rectangle(px, py + 4, 16, 1, 0x593b27).setDepth(depth + 0.15));
                // Clean vertical dark cap end-borders where horizontal beam meets an open doorway!
                if (isInteriorFloor(wT)) {
                  this.staticGroup.push(this.scene.add.rectangle(px - 7.25, py + 5, 1.5, 6, 0x0d0907).setDepth(depth + 0.2));
                }
                if (isInteriorFloor(eT)) {
                  this.staticGroup.push(this.scene.add.rectangle(px + 7.25, py + 5, 1.5, 6, 0x0d0907).setDepth(depth + 0.2));
                }
              }
            } else {
              // 4. Sleek 6px Stardew Outer Cutaway Wall Frame (hugs room floor, north wall & interior partition ends!)
              const isRoomSide = (nx: number, ny: number): boolean => {
                const t = tileAt(nx, ny);
                if (isInteriorFloor(t)) return true;
                if (t !== "wall") return false;
                if (ny >= 1 && ny <= 2 && nx >= 1 && nx <= map.width - 2) return true;
                // Only match true interior horizontal partition walls (sandwiched between two room floors!)
                const isPartitionCap =
                  isInteriorFloor(tileAt(nx, ny - 1)) &&
                  tileAt(nx, ny + 1) === "wall" &&
                  isInteriorFloor(tileAt(nx, ny + 2));
                const isPartitionFace =
                  isInteriorFloor(tileAt(nx, ny + 1)) &&
                  tileAt(nx, ny - 1) === "wall" &&
                  isInteriorFloor(tileAt(nx, ny - 2));
                return isPartitionCap || isPartitionFace;
              };
              const adjE = isRoomSide(x + 1, y);
              // Skip outer west rim if a sleek thinWall already runs straight down this exact seam!
              const adjW = isRoomSide(x - 1, y) && !hasThinWallAtSeam(x, y);
              const adjN = isInteriorFloor(nT);
              const adjS = isInteriorFloor(sT);
              const sideDepth = y * TILE_SIZE + 2;
              const southRimDepth = y * TILE_SIZE + 6;

              if (adjE) {
                this.staticGroup.push(this.scene.add.rectangle(px + 5, py, 6, 16, 0x0d0907).setDepth(sideDepth));
                this.staticGroup.push(this.scene.add.rectangle(px + 5, py, 3.5, 16, 0x3a2619).setDepth(sideDepth + 0.1));
                this.staticGroup.push(this.scene.add.rectangle(px + 6.5, py, 1, 16, 0x593b27).setDepth(sideDepth + 0.15));
              }
              if (adjW) {
                this.staticGroup.push(this.scene.add.rectangle(px - 5, py, 6, 16, 0x0d0907).setDepth(sideDepth));
                this.staticGroup.push(this.scene.add.rectangle(px - 5, py, 3.5, 16, 0x3a2619).setDepth(sideDepth + 0.1));
                this.staticGroup.push(this.scene.add.rectangle(px - 6.5, py, 1, 16, 0x593b27).setDepth(sideDepth + 0.15));
              }
              if (adjN) {
                this.staticGroup.push(this.scene.add.rectangle(px, py - 5, 16, 6, 0x0d0907).setDepth(southRimDepth));
                this.staticGroup.push(this.scene.add.rectangle(px, py - 5, 16, 3.5, 0x3a2619).setDepth(southRimDepth + 0.1));
                this.staticGroup.push(this.scene.add.rectangle(px, py - 6.5, 16, 1, 0x593b27).setDepth(southRimDepth + 0.15));
              }
              if (adjS) {
                this.staticGroup.push(this.scene.add.rectangle(px, py + 5, 16, 6, 0x0d0907).setDepth(2.1));
                this.staticGroup.push(this.scene.add.rectangle(px, py + 5, 16, 3.5, 0x3a2619).setDepth(2.2));
                this.staticGroup.push(this.scene.add.rectangle(px, py + 6.5, 16, 1, 0x593b27).setDepth(2.25));
              }
              // Crisp 6x6 dark corner caps where outer vertical & horizontal rims join!
              const seFloor = isInteriorFloor(tileAt(x + 1, y + 1)) || (y === 0 && x === 0);
              const swFloor = isInteriorFloor(tileAt(x - 1, y + 1)) || (y === 0 && x === map.width - 1);
              const neFloor = isInteriorFloor(tileAt(x + 1, y - 1));
              const nwFloor = isInteriorFloor(tileAt(x - 1, y - 1)) && !hasThinWallAtSeam(x, y - 1);
              if (seFloor && !adjE && !adjS) {
                this.staticGroup.push(this.scene.add.rectangle(px + 5, py + 5, 6, 6, 0x0d0907).setDepth(2.1));
                this.staticGroup.push(this.scene.add.rectangle(px + 5, py + 5, 3.5, 3.5, 0x3a2619).setDepth(2.2));
              }
              if (swFloor && !adjW && !adjS) {
                this.staticGroup.push(this.scene.add.rectangle(px - 5, py + 5, 6, 6, 0x0d0907).setDepth(2.1));
                this.staticGroup.push(this.scene.add.rectangle(px - 5, py + 5, 3.5, 3.5, 0x3a2619).setDepth(2.2));
              }
              if (neFloor && !adjE && !adjN) {
                this.staticGroup.push(this.scene.add.rectangle(px + 5, py - 5, 6, 6, 0x0d0907).setDepth(southRimDepth));
                this.staticGroup.push(this.scene.add.rectangle(px + 5, py - 5, 3.5, 3.5, 0x3a2619).setDepth(southRimDepth + 0.1));
              }
              if (nwFloor && !adjW && !adjN) {
                this.staticGroup.push(this.scene.add.rectangle(px - 5, py - 5, 6, 6, 0x0d0907).setDepth(southRimDepth));
                this.staticGroup.push(this.scene.add.rectangle(px - 5, py - 5, 3.5, 3.5, 0x3a2619).setDepth(southRimDepth + 0.1));
              }
            }
          }
        }
      }
    }

    // 1b. Sleek 6px Stardew-Style Thin Vertical Partition Walls (zero wasted floor tiles!)
    if (map.isIndoor && map.thinWalls) {
      for (const tw of map.thinWalls) {
        const lx = tw.x * TILE_SIZE;
        const connectsTop = tw.y === 1;
        const connectsBottom = tileAt(tw.x, tw.y + tw.len) === "wall" || tileAt(tw.x - 1, tw.y + tw.len) === "wall";
        const y0 = connectsTop ? tw.y * TILE_SIZE - 6 : tw.y * TILE_SIZE;
        const y1 = connectsBottom ? (tw.y + tw.len) * TILE_SIZE + 6 : (tw.y + tw.len) * TILE_SIZE;
        const totalH = y1 - y0;
        const midY = (y0 + y1) * 0.5;
        // Draw crisp 6px Stardew dark cutaway wall + subtle shadow cast onto right-side floor
        const wallDepth = (tw.y + tw.len) * TILE_SIZE + 8;
        this.staticGroup.push(this.scene.add.rectangle(lx, midY, 6, totalH, 0x0d0907).setDepth(wallDepth));
        this.staticGroup.push(this.scene.add.rectangle(lx, midY, 3.5, totalH - 2, 0x3a2619).setDepth(wallDepth + 0.1));
        this.staticGroup.push(this.scene.add.rectangle(lx - 0.5, midY, 1, totalH - 2, 0x593b27).setDepth(wallDepth + 0.15));
        // Soft floor shadow along the right side of the partition (only over floor rows y>=3)
        const shadY0 = Math.max(3 * TILE_SIZE, tw.y * TILE_SIZE);
        const shadY1 = (tw.y + tw.len) * TILE_SIZE;
        if (shadY1 > shadY0) {
          this.staticGroup.push(
            this.scene.add
              .rectangle(lx + 4.5, (shadY0 + shadY1) * 0.5, 3, shadY1 - shadY0, 0x000000, 0.16)
              .setDepth(1.25)
          );
        }
        // Clean doorway jamb end-cap where an interior thin wall ends above an open doorway!
        if (!connectsBottom) {
          this.staticGroup.push(this.scene.add.rectangle(lx, y1 + 1.5, 6, 3, 0x26170e).setDepth(wallDepth + 0.2));
          this.staticGroup.push(this.scene.add.rectangle(lx, y1 + 4, 6, 3, 0x000000, 0.18).setDepth(1.25));
        }
      }
    }

    // 2. REAL Cute Fantasy Bridges (wooden log bridge with handrails & carved stone arch bridge!)
    for (const br of map.bridges) {
      if (br.kind === "wood_v") {
        // 48x56 vertical wooden bridge spanning 3 tiles wide across the creek!
        const sp = this.scene.add
          .image(br.tx * TILE_SIZE, br.ty * TILE_SIZE + 4, "bridge_wood_1", "bridge_wood_v")
          .setOrigin(0, 0)
          .setDepth(3);
        this.staticGroup.push(sp);
      } else if (br.kind === "wood_h") {
        const sp = this.scene.add
          .image(br.tx * TILE_SIZE, br.ty * TILE_SIZE, "bridge_wood_1", "bridge_wood_h")
          .setOrigin(0, 0)
          .setDepth(3);
        this.staticGroup.push(sp);
      } else if (br.kind === "stone_h") {
        // 128x72 carved stone arch bridge spanning 8 tiles across Town River!
        const sp = this.scene.add
          .image(br.tx * TILE_SIZE, br.ty * TILE_SIZE + 2, "bridge_stone_h", "stone_bridge_full")
          .setOrigin(0, 0)
          .setDepth(3);
        this.staticGroup.push(sp);
      }
    }

    // 3. Buildings
    for (const b of map.buildings) {
      const bx = b.tx * TILE_SIZE;
      const by = (b.ty + 1) * TILE_SIZE;
      const sp =
        b.frame !== undefined
          ? this.scene.add.sprite(bx, by, b.textureKey, b.frame).setOrigin(0, 1)
          : this.scene.add.image(bx, by, b.textureKey).setOrigin(0, 1);
      sp.setDepth(by - 2);
      if (isWinter) sp.setTint(0xf0f6ff);
      this.staticGroup.push(sp);

      if (b.chimneyOffset) {
        const smoke = this.scene.add
          .sprite(bx + b.chimneyOffset.dx * TILE_SIZE, by + b.chimneyOffset.dy * TILE_SIZE, "chimney_smoke")
          .play("chimney_puff")
          .setDepth(by + 20);
        this.staticGroup.push(smoke);
      }

      if (b.windmillSailOffset) {
        const sail = this.scene.add
          .sprite(bx + b.windmillSailOffset.dx * TILE_SIZE, by + b.windmillSailOffset.dy * TILE_SIZE, "windmill_sail_anim")
          .play("windmill_spin")
          .setDepth(by + 12);
        this.staticGroup.push(sail);
      }

      if (b.glowOffsets) {
        for (const g of b.glowOffsets) {
          this.glowLights.push({
            x: bx + g.dx * TILE_SIZE,
            y: by + g.dy * TILE_SIZE,
            radius: g.radius ?? 50,
            color: 0xffc864,
          });
        }
      }
    }

    // 3b. Animated Exterior Building Door Overlays (swings open with warm indoor light spill!)
    if (!map.isIndoor) {
      for (const w of map.warps) {
        if (!w.isDoor || !w.doorVisual) continue;
        const darkBg = this.scene.add.rectangle(0, -8, 12, 15, 0x1e110a);
        const warmGlow = this.scene.add.rectangle(0, -7, 10, 13, 0xffd275, 0.55);
        const floorSpill = this.scene.add.rectangle(0, 4, 14, 7, 0xffd275, 0.25);
        const leaf = this.scene.add
          .sprite(0, 0, "prop_wood_door_anim", 0)
          .setOrigin(0.5, 1)
          .setDisplaySize(13, 16);
        const container = this.scene.add
          .container(w.doorVisual.x, w.doorVisual.y, [floorSpill, darkBg, warmGlow, leaf])
          .setDepth(w.doorVisual.depth)
          .setVisible(false);
        this.doorOverlays.set(w.id, { container, leaf, warmGlow, floorSpill });
      }
    }

    // Build lookup sets for FULL 4-bit autotiling on wooden fences, stone fences, white fences & hedges!
    const hedgeCoords = new Set<string>();
    const wfCoords = new Set<string>();
    const woodFenceCoords = new Set<string>();
    const stoneFenceCoords = new Set<string>();
    for (const p of map.props) {
      const k = `${p.tx},${p.ty}`;
      if (p.kind === "hedge") hedgeCoords.add(k);
      if (p.kind === "white_fence") wfCoords.add(k);
      if (p.kind === "fence_h" || p.kind === "fence_v") woodFenceCoords.add(k);
      if (p.kind === "stone_fence") stoneFenceCoords.add(k);
    }

    // 4. Scenic Props & Wildlife
    for (const p of map.props) {
      const px = p.tx * TILE_SIZE + 8;
      const py = p.ty * TILE_SIZE + 14;
      const depth = p.ty * TILE_SIZE + 12;

      switch (p.kind) {
        case "shipping_bin": {
          const sp = this.scene.add.sprite(px, py - 2, "prop_gold_chest", 0).setOrigin(0.5, 0.8).setDepth(depth);
          const lbl = this.scene.add
            .text(px, py - 18, "SHIP", {
              fontFamily: "PixelFont, monospace",
              fontSize: "7px",
              color: "#ffe787",
              stroke: "#2a1b0e",
              strokeThickness: 2,
            })
            .setOrigin(0.5)
            .setResolution(2)
            .setDepth(depth + 1);
          this.staticGroup.push(sp, lbl);
          break;
        }
        case "mailbox": {
          // Stardew-inspired cozy farmhouse mailbox right outside the front porch!
          const post = this.scene.add.image(px, py + 2, "prop_signs", "sign_tall").setOrigin(0.5, 0.88).setDepth(depth);
          const box = this.scene.add.rectangle(px, py - 15, 11, 7, 0x4b709c).setStrokeStyle(1, 0x1d2b3b).setDepth(depth + 0.5);
          const roof = this.scene.add.rectangle(px, py - 19, 13, 2, 0x7398c4).setDepth(depth + 0.6);
          const flag = this.scene.add.rectangle(px + 6, py - 16, 2, 4, 0xe04f3d).setDepth(depth + 0.7);
          // Crisp static unread letter indicator badge (toggles off once letters are read!)
          const envBg = this.scene.add.rectangle(0, 0, 12, 9, 0xfff5d6).setStrokeStyle(1, 0x3b2213);
          const envFlap = this.scene.add.rectangle(0, -1, 8, 1.5, 0xd49a45);
          const envSeal = this.scene.add.rectangle(0, 1, 2.5, 2.5, 0xd9483b);
          const badge = this.scene.add.container(px, py - 28, [envBg, envFlap, envSeal]).setDepth(depth + 2);
          this.mailboxBadge = badge;
          this.staticGroup.push(post, box, roof, flag, badge);
          break;
        }
        case "farm_bell": {
          // Rustic wrought-iron Farm Bell post beside the pasture gate (rings to gather all animals!)
          const post = this.scene.add.image(px + 2, py + 2, "prop_signs", "hanging_post").setOrigin(0.5, 0.9).setDepth(depth);
          const bellBody = this.scene.add.rectangle(px - 6, py - 21, 7, 6, 0xf2c144).setStrokeStyle(1, 0x5c3712).setDepth(depth + 0.5);
          const bellRim = this.scene.add.rectangle(px - 6, py - 18, 9, 2, 0xffdf78).setDepth(depth + 0.6);
          const clapper = this.scene.add.rectangle(px - 6, py - 16, 2, 2, 0x5c3712).setDepth(depth + 0.6);
          this.staticGroup.push(post, bellBody, bellRim, clapper);
          break;
        }
        case "lantern": {
          const sp = this.scene.add.sprite(px, py + 2, "lantern_posts", 0).play("lantern_flicker").setOrigin(0.5, 0.92).setDepth(depth);
          this.staticGroup.push(sp);
          this.glowLights.push({ x: px, y: py - 24, radius: 66, color: 0xffbf57 });
          break;
        }
        case "sign": {
          const sp = this.scene.add.sprite(px, py, "prop_signs", 0).setOrigin(0.5, 0.85).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "well": {
          // 32x48 well spanning 2 tiles (p.tx .. p.tx+1) -> center at px + 8!
          const sp = this.scene.add.image(px + 8, py + 2, "prop_well").setOrigin(0.5, 0.88).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "hay": {
          const sp = this.scene.add.sprite(px, py, "prop_hay", 0).setOrigin(0.5, 0.8).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "trough": {
          // 32x16 trough spanning 2 tiles (p.tx .. p.tx+1) -> center at px + 8!
          const sp = this.scene.add.image(px + 8, py - 4, "prop_trough", "filled_trough").setOrigin(0.5, 0.7).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "bench": {
          // 32x32 wooden bench spanning 2 tiles (p.tx .. p.tx+1) -> center at px + 8!
          const sp = this.scene.add.sprite(px + 8, py + 2, "prop_benches", 1).setOrigin(0.5, 0.78).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "fountain": {
          // 32x48 fountain spanning 2 tiles (p.tx .. p.tx+1) -> center at px + 8!
          const sp = this.scene.add.sprite(px + 8, py + 4, "prop_fountain_anim").play("fountain_splash").setOrigin(0.5, 0.88).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "boat": {
          const sp = this.scene.add.sprite(px, py, "prop_boat_anim").play("boat_bob").setOrigin(0.5, 0.6).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "bunting": {
          const sp = this.scene.add.sprite(px, py, "prop_bunting_anim").play("bunting_wave").setOrigin(0.5, 0.8).setDepth(depth + 10);
          this.staticGroup.push(sp);
          break;
        }
        case "waterfall": {
          // Centered cleanly on the 6-tile river (tx=30..31) & flush against the 3-row northern cliff!
          const sp = this.scene.add
            .sprite(px + 8, (p.ty - 3) * TILE_SIZE - 16, "waterfall_anim")
            .play("waterfall_flow")
            .setOrigin(0.5, 0)
            .setDepth(2);
          this.staticGroup.push(sp);
          break;
        }
        case "flower_barrel": {
          const names = ["barrel_green", "barrel_purple", "barrel_red", "barrel_pink", "barrel_blue"];
          const sp = this.scene.add
            .image(px, py + 2, "prop_barrels", names[(p.variant ?? 1) % names.length])
            .setOrigin(0.5, 0.88)
            .setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "wood_pile": {
          const sp = this.scene.add.image(px, py + 2, "outdoor_decor", "wood_pile").setOrigin(0.5, 0.88).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "beehive": {
          const sp = this.scene.add.image(px, py - 2, "prop_beehive").setOrigin(0.5, 0.82).setDepth(depth);
          const bee1 = this.scene.add.sprite(px - 6, py - 14, "ani_bee").play("bee_buzz").setScale(0.75).setDepth(depth + 20);
          const bee2 = this.scene.add.sprite(px + 8, py - 10, "ani_bee").play("bee_buzz").setScale(0.7).setFlipX(true).setDepth(depth + 20);
          this.scene.tweens.add({ targets: bee1, x: px + 8, y: py - 18, duration: 1800, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
          this.scene.tweens.add({ targets: bee2, x: px - 6, y: py - 14, duration: 1500, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
          this.staticGroup.push(sp, bee1, bee2);
          break;
        }
        case "nest": {
          // Grounded straw chicken nest with eggs!
          const sp = this.scene.add.sprite(px, py - 4, "prop_nests", ((p.variant ?? 2) % 4) * 3 + 2).setDepth(4);
          this.staticGroup.push(sp);
          break;
        }
        case "hedge": {
          const n = hedgeCoords.has(`${p.tx},${p.ty - 1}`);
          const s = hedgeCoords.has(`${p.tx},${p.ty + 1}`);
          const frame = n && s ? 4 : n ? 8 : s ? 0 : 12;
          const sp = this.scene.add.sprite(px, py - 6, "hedge_tiles", frame).setDepth(depth);
          if (isWinter) sp.setTint(winterTint);
          this.staticGroup.push(sp);
          break;
        }
        case "white_fence": {
          const w = wfCoords.has(`${p.tx - 1},${p.ty}`);
          const e = wfCoords.has(`${p.tx + 1},${p.ty}`);
          // White_Fence.png (80x80 = 5x5 of 16x16): row 0 cols 1,2,3 = horizontal white picket left/mid/right!
          const frame = w && e ? 2 : e ? 1 : w ? 3 : 22;
          const sp = this.scene.add.sprite(px, py - 6, "white_fence_sheet", frame).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "fruit_tree": {
          const keys = ["tree_apple", "tree_peach", "tree_cherry"];
          const sp = this.scene.add.image(px, py + 2, keys[(p.variant ?? 0) % keys.length]).setOrigin(0.5, 0.92).setDepth(depth);
          if (seasonalFoliageTint !== 0xffffff) sp.setTint(seasonalFoliageTint);
          this.staticGroup.push(sp);
          break;
        }
        case "small_tree": {
          const key = (p.variant ?? 0) % 2 === 0 ? "tree_med_oak" : "tree_med_birch";
          const sp = this.scene.add.sprite(px, py + 2, key, 1).setOrigin(0.5, 0.9).setDepth(depth);
          if (seasonalFoliageTint !== 0xffffff) sp.setTint(seasonalFoliageTint);
          this.staticGroup.push(sp);
          break;
        }
        case "swim_duck": {
          const sp = this.scene.add.sprite(px, py - 4, "ani_duck").play("duck_swim").setDepth(3);
          this.scene.tweens.add({ targets: sp, x: px + 18, duration: 3600, yoyo: true, repeat: -1, ease: "Sine.easeInOut", onYoyo: () => sp.setFlipX(true), onRepeat: () => sp.setFlipX(false) });
          this.staticGroup.push(sp);
          break;
        }
        case "swim_swan": {
          const sp = this.scene.add.sprite(px, py - 4, "ani_swan").play("swan_swim").setDepth(3);
          this.scene.tweens.add({ targets: sp, x: px + 22, duration: 4800, yoyo: true, repeat: -1, ease: "Sine.easeInOut", onYoyo: () => sp.setFlipX(true), onRepeat: () => sp.setFlipX(false) });
          this.staticGroup.push(sp);
          break;
        }
        case "pond_frog": {
          const sp = this.scene.add.sprite(px, py - 8, "ani_frog").play("frog_idle").setDepth(4);
          this.staticGroup.push(sp);
          break;
        }
        case "water_rock": {
          const sp = this.scene.add.sprite(px, py - 6, "anim_water_rock").play("water_rock_rip").setDepth(2);
          this.staticGroup.push(sp);
          break;
        }
        case "bed": {
          const row = (p.variant ?? 0) % 6;
          const sp = this.scene.add.sprite(px, py + 2, "prop_beds", row * 7 + 2).setOrigin(0.5, 0.85).setDepth(depth - 2);
          this.staticGroup.push(sp);
          break;
        }
        case "fireplace": {
          const sp = this.scene.add.sprite(px + 8, py + 8, "prop_fireplace_anim").play("fireplace_burn").setOrigin(0.5, 0.88).setDepth(depth);
          this.fireplaces.push({ tx: p.tx, ty: p.ty, sprite: sp, lit: true });
          this.staticGroup.push(sp);
          this.glowLights.push({ x: px + 8, y: py - 2, radius: 78, color: 0xff9b42 });
          break;
        }
        case "window": {
          // Crisp blue-sky window panes (no white washout orb!) + subtle floor daylight patch!
          const wx = px + (p.offsetX ?? 0);
          const wy = py + (p.offsetY ?? 0);
          const sp = this.scene.add.image(wx, wy + 6, "prop_windows", "win_day").setOrigin(0.5, 0.5).setDepth(2.5);
          const sunPatch = this.scene.add.rectangle(wx, wy + 31, 16, 18, 0xfff3c8, 0.13).setDepth(0.75);
          this.interiorWindows.push(sp);
          this.windowSunPatches.push(sunPatch);
          this.staticGroup.push(sp, sunPatch);
          break;
        }
        case "bookshelf": {
          // 32x32 colorful bookshelf spanning 2 tiles (p.tx .. p.tx+1)
          const sp = this.scene.add.image(px + 8, py + 2, "prop_bookshelves", "bookshelf_full").setOrigin(0.5, 0.88).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "rug": {
          // Native 1.0x crisp 48x48 (3x3 tile) rug (supports optional offsetX/offsetY for exact 2-tile alignment!)
          const band = Math.max(0, Math.min(7, p.variant ?? 7));
          const sp = this.scene.add
            .image(px + (p.offsetX ?? 0), py - 6 + (p.offsetY ?? 0), "prop_carpets", `rug_${band}`)
            .setOrigin(0.5, 0.5)
            .setDepth(1);
          this.staticGroup.push(sp);
          break;
        }
        case "rug_round": {
          // Native 1.0x crisp 32x32 (2x2 tile) ornate round medallion rug!
          const band = Math.max(0, Math.min(7, p.variant ?? 7));
          const sp = this.scene.add
            .image(px + 8 + (p.offsetX ?? 0), py + 2 + (p.offsetY ?? 0), "prop_carpets", `rug_round_${band}`)
            .setOrigin(0.5, 0.5)
            .setDepth(1);
          this.staticGroup.push(sp);
          break;
        }
        case "rug_oval": {
          // Native 1.0x crisp 32x24 woven oval accent rug!
          const band = Math.max(0, Math.min(7, p.variant ?? 4));
          const sp = this.scene.add
            .image(px + (p.offsetX ?? 0), py - 6 + (p.offsetY ?? 0), "prop_carpets", `rug_oval_${band}`)
            .setOrigin(0.5, 0.5)
            .setDepth(1);
          this.staticGroup.push(sp);
          break;
        }
        case "table": {
          // Complete 34x33 oak dining table centered cleanly on its 2-tile footprint (p.tx .. p.tx+1, p.ty)
          const sp = this.scene.add.image(px + 8, py + 3, "prop_tables", "wood_table").setOrigin(0.5, 0.82).setDepth(depth + 1);
          this.staticGroup.push(sp);
          break;
        }
        case "chair": {
          const frame = (p.variant ?? 0) === 0 ? "chair_right" : "chair_left";
          const sp = this.scene.add.image(px, py + 1, "prop_chairs", frame).setOrigin(0.5, 0.82).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "sofa": {
          const sp = this.scene.add.image(px + 8, py + 2, "prop_chairs", "sofa_warm").setOrigin(0.5, 0.82).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "doormat": {
          const band = Math.max(0, Math.min(7, p.variant ?? 7));
          const sp = this.scene.add.image(px + 8, py - 5, "prop_carpets", `mat_${band}`).setOrigin(0.5, 0.5).setDepth(1.2);
          this.staticGroup.push(sp);
          break;
        }
        case "counter": {
          const v = (p.variant ?? 0) % 3;
          const sp = this.scene.add.image(px + 8, py + 1, "prop_furniture_other", `counter_${v}`).setOrigin(0.5, 0.88).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "desk": {
          const v = (p.variant ?? 0) % 2;
          const sp = this.scene.add.image(px + 8, py + 2, "prop_furniture_other", `desk_${v}`).setOrigin(0.5, 0.88).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "wardrobe": {
          const v = (p.variant ?? 0) % 3;
          const sp = this.scene.add.image(px + 8, py + 2, "prop_furniture_other", `wardrobe_${v}`).setOrigin(0.5, 0.9).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "nightstand": {
          const v = (p.variant ?? 0) % 3;
          const sp = this.scene.add.image(px, py - 1, "prop_furniture_other", `nightstand_${v}`).setOrigin(0.5, 0.85).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "cabinet": {
          const v = (p.variant ?? 0) % 3;
          const sp = this.scene.add.image(px, py + 2, "prop_furniture_other", `cabinet_${v}`).setOrigin(0.5, 0.9).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "stove": {
          const v = (p.variant ?? 0) % 3;
          const sp = this.scene.add.image(px, py + 2, "prop_kitchen", `stove_${v}`).setOrigin(0.5, 0.9).setDepth(depth);
          this.staticGroup.push(sp);
          if (v !== 2) this.glowLights.push({ x: px, y: py - 8, radius: 46, color: 0xff9a44 });
          break;
        }
        case "sink": {
          const v = (p.variant ?? 0) % 3;
          const sp = this.scene.add.image(px, py + 2, "prop_kitchen", `sink_${v}`).setOrigin(0.5, 0.9).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "fridge": {
          const sp = this.scene.add.image(px, py + 2, "prop_kitchen", "fridge_notes").setOrigin(0.5, 0.9).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "pot_rack": {
          const sp = this.scene.add.image(px + 4, py + 6, "prop_kitchen", "pot_rack").setOrigin(0.5, 0.5).setDepth(2.6);
          this.staticGroup.push(sp);
          break;
        }
        case "clock_tall": {
          const sp = this.scene.add.image(px, py + 2, "prop_clocks", "clock_tall").setOrigin(0.5, 0.9).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "clock_wall": {
          const v = (p.variant ?? 0) % 4;
          const sp = this.scene.add
            .image(px + (p.offsetX ?? 0), py + 6 + (p.offsetY ?? 0), "prop_clocks", `clock_${v}`)
            .setOrigin(0.5, 0.5)
            .setDepth(2.6);
          this.staticGroup.push(sp);
          break;
        }
        case "lamp": {
          const v = (p.variant ?? 0) % 4;
          const sp = this.scene.add.image(px, py + 2, "prop_standing_lamps", `lamp_${v}`).setOrigin(0.5, 0.9).setDepth(depth);
          this.staticGroup.push(sp);
          this.glowLights.push({ x: px, y: py - 18, radius: 48, color: 0xffd27a });
          break;
        }
        case "table_lamp": {
          const v = (p.variant ?? 0) % 4;
          const sp = this.scene.add.image(px, py - 10, "prop_standing_lamps", `table_lamp_${v}`).setOrigin(0.5, 0.88).setScale(0.75).setDepth(depth + 4);
          this.staticGroup.push(sp);
          this.glowLights.push({ x: px, y: py - 18, radius: 34, color: 0xffd27a });
          break;
        }
        case "painting": {
          // Hang cleanly on either outer north wall (y=1) OR south-facing interior partition wall (y>=4)!
          const paintDepth = p.ty <= 2 ? 2.6 : p.ty * TILE_SIZE + 13;
          const paintY = p.ty <= 2 ? py - 1 : py - 4;
          const sp = this.scene.add
            .image(px + (p.offsetX ?? 0), paintY + (p.offsetY ?? 0), "prop_indoor_decor", "painting")
            .setOrigin(0.5, 0.5)
            .setDepth(paintDepth);
          this.staticGroup.push(sp);
          break;
        }
        case "piano": {
          const sp = this.scene.add.image(px + 8, py + 2, "prop_furniture_other", "piano").setOrigin(0.5, 0.9).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "guitar": {
          const sp = this.scene.add.image(px, py + 2, "prop_furniture_other", "guitar").setOrigin(0.5, 0.88).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "anvil": {
          const sp = this.scene.add.sprite(px, py - 2, "prop_anvil_anim").play("anvil_gleam").setOrigin(0.5, 0.78).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "furnace": {
          const sp = this.scene.add.sprite(px, py + 2, "prop_furnace_anim").play("furnace_roar").setOrigin(0.5, 0.9).setDepth(depth);
          this.staticGroup.push(sp);
          this.glowLights.push({ x: px, y: py - 8, radius: 84, color: 0xff7b29 });
          break;
        }
        case "grindstone": {
          const sp = this.scene.add.image(px, py - 2, "prop_indoor_decor", "grindstone").setOrigin(0.5, 0.8).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "crate": {
          const sp = this.scene.add.image(px, py - 2, "prop_indoor_decor", "crate").setOrigin(0.5, 0.8).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "barrel_produce": {
          const sp = this.scene.add.image(px, py + 1, "prop_indoor_decor", "barrel_produce").setOrigin(0.5, 0.86).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "barrel_water": {
          const sp = this.scene.add.image(px, py + 1, "prop_indoor_decor", "barrel_water").setOrigin(0.5, 0.86).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "barrel_fish": {
          const sp = this.scene.add.image(px, py + 1, "prop_indoor_decor", "barrel_fish").setOrigin(0.5, 0.86).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "keg": {
          const sp = this.scene.add.image(px, py + 2, "prop_indoor_decor", "keg").setOrigin(0.5, 0.88).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "stool": {
          const sp = this.scene.add.image(px, py - 2, "prop_indoor_decor", "stool").setOrigin(0.5, 0.8).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "indoor_bench": {
          const sp = this.scene.add.image(px + 8, py - 2, "prop_indoor_decor", "indoor_bench").setOrigin(0.5, 0.8).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "indoor_sign": {
          const sp = this.scene.add.image(px, py - 1, "prop_indoor_decor", "indoor_sign").setOrigin(0.5, 0.82).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "table_item": {
          const v = (p.variant ?? 0) % 6;
          const sp = this.scene.add.image(px, py - 10, "prop_placeable_deco", `item_${v}`).setOrigin(0.5, 0.5).setScale(0.76).setDepth(depth + 5);
          this.staticGroup.push(sp);
          if (v === 2) {
            this.glowLights.push({ x: px, y: py - 12, radius: 28, color: 0xffcc66 });
          }
          break;
        }
        case "plant": {
          // Cozy leafy house plants & flowers (cols 2, 4, 5, 7 in House_Plants.png — NOT 4 desert cacti!)
          const cols = [2, 4, 5, 7];
          const sp = this.scene.add.sprite(px, py + 2, "prop_plants", cols[(p.variant ?? 0) % cols.length]).setOrigin(0.5, 0.88).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "flower": {
          const anim = (p.variant ?? 0) % 2 === 0 ? "flower_sway_1" : "flower_sway_2";
          const tex = (p.variant ?? 0) % 2 === 0 ? "anim_flower_1" : "anim_flower_2";
          const sp = this.scene.add.sprite(px, py - 6, tex).play(anim).setDepth(3);
          if (isWinter) sp.setTint(winterTint).setAlpha(0.5);
          else if (isAutumn) sp.setTint(0xf5d496);
          this.meadowFlowerCoords.add(`${p.tx},${p.ty}`);
          this.staticGroup.push(sp);
          break;
        }
        case "lilypad": {
          const sp = this.scene.add.sprite(px, py - 6, "anim_lilypad").play("lilypad_bob").setDepth(2);
          this.staticGroup.push(sp);
          break;
        }
        case "cattail": {
          const sp = this.scene.add.sprite(px, py - 6, "anim_cattail").play("cattail_sway").setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "fence_h":
        case "fence_v": {
          // FULL 4-bit autotiled wooden pasture fences (clean L-corners & capped gateposts!)
          let mask = 0;
          if (woodFenceCoords.has(`${p.tx},${p.ty - 1}`)) mask |= 1;
          if (woodFenceCoords.has(`${p.tx + 1},${p.ty}`)) mask |= 2;
          if (woodFenceCoords.has(`${p.tx},${p.ty + 1}`)) mask |= 4;
          if (woodFenceCoords.has(`${p.tx - 1},${p.ty}`)) mask |= 8;
          const sp = this.scene.add.sprite(px, py - 6, "fences_sheet", FENCE_4BIT_FRAME[mask] ?? 12).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "stone_fence": {
          // FULL 4-bit autotiled low town stone balcony / garden wall!
          let mask = 0;
          if (stoneFenceCoords.has(`${p.tx},${p.ty - 1}`)) mask |= 1;
          if (stoneFenceCoords.has(`${p.tx + 1},${p.ty}`)) mask |= 2;
          if (stoneFenceCoords.has(`${p.tx},${p.ty + 1}`)) mask |= 4;
          if (stoneFenceCoords.has(`${p.tx - 1},${p.ty}`)) mask |= 8;
          const sp = this.scene.add.sprite(px, py - 6, "stone_fence_sheet", FENCE_4BIT_FRAME[mask] ?? 12).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "bush": {
          const frames = [84, 86, 87, 88];
          const sp = this.scene.add
            .sprite(px, py - 2, "outdoor_decor", frames[(p.variant ?? 0) % frames.length])
            .setOrigin(0.5, 0.82)
            .setDepth(depth);
          if (seasonalFoliageTint !== 0xffffff) sp.setTint(seasonalFoliageTint);
          this.staticGroup.push(sp);
          break;
        }
        case "boulder": {
          const frames = [45, 57, 85, 46];
          const sp = this.scene.add
            .sprite(px, py - 2, "outdoor_decor", frames[(p.variant ?? 0) % frames.length])
            .setOrigin(0.5, 0.8)
            .setDepth(depth);
          if (isWinter) sp.setTint(winterTint);
          this.staticGroup.push(sp);
          break;
        }
        case "fallen_log": {
          // 2-tile mossy fallen log / coastal driftwood!
          const frameName = (p.variant ?? 0) % 2 === 0 ? "log_sprout" : "log_plain";
          const sp = this.scene.add.image(px + 8, py - 2, "outdoor_decor", frameName).setOrigin(0.5, 0.78).setDepth(depth);
          if (isWinter) sp.setTint(winterTint);
          this.staticGroup.push(sp);
          break;
        }
        case "stump_decor": {
          const frames = [55, 81];
          const sp = this.scene.add
            .sprite(px, py - 2, "outdoor_decor", frames[(p.variant ?? 0) % frames.length])
            .setOrigin(0.5, 0.8)
            .setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "step_stone": {
          // Real grass-rimmed garden stepping stones (Outdoor_Decor rows 6..7 cols 6..7 — zero blue water outline!)
          const frames = [60, 61, 69, 70];
          const sp = this.scene.add
            .sprite(px, py - 6, "outdoor_decor", frames[(p.variant ?? 0) % frames.length])
            .setDepth(1.2)
            .setAlpha(0.92);
          this.staticGroup.push(sp);
          break;
        }
      }
    }
  }

  public syncFarmland(tilledMap: Map<string, { tx: number; ty: number; watered: boolean }>): void {
    if (this.currentZone !== "farm") {
      this.farmlandSprites.forEach((pair) => {
        pair.dry.setVisible(false);
        pair.wet.setVisible(false);
      });
      return;
    }

    for (const [k, pair] of this.farmlandSprites.entries()) {
      if (!tilledMap.has(k)) {
        pair.dry.destroy();
        pair.wet.destroy();
        this.farmlandSprites.delete(k);
      }
    }

    tilledMap.forEach((tile, key) => {
      let mask = 0;
      if (tilledMap.has(`${tile.tx},${tile.ty - 1}`)) mask |= 1;
      if (tilledMap.has(`${tile.tx + 1},${tile.ty}`)) mask |= 2;
      if (tilledMap.has(`${tile.tx},${tile.ty + 1}`)) mask |= 4;
      if (tilledMap.has(`${tile.tx - 1},${tile.ty}`)) mask |= 8;
      const frame = FARMLAND_4BIT_FRAME[mask] ?? 0;

      let pair = this.farmlandSprites.get(key);
      if (!pair) {
        const px = tile.tx * TILE_SIZE + 8;
        const py = tile.ty * TILE_SIZE + 8;
        const dry = this.scene.add.image(px, py, "farmland_dry", frame).setDepth(4);
        const wet = this.scene.add.image(px, py, "farmland_wet", frame).setDepth(5).setAlpha(0.88);
        pair = { dry, wet };
        this.farmlandSprites.set(key, pair);
      } else {
        pair.dry.setFrame(frame).setVisible(true);
        pair.wet.setFrame(frame);
      }
      pair.wet.setVisible(tile.watered);
    });
  }
}
