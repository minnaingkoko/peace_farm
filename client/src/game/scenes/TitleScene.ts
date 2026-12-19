import Phaser from "phaser";
import { audioManager } from "../../audio/AudioManager.ts";

/**
 * Cozy live animated farm panorama rendered behind the Title / Lobby overlay.
 * Matches the in-game curved shorelines, earthen hills, warm cobble, wildflowers & Spring petals.
 */
export class TitleScene extends Phaser.Scene {
  private clouds: Array<{ sprite: Phaser.GameObjects.Sprite; speed: number }> = [];
  private butterflies: Array<{ sprite: Phaser.GameObjects.Sprite; baseX: number; baseY: number; phase: number }> = [];
  private petals: Array<{ rect: Phaser.GameObjects.Rectangle; vx: number; vy: number; phase: number }> = [];

  constructor() {
    super("TitleScene");
  }

  create(): void {
    this.cameras.main.setBackgroundColor("#3c7335");
    this.cameras.main.setZoom(3);

    const w = 34;
    const h = 24;

    // 1. Textured meadow grass base with organic wildflowers & swaying grass tufts
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const px = x * 16 + 8;
        const py = y * 16 + 8;
        this.add.image(px, py, "grass_mid_1").setDepth(0);

        const hash = Math.abs((x * 73856093) ^ (y * 19349663) ^ (x * y * 83492791));
        const mod = hash % 100;
        if (y >= 4 && mod < 8) {
          this.add.image(px, py, "outdoor_decor", (hash % 3) * 9 + ((hash >> 3) % 6)).setDepth(1);
        } else if (y >= 4 && mod >= 8 && mod < 15) {
          this.add.sprite(px, py, "anim_grass_1").play("grass_sway_1").setDepth(1);
        } else if (y >= 3 && mod >= 15 && mod < 25) {
          this.add.image(px, py, "grass_tiles_1", 9 * 16 + (hash % 3) + 5).setDepth(1).setAlpha(0.75);
        }
      }
    }

    // 2. Seamless Northern River-Stone Cliff Ridge (rows 0..2)
    for (let y = 0; y < 3; y++) {
      const cliffRow = y === 0 ? 2 : y === 1 ? 3 : 5;
      for (let x = 0; x < w; x++) {
        this.add.image(x * 16 + 8, y * 16 + 8, "cliff_tile_1", cliffRow * 14 + 2).setDepth(1.5);
      }
    }

    // 3. Elevated Eastern Windmill Earthen Hillock (x=22..33, y=10..11) + stone stairs (x=24..25)
    for (let x = 22; x < w; x++) {
      const isStairs = x === 24 || x === 25;
      if (isStairs) {
        const f = x === 24 ? 6 : 7;
        this.add.image(x * 16 + 8, 10 * 16 + 8, "grass_tiles_1", f).setDepth(1.6);
        this.add.image(x * 16 + 8, 11 * 16 + 8, "grass_tiles_1", f).setDepth(1.6);
      } else {
        const col = x === 22 ? 8 : 9;
        this.add.image(x * 16 + 8, 10 * 16 + 8, "grass_tiles_1", 2 * 16 + col).setDepth(1.6);
        this.add.image(x * 16 + 8, 11 * 16 + 8, "grass_tiles_1", 4 * 16 + col).setDepth(1.6);
      }
    }

    // 4. Curved Country Dirt Path + Warm Sandstone Cobble Farmhouse Patio
    const isRoad = (x: number, y: number) =>
      (y >= 11 && y <= 12 && x >= 3 && x <= 21) ||
      (x >= 9 && x <= 10 && y >= 11 && y <= 23);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!isRoad(x, y)) continue;
        const px = x * 16 + 8;
        const py = y * 16 + 8;
        const isCobble = x >= 6 && x <= 9 && y >= 11 && y <= 12;
        this.add.image(px, py, "path_mid").setDepth(0.5);
        if (isCobble) {
          const cCol = x === 6 ? 0 : x === 9 ? 2 : 1;
          const cRow = y === 11 ? 0 : 2;
          this.add.image(px, py, "cobble_warm", cRow * 3 + cCol).setDepth(0.7);
        }

        const gN = !isRoad(x, y - 1);
        const gS = !isRoad(x, y + 1);
        const gW = !isRoad(x - 1, y);
        const gE = !isRoad(x + 1, y);
        const addEdge = (frame: number) => this.add.image(px, py, "grass_tiles_1", frame).setDepth(1.2);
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
        if (!gS && !gE && !isRoad(x + 1, y + 1)) addEdge(48);
        if (!gS && !gW && !isRoad(x - 1, y + 1)) addEdge(49);
        if (!gN && !gE && !isRoad(x + 1, y - 1)) addEdge(64);
        if (!gN && !gW && !isRoad(x - 1, y - 1)) addEdge(65);
      }
    }

    // 5. Scenic Curved Farm Pond (x=21..29, y=14..20) with real Water_Tile banks + solid wooden dock!
    const isPond = (x: number, y: number) => x >= 21 && x <= 29 && y >= 14 && y <= 20;
    for (let y = 14; y <= 20; y++) {
      for (let x = 21; x <= 29; x++) {
        const px = x * 16 + 8;
        const py = y * 16 + 8;
        this.add.sprite(px, py, "water_mid_anim").play("water_shimmer").setDepth(1.3);
        const lN = !isPond(x, y - 1);
        const lS = !isPond(x, y + 1);
        const lW = !isPond(x - 1, y);
        const lE = !isPond(x + 1, y);
        const addBank = (f: number) => this.add.image(px, py, "water_tile_1", f).setDepth(1.6);
        if (lN && lW) addBank(0);
        else if (lN && lE) addBank(2);
        else if (lS && lW) addBank(6);
        else if (lS && lE) addBank(8);
        else {
          if (lN) addBank(1);
          if (lS) addBank(7);
          if (lW) addBank(3);
          if (lE) addBank(5);
        }
      }
    }
    // Solid wooden dock jutting into the pond
    for (let x = 20; x <= 22; x++) {
      for (let y = 16; y <= 17; y++) {
        const px = x * 16 + 8;
        const py = y * 16 + 8;
        this.add.image(px, py, "deck_tiles", y % 2 === 0 ? 3 : 8).setDepth(2.2);
        if (y === 17) {
          this.add.rectangle(px, py + 9, 16, 3, 0x5c361c).setDepth(2.3);
          this.add.rectangle(px - 4, py + 12, 3, 4, 0x4b2a14).setDepth(2.25);
          this.add.rectangle(px + 4, py + 12, 3, 4, 0x4b2a14).setDepth(2.25);
        }
      }
    }
    this.add.sprite(24 * 16 + 8, 16 * 16 + 8, "anim_lilypad").play("lilypad_bob").setDepth(2.4);
    this.add.sprite(27 * 16 + 8, 18 * 16 + 8, "anim_lilypad").play("lilypad_bob").setDepth(2.4);
    this.add.sprite(22 * 16 + 8, 15 * 16 + 6, "anim_cattail").play("cattail_sway").setDepth(15 * 16);
    this.add.sprite(28 * 16 + 8, 15 * 16 + 6, "anim_cattail").play("cattail_sway").setDepth(15 * 16);
    this.add.sprite(24 * 16 + 8, 16 * 16 + 4, "ani_frog").play("frog_idle").setDepth(3);
    const duck = this.add.sprite(26 * 16 + 8, 17 * 16 + 8, "ani_duck").play("duck_swim").setDepth(3);
    this.tweens.add({
      targets: duck,
      x: 26 * 16 + 26,
      duration: 3800,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
      onYoyo: () => duck.setFlipX(true),
      onRepeat: () => duck.setFlipX(false),
    });

    // 6. Farmhouse + chimney smoke + cozy yard props (flower barrels, white fence, lantern, well)
    this.add.image(6 * 16, 10 * 16 + 16, "bldg_farmhouse").setOrigin(0, 1).setDepth(10 * 16);
    this.add
      .sprite(6 * 16 + 66, 10 * 16 - 94, "chimney_smoke")
      .play("chimney_puff")
      .setDepth(500);
    this.add.image(5 * 16 + 8, 10 * 16 + 16, "prop_barrels", "barrel_purple").setOrigin(0.5, 0.88).setDepth(10 * 16 + 12);
    this.add.image(11 * 16 + 8, 10 * 16 + 16, "prop_barrels", "barrel_pink").setOrigin(0.5, 0.88).setDepth(10 * 16 + 12);
    // Beehive nestled in the sunny pondside wildflower nook (away from farmhouse porch!)
    this.add.image(20 * 16 + 8, 17 * 16 + 12, "prop_beehive").setOrigin(0.5, 0.82).setDepth(17 * 16 + 12);
    this.add.sprite(15 * 16 + 8, 10 * 16 + 16, "lantern_posts", 0).play("lantern_flicker").setOrigin(0.5, 0.92).setDepth(10 * 16 + 12);
    this.add.image(18 * 16 + 16, 8 * 16 + 16, "prop_well").setOrigin(0.5, 0.88).setDepth(8 * 16 + 12);
    for (let fx = 4; fx <= 7; fx++) {
      const fFrame = fx === 4 ? 1 : fx === 7 ? 3 : 2;
      this.add.sprite(fx * 16 + 8, 13 * 16 + 8, "white_fence_sheet", fFrame).setDepth(13 * 16 + 10);
    }

    // 7. Spinning Windmill elevated on Eastern Hill
    this.add.sprite(24 * 16, 9 * 16 + 16, "bldg_windmill", 0).setOrigin(0, 1).setDepth(9 * 16);
    this.add
      .sprite(24 * 16 + 32, 9 * 16 - 50, "windmill_sail_anim")
      .play("windmill_spin")
      .setDepth(9 * 16 + 5);

    // 8. Lush Trees, Fruit Trees, Bushes & Boulders framing the valley
    const trees: Array<[number, number, string]> = [
      [3, 7, "tree_oak"],
      [17, 6, "tree_birch"],
      [29, 7, "tree_oak"],
      [4, 19, "tree_birch"],
      [18, 20, "tree_oak"],
    ];
    for (const [tx, ty, key] of trees) {
      this.add.sprite(tx * 16 + 8, ty * 16 + 16, key, 1).setOrigin(0.5, 0.92).setDepth(ty * 16);
    }
    this.add.image(2 * 16 + 8, 12 * 16 + 16, "tree_apple").setOrigin(0.5, 0.92).setDepth(12 * 16 + 12);
    this.add.image(30 * 16 + 8, 16 * 16 + 16, "tree_cherry").setOrigin(0.5, 0.92).setDepth(16 * 16 + 12);

    const bushes: Array<[number, number, number]> = [
      [4, 9, 84],
      [15, 5, 86],
      [21, 9, 87],
      [20, 14, 88],
      [13, 19, 84],
      [28, 12, 86],
    ];
    for (const [bx, by, fr] of bushes) {
      this.add.sprite(bx * 16 + 8, by * 16 + 12, "outdoor_decor", fr).setOrigin(0.5, 0.82).setDepth(by * 16 + 12);
    }

    // 9. Cozy Tilled Garden Plot with blooming Sunflowers, Strawberries & Wheat
    const sampleRows = [0, 17, 14, 2, 5];
    for (let gy = 15; gy <= 17; gy++) {
      for (let gx = 12; gx <= 17; gx++) {
        this.add.image(gx * 16 + 8, gy * 16 + 8, "farmland_dry", 9).setDepth(3);
        const cropRow = sampleRows[(gx + gy) % sampleRows.length];
        this.add
          .sprite(gx * 16 + 8, gy * 16 + 16, "crops_sheet", cropRow * 7 + 5)
          .setOrigin(0.5, 1)
          .setDepth(gy * 16 + 10);
      }
    }

    // 10. Swaying wildflowers
    const flowers = [
      [5, 14],
      [16, 10],
      [19, 13],
      [14, 8],
      [7, 18],
    ];
    flowers.forEach(([fx, fy], i) => {
      const k = i % 2 === 0 ? "anim_flower_1" : "anim_flower_2";
      this.add.sprite(fx * 16 + 8, fy * 16 + 8, k).play(i % 2 === 0 ? "flower_sway_1" : "flower_sway_2").setDepth(4);
    });

    // 11. Ambient Spring blossom petals & colorful butterflies
    const petalCols = [0xffcfe0, 0xffb7d1, 0xffe3ee];
    for (let i = 0; i < 14; i++) {
      const r = this.add
        .rectangle(Math.random() * w * 16, Math.random() * h * 16, 2.5, 1.8, petalCols[i % 3], 0.78)
        .setDepth(880);
      this.petals.push({
        rect: r,
        vx: 10 + Math.random() * 10,
        vy: 8 + Math.random() * 7,
        phase: Math.random() * Math.PI * 2,
      });
    }

    const bAnims = ["butterfly_fly", "butterfly_fly_2", "butterfly_fly_3", "butterfly_fly_4"];
    for (let i = 0; i < 4; i++) {
      const bx = 90 + i * 95;
      const by = 130 + (i % 2) * 80;
      const sp = this.add.sprite(bx, by, "ani_butterfly").play(bAnims[i % bAnims.length]).setDepth(900);
      this.butterflies.push({ sprite: sp, baseX: bx, baseY: by, phase: i * 1.7 });
    }

    // 12. Soft drifting cloud shadows
    for (let i = 0; i < 5; i++) {
      const sp = this.add
        .sprite(i * 110, 50 + (i % 3) * 85, "weather_clouds", i % 4)
        .setAlpha(0.16)
        .setScale(1.8)
        .setDepth(950);
      this.clouds.push({ sprite: sp, speed: 6 + (i % 3) * 3 });
    }

    // Center camera on the cozy panorama
    this.cameras.main.centerOn(17 * 16, 12 * 16);

    audioManager.updateAmbience("title");
  }

  update(time: number, delta: number): void {
    const dt = delta / 1000;
    for (const c of this.clouds) {
      c.sprite.x += c.speed * dt;
      if (c.sprite.x > 600) c.sprite.x = -80;
    }
    for (const b of this.butterflies) {
      const t = time * 0.0014 + b.phase;
      b.sprite.x = b.baseX + Math.sin(t) * 28;
      b.sprite.y = b.baseY + Math.cos(t * 1.4) * 14;
      b.sprite.setFlipX(Math.cos(t) < 0);
    }
    for (const p of this.petals) {
      p.rect.x += (p.vx + Math.sin(time * 0.002 + p.phase) * 6) * dt;
      p.rect.y += p.vy * dt;
      p.rect.rotation = Math.sin(time * 0.003 + p.phase) * 0.8;
      if (p.rect.x > 560 || p.rect.y > 400) {
        p.rect.x = Math.random() * 544;
        p.rect.y = -6;
      }
    }
  }
}
