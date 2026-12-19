import Phaser from "phaser";
import { MAPS, TILE_SIZE, type Season, type ZoneId } from "@farm/shared";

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

/**
 * Maps 4-bit cardinal neighbor mask (N=1, E=2, S=4, W=8) to FarmLand_Tile.png (7 cols x 8 rows)
 * Verified layout of FarmLand_Tile.png:
 *   (0,0)=0 solo circle
 *   (1..3, 0..2)=3x3 block (top-left=1, top=2, top-right=3, left=8, center=9, right=10, bl=15, b=16, br=17)
 *   (0, 1..3)=vertical strip (top=7, mid=14, bot=21)
 *   (1..3, 3)=horizontal strip (left=22, mid=23, right=24)
 */
const FARMLAND_4BIT_FRAME: Record<number, number> = {
  0: 0, // isolated
  1: 21, // N only (bottom cap of vertical)
  4: 7, // S only (top cap of vertical)
  5: 14, // N+S vertical strip
  2: 22, // E only (left cap of horizontal)
  8: 24, // W only (right cap of horizontal)
  10: 23, // E+W horizontal strip
  6: 1, // S+E -> top-left corner
  12: 3, // S+W -> top-right corner
  3: 15, // N+E -> bottom-left corner
  9: 17, // N+W -> bottom-right corner
  14: 2, // E+S+W -> top edge
  7: 8, // N+E+S -> left edge
  13: 10, // N+S+W -> right edge
  11: 16, // N+E+W -> bottom edge
  15: 9, // N+E+S+W -> center
};

/**
 * 4-bit cardinal mask (N=1, E=2, S=4, W=8) for Fences.png (4x4 grid of 16x16):
 *   Col 0: (0,0)=top-end(S), (0,1)=vert(N+S), (0,2)=bot-end(N), (0,3)=post(solo)
 *   Row 0 cols 1..3: (1,0)=left-end(E), (2,0)=horiz(E+W), (3,0)=right-end(W)
 *   Rows 1..3 cols 1..3: 3x3 box!
 *     (1,1)=S+E, (2,1)=E+S+W, (3,1)=S+W
 *     (1,2)=N+E+S, (2,2)=N+E+S+W, (3,2)=N+S+W
 *     (1,3)=N+E, (2,3)=N+E+W, (3,3)=N+W
 */
export const FENCE_4BIT_FRAME: Record<number, number> = {
  0: 12, // solo post (0,3)
  4: 0, // S only (0,0)
  5: 4, // N+S (0,1)
  1: 8, // N only (0,2)
  2: 1, // E only (1,0)
  10: 2, // E+W (2,0)
  8: 3, // W only (3,0)
  6: 5, // S+E (1,1)
  14: 6, // E+S+W (2,1)
  12: 7, // S+W (3,1)
  7: 9, // N+E+S (1,2)
  15: 10, // all 4 (2,2)
  13: 11, // N+S+W (3,2)
  3: 13, // N+E (1,3)
  11: 14, // N+E+W (2,3)
  9: 15, // N+W (3,3)
};

