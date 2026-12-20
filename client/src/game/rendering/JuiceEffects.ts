import Phaser from "phaser";
import { getItemDef, TILE_SIZE, type EffectBroadcast } from "@farm/shared";
import { audioManager } from "../../audio/AudioManager.ts";

export class JuiceEffects {
  private scene: Phaser.Scene;
  private fadeOverlay: Phaser.GameObjects.Rectangle;
  private irisGraphics: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.fadeOverlay = scene.add
      .rectangle(0, 0, 2000, 2000, 0x0d1218, 0)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(25000);
    this.irisGraphics = scene.add.graphics().setScrollFactor(0).setDepth(25100);
  }

  public playDoorFade(onMidpoint: () => void): void {
    this.fadeOverlay.setSize(this.scene.scale.width + 64, this.scene.scale.height + 64);
    this.scene.tweens.add({
      targets: this.fadeOverlay,
      alpha: 1,
      duration: 210,
      ease: "Quad.easeIn",
      onComplete: () => {
        onMidpoint();
        this.scene.tweens.add({
          targets: this.fadeOverlay,
          alpha: 0,
          duration: 260,
          ease: "Quad.easeOut",
        });
      },
    });
  }

  /** Gently drifts cozy floating "Zzz" puffs above a tucked-in farmer */
  public spawnSleepZzz(x: number, y: number): void {
    const delays = [0, 440, 880];
    delays.forEach((delay, idx) => {
      this.scene.time.delayedCall(delay, () => {
        const txt = this.scene.add
          .text(x + 6 + idx * 2, y - 14, idx === 0 ? "z" : idx === 1 ? "Z" : "Zzz", {
            fontFamily: "PixelFont, monospace",
            fontSize: idx === 2 ? "9px" : "8px",
            color: "#cfe2ff",
            stroke: "#161d33",
            strokeThickness: 3,
          })
          .setOrigin(0.5)
          .setResolution(2)
          .setAlpha(0)
          .setDepth(19500);

        this.scene.tweens.add({
          targets: txt,
          y: y - 34,
          x: x + 12 + idx * 3,
          alpha: { from: 0.95, to: 0 },
          duration: 1150,
          ease: "Sine.easeOut",
          onComplete: () => txt.destroy(),
        });
      });
    });
  }

  public playIrisClose(onDone?: () => void): void {
    audioManager.playSfx("sleep", 0.72, 0);
    onDone?.();
  }

  public playSunriseOpen(): void {
    // Handled smoothly by the native-resolution Dawn Veil in HudManager (no zoomed canvas flash!)
    this.fadeOverlay.setAlpha(0);
    this.irisGraphics.clear();
  }

  private drawIris(radius: number): void {
    const w = this.scene.scale.width;
    const h = this.scene.scale.height;
    const cx = w / 2;
    const cy = h / 2;
    this.irisGraphics.clear();
    this.irisGraphics.fillStyle(0x0c101b, 1);
    // Draw thick ring outside radius by approximating with 4 outer rects + circular stroke ring
    const maxR = Math.hypot(cx, cy) + 80;
    const thickness = Math.max(0, maxR - radius);
    if (radius <= 2) {
      this.irisGraphics.fillRect(0, 0, w, h);
    } else {
      this.irisGraphics.lineStyle(thickness * 2, 0x0c101b, 1);
      this.irisGraphics.strokeCircle(cx, cy, radius + thickness);
    }
  }

  public spawnBurst(x: number, y: number, color: number, count = 8, speed = 42): void {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const dist = speed * (0.4 + Math.random() * 0.7);
      const p = this.scene.add.rectangle(x, y, 2.5, 2.5, color).setDepth(16000);
      this.scene.tweens.add({
        targets: p,
        x: x + Math.cos(ang) * dist,
        y: y + Math.sin(ang) * dist - 6,
        alpha: 0,
        scale: 0.3,
        duration: 260 + Math.random() * 140,
        ease: "Quad.easeOut",
        onComplete: () => p.destroy(),
      });
    }
  }

  public spawnFloatText(x: number, y: number, text: string, color = "#fff6d6"): void {
    const txt = this.scene.add
      .text(x, y - 6, text.replace(/ /g, "  "), {
        fontFamily: "PixelFont, monospace",
        fontSize: "9px",
        color,
        stroke: "#1d140e",
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setResolution(2)
      .setDepth(19500);

    this.scene.tweens.add({
      targets: txt,
      y: y - 28,
      alpha: 0,
      duration: 950,
      ease: "Cubic.easeOut",
      onComplete: () => txt.destroy(),
    });
  }

  public spawnWaterRipple(x: number, y: number): void {
    for (let i = 0; i < 2; i++) {
      const ring = this.scene.add
        .circle(x, y, 3, 0x8be2ff, 0)
        .setStrokeStyle(1.4, 0xd8f6ff, 0.9)
        .setDepth(16050);
      this.scene.tweens.add({
        targets: ring,
        scale: 3.4,
        alpha: 0,
        delay: i * 110,
        duration: 420,
        ease: "Quad.easeOut",
        onComplete: () => ring.destroy(),
      });
    }
    this.spawnBurst(x, y, 0x7ad6ff, 10, 26);
  }

  public spawnBellRing(x: number, y: number): void {
    for (let i = 0; i < 2; i++) {
      const ring = this.scene.add
        .circle(x - 6, y - 18, 4, 0xffe478, 0)
        .setStrokeStyle(1.5, 0xffe88c, 0.95)
        .setDepth(16050);
      this.scene.tweens.add({
        targets: ring,
        scale: 5.2,
        alpha: 0,
        delay: i * 140,
        duration: 560,
        ease: "Cubic.easeOut",
        onComplete: () => ring.destroy(),
      });
    }
    this.spawnBurst(x - 6, y - 18, 0xffe885, 8, 28);
  }

  public spawnAnimalPetBubble(x: number, y: number): void {
    const bg = this.scene.add.rectangle(0, 0, 15, 14, 0xfff7e2, 0.96).setStrokeStyle(1, 0x3b2213);
    const tail = this.scene.add.rectangle(0, 8, 3, 2, 0xfff7e2, 0.96).setStrokeStyle(1, 0x3b2213);
    const icon = this.scene.add.image(0, 0, "icon_other", 0).setScale(0.66);
    const bubble = this.scene.add
      .container(x, y - 18, [tail, bg, icon])
      .setDepth(19400)
      .setScale(0.5);
    this.scene.tweens.add({
      targets: bubble,
      scale: 1,
      duration: 140,
      ease: "Back.easeOut",
      onComplete: () => {
        this.scene.tweens.add({
          targets: bubble,
          y: y - 24,
          alpha: 0,
          delay: 900,
          duration: 380,
          ease: "Quad.easeIn",
          onComplete: () => bubble.destroy(),
        });
      },
    });
  }

  public spawnGrassRustle(x: number, y: number): void {
    const colors = [0x76c957, 0xfff0a6, 0xffc8dc];
    for (let i = 0; i < 2; i++) {
      const f = this.scene.add
        .rectangle(x + (Math.random() - 0.5) * 8, y + 2, 2, 1.5, colors[Math.floor(Math.random() * colors.length)], 0.85)
        .setDepth(15500);
      this.scene.tweens.add({
        targets: f,
        x: f.x + (Math.random() - 0.5) * 14,
        y: f.y - 6 - Math.random() * 5,
        alpha: 0,
        duration: 340,
        ease: "Quad.easeOut",
        onComplete: () => f.destroy(),
      });
    }
  }

  public spawnLeafFlutter(x: number, y: number, species = "oak", count = 4): void {
    const tex = species.includes("birch") ? "leaf_birch" : "leaf_oak";
    if (!this.scene.textures.exists(tex)) return;
    for (let i = 0; i < count; i++) {
      const startX = x + (Math.random() - 0.5) * 18;
      const startY = y - 16 - Math.random() * 14;
      const leaf = this.scene.add
        .image(startX, startY, tex)
        .setScale(0.7 + Math.random() * 0.25)
        .setDepth(16100);
      const driftX = (Math.random() - 0.5) * 26;
      const dropY = 18 + Math.random() * 16;
      this.scene.tweens.add({
        targets: leaf,
        x: startX + driftX,
        y: startY + dropY,
        angle: (Math.random() - 0.5) * 140,
        alpha: 0,
        duration: 620 + Math.random() * 280,
        ease: "Sine.easeInOut",
        onComplete: () => leaf.destroy(),
      });
    }
  }

  public playFallingTree(tx: number, ty: number, species: string): void {
    const key = species === "birch" ? "tree_birch" : species === "spruce" ? "tree_spruce" : "tree_oak";
    const px = tx * TILE_SIZE + 8;
    const py = ty * TILE_SIZE + 14;
    const dir = Math.random() < 0.5 ? -1 : 1;

    const canopy = this.scene.add.sprite(px, py, key, 2).setOrigin(0.5, 0.88).setDepth(py + 40);
    this.scene.cameras.main.shake(90, 0.0028);

    this.scene.tweens.add({
      targets: canopy,
      angle: dir * 88,
      x: px + dir * 18,
      duration: 580,
      ease: "Cubic.easeIn",
      onComplete: () => {
        this.spawnBurst(px + dir * 24, py - 2, 0x8dc95e, 14, 48);
        this.spawnBurst(px + dir * 24, py, 0xa8764b, 8, 36);
        audioManager.playSfx("hit", 0.75);
        this.scene.tweens.add({
          targets: canopy,
          alpha: 0,
          duration: 240,
          onComplete: () => canopy.destroy(),
        });
      },
    });
  }

  public handleBroadcastEffect(fx: EffectBroadcast, isLocalPlayer: boolean): void {
    const x = fx.x ?? fx.tx * TILE_SIZE + 8;
    const y = fx.y ?? fx.ty * TILE_SIZE + 8;

    switch (fx.kind) {
      case "till":
        this.spawnBurst(x, y + 2, 0x8f5d38, 6, 20);
        this.spawnBurst(x, y + 1, 0x62a846, 3, 16);
        audioManager.playTillSoil();
        break;
      case "water":
        this.spawnBurst(x, y, 0x64cbff, 9, 24);
        audioManager.playSfx("water_pour", 0.45, 0.08, 1.18, 0.34);
        if (fx.text) this.spawnFloatText(x, y - 6, fx.text, "#8ce0ff");
        break;
      case "water_refill":
        this.spawnWaterRipple(x, y);
        audioManager.playSfx("water_pour", 0.55, 0.06, 1.05, 0.36);
        this.spawnFloatText(x, y - 10, fx.text || "Refilled!", "#9be8ff");
        break;
      case "bell":
        this.spawnBellRing(x, y);
        audioManager.playSfx("cozy_coin", 0.72, 0.04, 1.25);
        this.spawnFloatText(x, y - 22, fx.text || "Ding!", "#ffe88c");
        break;
      case "plant":
        this.spawnBurst(x, y, 0x96e060, 6, 20);
        audioManager.playSfx("cozy_plant", 0.55, 0.08, 1.08, 0.32);
        break;
      case "harvest": {
        this.spawnBurst(x, y, 0xffe478, 10, 32);
        audioManager.playSfx("cozy_pop", 0.68, 0.08, 1.06);
        const item = fx.itemId ? getItemDef(fx.itemId) : undefined;
        const label = fx.text || (item ? `+${fx.qty || 1} ${item.name}` : "+1");
        this.spawnFloatText(x, y - 8, label, "#fff099");
        break;
      }
      case "chop_hit":
        this.spawnBurst(x, y - 6, 0xbd8451, 6, 26);
        this.spawnLeafFlutter(x, y - 8, fx.variant || "oak", 4);
        if (isLocalPlayer) this.scene.cameras.main.shake(50, 0.0014);
        audioManager.playSfx("hit", 0.52, 0.08, 0.96);
        break;
      case "tree_fall":
        this.playFallingTree(fx.tx, fx.ty, fx.variant || "oak");
        this.spawnLeafFlutter(x, y - 10, fx.variant || "oak", 10);
        audioManager.playSfx("slash", 0.55);
        break;
      case "mine_hit":
        this.spawnBurst(x, y, 0xbec9d6, 8, 32);
        if (isLocalPlayer) this.scene.cameras.main.shake(60, 0.0018);
        audioManager.playSfx("rock_hit", 0.6);
        break;
      case "rock_break":
        this.spawnBurst(x, y, 0xd0d8e0, 14, 42);
        if (fx.variant === "copper_rock") this.spawnBurst(x, y, 0xe88d4f, 8, 36);
        if (fx.variant === "gold_rock") this.spawnBurst(x, y, 0xffd740, 10, 38);
        this.scene.cameras.main.shake(80, 0.0025);
        audioManager.playSfx("rock_hit", 0.8);
        break;
      case "pet":
        this.spawnBurst(x, y - 6, 0xff7da0, 8, 24);
        this.spawnAnimalPetBubble(x, y);
        this.spawnFloatText(x, y - 10, fx.text || "+5", "#ff9bb6");
        audioManager.playSfx("cozy_pet", 0.7);
        break;
      case "pickup": {
        audioManager.playSfx("cozy_pickup", 0.6);
        const item = fx.itemId ? getItemDef(fx.itemId) : undefined;
        if (item) this.spawnFloatText(x, y - 4, `+${fx.qty || 1} ${item.name}`, "#e9ffd9");
        break;
      }
      case "craft":
        this.spawnBurst(x, y - 6, 0x9cf0ff, 12, 34);
        audioManager.playSfx("cozy_craft", 0.75);
        break;
      case "ship":
        this.spawnBurst(x, y - 6, 0xffe066, 10, 30);
        this.spawnFloatText(x, y - 10, fx.text || "Shipped!", "#ffe066");
        audioManager.playSfx("cozy_coin", 0.75);
        break;
      case "fish_catch":
        this.spawnBurst(x, y - 8, 0x7ae2ff, 16, 44);
        this.spawnFloatText(x, y - 14, fx.text || "Caught!", "#9cf0ff");
        audioManager.playSfx("levelup", 0.75, 0);
        break;
      case "eat":
        this.spawnBurst(x, y - 6, 0x86f07f, 10, 28);
        this.spawnFloatText(x, y - 12, fx.text || "+Energy", "#9ef794");
        audioManager.playSfx("eat_heal", 0.7);
        break;
      case "place":
        this.spawnBurst(x, y, 0xdec59a, 6, 22);
        audioManager.playSfx("equip", 0.6);
        break;
      case "anvil":
        this.spawnBurst(x, y - 4, 0xffd260, 12, 36);
        this.spawnBurst(x, y - 4, 0xff8a30, 6, 26);
        this.spawnFloatText(x, y - 14, fx.text || "Clang!", "#ffd97a");
        audioManager.playSfx("rock_hit", 0.58, 0.04, 1.38);
        break;
      case "music":
        this.spawnBurst(x, y - 10, 0xffe484, 7, 24);
        this.spawnBurst(x, y - 12, 0x9ce3ff, 5, 22);
        this.spawnFloatText(x, y - 18, fx.text || "La~", "#fff0a8");
        audioManager.playInstrumentNote(fx.variant === "guitar" ? "guitar" : "piano");
        break;
      case "hearth":
        this.spawnBurst(x, y - 4, 0xff9f45, 8, 22);
        audioManager.playSfx("cozy_plant", 0.48, 0.08, 0.9);
        break;
      case "weed_cut":
        this.spawnBurst(x, y - 2, 0x62b847, 10, 28);
        this.spawnBurst(x, y - 4, 0xa8e06c, 6, 22);
        audioManager.playSfx("cozy_plant", 0.52, 0.12, 1.32);
        break;
      case "crow_scare":
        this.spawnBurst(x, y - 6, 0x262833, 9, 32);
        this.spawnBurst(x, y - 8, 0xffe484, 5, 24);
        this.spawnFloatText(x, y - 14, fx.text || "Scared off!", "#ffe999");
        audioManager.playSfx("cozy_pop", 0.55, 0.1, 1.35);
        break;
      case "crow_eat":
        this.spawnBurst(x, y - 4, 0x262833, 10, 34);
        this.spawnBurst(x, y - 2, 0x8f5d38, 8, 24);
        this.spawnBurst(x, y - 4, 0x7cc956, 7, 26);
        this.spawnFloatText(x, y - 14, fx.text || "Crow ate crop!", "#ff9978");
        audioManager.playSfx("hit", 0.55, 0.08, 1.25);
        break;
    }
  }

  public destroy(): void {
    this.fadeOverlay.destroy();
    this.irisGraphics.destroy();
  }
}
