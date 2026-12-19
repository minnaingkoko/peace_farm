import Phaser from "phaser";
import { audioManager } from "../../audio/AudioManager.ts";

/**
 * Cozy live animated farm panorama rendered behind the Title / Lobby overlay.
 */
export class TitleScene extends Phaser.Scene {
  private clouds: Array<{ sprite: Phaser.GameObjects.Sprite; speed: number }> = [];
  private butterflies: Array<{ sprite: Phaser.GameObjects.Sprite; baseX: number; baseY: number; phase: number }> = [];

  constructor() {
    super("TitleScene");
  }

  create(): void {
    this.cameras.main.setBackgroundColor("#437c3b");
    this.cameras.main.setZoom(3);

    const w = 32;
    const h = 22;

    // Lush meadow grass
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        this.add.image(x * 16 + 8, y * 16 + 8, "grass_mid_1").setDepth(0);
      }
    }

    // Winding dirt path
    for (let x = 4; x < 28; x++) {
      this.add.image(x * 16 + 8, 12 * 16 + 8, "path_mid").setDepth(1);
      this.add.image(x * 16 + 8, 13 * 16 + 8, "path_mid").setDepth(1);
    }

    // Scenic farm pond
    for (let y = 14; y <= 18; y++) {
      for (let x = 21; x <= 27; x++) {
        this.add.sprite(x * 16 + 8, y * 16 + 8, "water_mid_anim").play("water_shimmer").setDepth(2);
      }
    }
    this.add.sprite(23 * 16 + 8, 16 * 16 + 8, "anim_lilypad").play("lilypad_bob").setDepth(3);
    this.add.sprite(25 * 16 + 8, 17 * 16 + 8, "anim_lilypad").play("lilypad_bob").setDepth(3);

    // Farmhouse + chimney smoke
    this.add.image(6 * 16, 11 * 16 + 16, "bldg_farmhouse").setOrigin(0, 1).setDepth(11 * 16);
    this.add
      .sprite(6 * 16 + 66, 11 * 16 - 94, "chimney_smoke")
      .play("chimney_puff")
      .setDepth(500);

    // Spinning Windmill on hill
    this.add.sprite(22 * 16, 10 * 16 + 16, "bldg_windmill", 0).setOrigin(0, 1).setDepth(10 * 16);
    this.add
      .sprite(22 * 16 + 32, 10 * 16 - 50, "windmill_sail_anim")
      .play("windmill_spin")
      .setDepth(10 * 16 + 5);

    // Trees framing the scene
    const trees: Array<[number, number, string]> = [
      [3, 7, "tree_oak"],
      [17, 7, "tree_birch"],
      [27, 8, "tree_oak"],
      [4, 18, "tree_birch"],
      [19, 19, "tree_oak"],
    ];
    for (const [tx, ty, key] of trees) {
      this.add.sprite(tx * 16 + 8, ty * 16 + 16, key, 1).setOrigin(0.5, 0.92).setDepth(ty * 16);
    }

    // Little garden plot with blooming sunflowers, strawberries & wheat
    const sampleRows = [0, 17, 14, 2, 5];
    for (let gy = 15; gy <= 17; gy++) {
      for (let gx = 8; gx <= 15; gx++) {
        this.add.image(gx * 16 + 8, gy * 16 + 8, "farmland_dry", 9).setDepth(3);
        const cropRow = sampleRows[(gx + gy) % sampleRows.length];
        this.add
          .sprite(gx * 16 + 8, gy * 16 + 16, "crops_sheet", cropRow * 7 + 5)
          .setOrigin(0.5, 1)
          .setDepth(gy * 16 + 10);
      }
    }

    // Swaying wildflowers
    const flowers = [
      [5, 14],
      [16, 11],
      [19, 14],
      [14, 9],
      [7, 18],
    ];
    flowers.forEach(([fx, fy], i) => {
      const k = i % 2 === 0 ? "anim_flower_1" : "anim_flower_2";
      this.add.sprite(fx * 16 + 8, fy * 16 + 8, k).play(i % 2 === 0 ? "flower_sway_1" : "flower_sway_2").setDepth(4);
    });

    // Ambient butterflies
    for (let i = 0; i < 4; i++) {
      const bx = 90 + i * 95;
      const by = 130 + (i % 2) * 80;
      const sp = this.add.sprite(bx, by, "ani_butterfly").play("butterfly_fly").setDepth(900);
      this.butterflies.push({ sprite: sp, baseX: bx, baseY: by, phase: i * 1.7 });
    }

    // Soft drifting cloud shadows
    for (let i = 0; i < 5; i++) {
      const sp = this.add
        .sprite(i * 110, 50 + (i % 3) * 85, "weather_clouds", i % 4)
        .setAlpha(0.18)
        .setScale(1.8)
        .setDepth(950);
      this.clouds.push({ sprite: sp, speed: 6 + (i % 3) * 3 });
    }

    // Center camera on the cozy panorama
    this.cameras.main.centerOn(16 * 16, 12 * 16);

    audioManager.updateAmbience("title");
  }

  update(time: number, delta: number): void {
    const dt = delta / 1000;
    for (const c of this.clouds) {
      c.sprite.x += c.speed * dt;
      if (c.sprite.x > 560) c.sprite.x = -80;
    }
    for (const b of this.butterflies) {
      const t = time * 0.0014 + b.phase;
      b.sprite.x = b.baseX + Math.sin(t) * 28;
      b.sprite.y = b.baseY + Math.cos(t * 1.4) * 14;
      b.sprite.setFlipX(Math.cos(t) < 0);
    }
  }
}