export class MapRenderer {
  private scene: Phaser.Scene;
  private staticGroup: Phaser.GameObjects.GameObject[] = [];
  private farmlandSprites = new Map<string, { dry: Phaser.GameObjects.Image; wet: Phaser.GameObjects.Image }>();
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
    this.farmlandSprites.forEach((pair) => {
      pair.dry.destroy();
      pair.wet.destroy();
    });
    this.farmlandSprites.clear();
    this.glowLights = [];
  }

  public renderZone(zone: ZoneId, season: Season): void {
    this.clear();
    this.currentZone = zone;
    this.currentSeason = season;

    const map = MAPS[zone];
    const sIdx = SEASON_INDEX[season] || 1;
    const isWinter = season === "winter";
    const winterTint = isWinter ? 0xd9ecff : 0xffffff;

    // 1. Base terrain tiles
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const tile = map.tiles[y][x];
        const px = x * TILE_SIZE + 8;
        const py = y * TILE_SIZE + 8;

        if (tile === "grass") {
          const img = this.scene.add.image(px, py, `grass_mid_${sIdx}`).setDepth(0);
          if (isWinter) img.setTint(winterTint);
          this.staticGroup.push(img);

          // Subtle occasional grass blades detail (deterministic pseudo-random)
          const hash = (x * 73856093) ^ (y * 19349663);
          if ((Math.abs(hash) % 19) === 0 && zone !== "farmhouse") {
            const tuft = this.scene.add
              .image(px, py, `grass_tiles_${sIdx}`, 9 * 16 + (Math.abs(hash) % 3) + 5)
              .setDepth(1)
              .setAlpha(0.75);
            if (isWinter) tuft.setTint(winterTint);
            this.staticGroup.push(tuft);
          }
        } else if (tile === "dirt") {
          const img = this.scene.add.image(px, py, "path_mid").setDepth(0);
          if (isWinter) img.setTint(0xe8edf5);
          this.staticGroup.push(img);

          // Organic curved grass edges where dirt meets grass (using Grass_Tiles_1..4 transparent-center row 0..2 cols 0..2)
          const isG = (gx: number, gy: number) =>
            gy >= 0 && gy < map.height && gx >= 0 && gx < map.width && map.tiles[gy][gx] === "grass";
          const gN = isG(x, y - 1);
          const gS = isG(x, y + 1);
          const gW = isG(x - 1, y);
          const gE = isG(x + 1, y);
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

          // Occasional tiny pebbles on dirt road (only on interior dirt tiles, below grass border)
          const hash = (x * 19349663) ^ (y * 83492791);
          if (!gN && !gS && !gW && !gE && Math.abs(hash) % 13 === 0) {
            const dec = this.scene.add.image(px, py, "path_decor", Math.abs(hash) % 3).setDepth(0.5).setAlpha(0.8);
            this.staticGroup.push(dec);
          }
        } else if (tile === "sand") {
          // Beach_Tiles (480x48 = 30 cols x 3 rows); col 1 row 1 is pure warm sand center
          const img = this.scene.add.image(px, py, "beach_tiles", 31).setDepth(0);
          this.staticGroup.push(img);
        } else if (tile === "cobble") {
          const img = this.scene.add.image(px, py, "cobble_road", 4).setDepth(0);
          this.staticGroup.push(img);
        } else if (tile === "pavement") {
          const frame = ((x % 2) + (y % 2) * 9);
          const img = this.scene.add.image(px, py, "pavement_tiles", frame).setDepth(0);
          this.staticGroup.push(img);
        } else if (tile === "deck") {
          const img = this.scene.add.image(px, py, "deck_tiles", 6).setDepth(2);
          this.staticGroup.push(img);
        } else if (tile === "bridge_wood") {
          const wBg = this.scene.add.sprite(px, py, "water_mid_anim").play("water_shimmer").setDepth(0);
          const plank = this.scene.add.image(px, py, "deck_tiles", 6).setDepth(2);
          this.staticGroup.push(wBg, plank);
        } else if (tile === "bridge_stone") {
          const wBg = this.scene.add.sprite(px, py, "water_mid_anim").play("water_shimmer").setDepth(0);
          const stone = this.scene.add.image(px, py, "pavement_tiles", 0).setDepth(2);
          this.staticGroup.push(wBg, stone);
        } else if (tile === "water") {
          const sp = this.scene.add.sprite(px, py, "water_mid_anim").play("water_shimmer").setDepth(0);
          if (isWinter) sp.setTint(0xa8d8ff);
          this.staticGroup.push(sp);
          // Render grassy shoreline top/side lip if bordering land
          const northLand = y > 0 && map.tiles[y - 1][x] !== "water" && map.tiles[y - 1][x] !== "bridge_wood" && map.tiles[y - 1][x] !== "bridge_stone" && map.tiles[y - 1][x] !== "deck";
          if (northLand) {
            const lip = this.scene.add
              .rectangle(px, py - 7, 16, 3, zone === "beach" ? 0xc29568 : 0x5d432f, 0.8)
              .setDepth(1);
            this.staticGroup.push(lip);
          }
          // Subtle fish ripples in a few calm spots
          if (((x * 37 + y * 91) % 41) === 0) {
            const fishSpot = this.scene.add.sprite(px, py, "fish_spot_anim").play("fish_bubbles").setDepth(1).setAlpha(0.75);
            this.staticGroup.push(fishSpot);
          }
        } else if (tile === "cliff") {
          const isBottomCliff = y + 1 < map.height && map.tiles[y + 1][x] !== "cliff";
          const frame = isBottomCliff ? 2 * 14 + 1 : 1 * 14 + 1;
          const img = this.scene.add.image(px, py, `cliff_tile_${sIdx}`, frame).setDepth(1);
          if (isWinter) img.setTint(winterTint);
          this.staticGroup.push(img);
        } else if (tile === "wood_floor") {
          const img = this.scene.add.image(px, py, "wood_floor", (x + y) % 2 === 0 ? 0 : 1).setDepth(0);
          this.staticGroup.push(img);
        } else if (tile === "wall") {
          const isUpperWall = y <= 2;
          const frame = isUpperWall ? (y === 2 ? 4 * 14 + 4 : 3 * 14 + 4) : 3 * 14 + 4;
          const img = this.scene.add.image(px, py, "interior_walls", frame).setDepth(y === 0 ? 1 : 2);
          this.staticGroup.push(img);
        }
      }
    }

    // 2. Buildings (with chimney smoke, spinning windmill, and night window lights!)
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

    // 3. Static scenic props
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
          const sp = this.scene.add.image(px, py + 2, "prop_well").setOrigin(0.5, 0.88).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "hay": {
          const sp = this.scene.add.sprite(px, py, "prop_hay", 0).setOrigin(0.5, 0.8).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "trough": {
          const sp = this.scene.add.image(px, py - 4, "prop_trough", "filled_trough").setOrigin(0.5, 0.7).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "bench": {
          // Frame 1 = warm cozy wooden bench in Benches.png (64x32 -> 2 frames of 32x32)
          const sp = this.scene.add.sprite(px, py + 2, "prop_benches", 1).setOrigin(0.5, 0.78).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "fountain": {
          const sp = this.scene.add.sprite(px, py + 4, "prop_fountain_anim").play("fountain_splash").setOrigin(0.5, 0.88).setDepth(depth);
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
          const sp = this.scene.add.sprite(px, py + 12, "waterfall_anim").play("waterfall_flow").setOrigin(0.5, 0.5).setDepth(2);
          this.staticGroup.push(sp);
          break;
        }
        case "bed": {
          // Beds.png (112x192 -> 7 cols x 6 rows of 16x32; col 2 = tidy single bed in each color row!)
          const row = (p.variant ?? 0) % 6;
          const sp = this.scene.add.sprite(px, py + 2, "prop_beds", row * 7 + 2).setOrigin(0.5, 0.85).setDepth(depth - 2);
          this.staticGroup.push(sp);
          break;
        }
        case "fireplace": {
          const sp = this.scene.add.sprite(px + 8, py + 8, "prop_fireplace_anim").play("fireplace_burn").setOrigin(0.5, 0.88).setDepth(depth);
          this.staticGroup.push(sp);
          this.glowLights.push({ x: px + 8, y: py - 2, radius: 72, color: 0xff9b42 });
          break;
        }
        case "rug": {
          const sp = this.scene.add.image(px + 24, py + 16, "prop_carpets", "royal_rug").setOrigin(0.5, 0.5).setScale(1.4).setDepth(1);
          this.staticGroup.push(sp);
          break;
        }
        case "table": {
          const sp = this.scene.add.image(px + 24, py + 8, "prop_tables", "wood_table").setOrigin(0.5, 0.65).setDepth(depth + 6);
          this.staticGroup.push(sp);
          break;
        }
        case "plant": {
          const sp = this.scene.add.sprite(px, py, "prop_plants", 0).setOrigin(0.5, 0.85).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "flower": {
          const anim = (p.variant ?? 0) % 2 === 0 ? "flower_sway_1" : "flower_sway_2";
          const tex = (p.variant ?? 0) % 2 === 0 ? "anim_flower_1" : "anim_flower_2";
          const sp = this.scene.add.sprite(px, py - 6, tex).play(anim).setDepth(3);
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
        case "fence_h": {
          const sp = this.scene.add.sprite(px, py - 6, "fences_sheet", 2).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
        case "fence_v": {
          const sp = this.scene.add.sprite(px, py - 6, "fences_sheet", 4).setDepth(depth);
          this.staticGroup.push(sp);
          break;
        }
      }
    }
  }

  /**
   * Synchronizes all tilled farmland tiles with 4-neighbor blob autotiling + wet overlay.
   */
  public syncFarmland(tilledMap: Map<string, { tx: number; ty: number; watered: boolean }>): void {
    if (this.currentZone !== "farm") {
      this.farmlandSprites.forEach((pair) => {
        pair.dry.setVisible(false);
        pair.wet.setVisible(false);
      });
      return;
    }

    // Remove deleted tiles
    for (const [k, pair] of this.farmlandSprites.entries()) {
      if (!tilledMap.has(k)) {
        pair.dry.destroy();
        pair.wet.destroy();
        this.farmlandSprites.delete(k);
      }
    }

    // Create/update each tilled tile with neighbor mask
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
