import Phaser from "phaser";
import { MAPS, type Season, type Weather, type ZoneId } from "@farm/shared";
import type { GlowLight } from "./MapRenderer.ts";

interface RainDrop {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
}

interface SnowFlake {
  rect: Phaser.GameObjects.Rectangle;
  speed: number;
  drift: number;
  phase: number;
}

interface DriftLeaf {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  spin: number;
}

interface BlossomPetal {
  rect: Phaser.GameObjects.Rectangle;
  vx: number;
  vy: number;
  phase: number;
}

interface Firefly {
  dot: Phaser.GameObjects.Arc;
  glow: Phaser.GameObjects.Image;
  bx: number;
  by: number;
  phase: number;
}

/**
 * Manages smooth day/night atmospheric tinting, additive warm night glows
 * around lamps/windows/campfires, rain + splashes, winter snow, autumn leaves,
 * drifting cloud shadows, and fluttering sunny butterflies.
 */
export class LightingWeather {
  private scene: Phaser.Scene;
  private tintOverlay: Phaser.GameObjects.Rectangle;
  private glowSprites: Phaser.GameObjects.Image[] = [];
  private glowTextureReady = false;

  private rainDrops: RainDrop[] = [];
  private snowFlakes: SnowFlake[] = [];
  private leaves: DriftLeaf[] = [];
  private petals: BlossomPetal[] = [];
  private fireflies: Firefly[] = [];
  private clouds: Array<{ sp: Phaser.GameObjects.Sprite; speed: number }> = [];
  private butterflies: Array<{ sp: Phaser.GameObjects.Sprite; bx: number; by: number; phase: number }> = [];
  private splashTimer = 0;

  private weather: Weather = "sunny";
  private season: Season = "spring";
  private isIndoor = false;
  private worldW = 704;
  private worldH = 544;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.ensureGlowTexture();

    this.tintOverlay = scene.add
      .rectangle(0, 0, 2000, 2000, 0x162044, 0)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(18000);
  }

  private ensureGlowTexture(): void {
    if (this.glowTextureReady || this.scene.textures.exists("warm_glow_disc")) {
      this.glowTextureReady = true;
      return;
    }
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
      grad.addColorStop(0, "rgba(255, 224, 140, 0.85)");
      grad.addColorStop(0.45, "rgba(255, 185, 85, 0.35)");
      grad.addColorStop(1, "rgba(255, 150, 40, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      this.scene.textures.addCanvas("warm_glow_disc", canvas);
    }
    this.glowTextureReady = true;
  }

  public configureZone(
    zone: ZoneId,
    worldW: number,
    worldH: number,
    season: Season,
    weather: Weather,
    lights: GlowLight[]
  ): void {
    this.isIndoor = !!MAPS[zone]?.isIndoor;
    this.worldW = worldW;
    this.worldH = worldH;
    this.season = season;
    this.weather = weather;

    this.clearWeatherEntities();
    this.rebuildLights(lights);

    if (this.isIndoor) return;

    if (weather === "rain") {
      for (let i = 0; i < 65; i++) {
        const sp = this.scene.add
          .image(Math.random() * worldW, Math.random() * worldH, "weather_rain")
          .setAlpha(0.65)
          .setDepth(17000);
        this.rainDrops.push({ sprite: sp, vx: -55, vy: 210 + Math.random() * 50 });
      }
    } else if (weather === "snow") {
      for (let i = 0; i < 60; i++) {
        const r = this.scene.add
          .rectangle(Math.random() * worldW, Math.random() * worldH, 2, 2, 0xffffff, 0.85)
          .setDepth(17000);
        this.snowFlakes.push({
          rect: r,
          speed: 22 + Math.random() * 18,
          drift: 12 + Math.random() * 14,
          phase: Math.random() * Math.PI * 2,
        });
      }
    } else if (weather === "windy" || season === "autumn") {
      const count = weather === "windy" ? 26 : 12;
      for (let i = 0; i < count; i++) {
        const key = i % 2 === 0 ? "leaf_birch" : "leaf_oak";
        const sp = this.scene.add
          .image(Math.random() * worldW, Math.random() * worldH, key)
          .setScale(0.75)
          .setAlpha(0.85)
          .setDepth(17000);
        if (season === "autumn") sp.setTint(i % 2 === 0 ? 0xffb347 : 0xe36b3b);
        this.leaves.push({
          sprite: sp,
          vx: 26 + Math.random() * 24,
          vy: 14 + Math.random() * 14,
          spin: (Math.random() - 0.5) * 3,
        });
      }
    }

    // Drifting sunny cloud shadows & ambient butterflies
    if (weather === "sunny" || weather === "windy") {
      for (let i = 0; i < 4; i++) {
        const sp = this.scene.add
          .sprite(Math.random() * worldW, 40 + Math.random() * (worldH - 80), "weather_clouds", i % 4)
          .setAlpha(0.14)
          .setScale(2.1)
          .setDepth(16500);
        this.clouds.push({ sp, speed: 7 + (i % 3) * 3 });
      }
      if (season !== "winter" && weather === "sunny") {
        const bAnims = ["butterfly_fly", "butterfly_fly_2", "butterfly_fly_3", "butterfly_fly_4"];
        for (let i = 0; i < 4; i++) {
          const bx = 60 + Math.random() * (worldW - 120);
          const by = 80 + Math.random() * (worldH - 140);
          const sp = this.scene.add.sprite(bx, by, "ani_butterfly").play(bAnims[i % bAnims.length]).setDepth(16000);
          this.butterflies.push({ sp, bx, by, phase: Math.random() * 6 });
        }
      }
      // Iconic Stardew Spring cherry-blossom petals drifting softly on sunny Spring days!
      if (season === "spring" && weather === "sunny") {
        const petalColors = [0xffcfe0, 0xffb7d1, 0xffe3ee];
        for (let i = 0; i < 14; i++) {
          const r = this.scene.add
            .rectangle(
              Math.random() * worldW,
              Math.random() * worldH,
              2.5,
              1.8,
              petalColors[i % petalColors.length],
              0.78
            )
            .setDepth(16400);
          this.petals.push({
            rect: r,
            vx: 10 + Math.random() * 10,
            vy: 8 + Math.random() * 7,
            phase: Math.random() * Math.PI * 2,
          });
        }
      }
      // Warm evening fireflies (fade in gracefully after 6:30 PM on calm non-winter nights!)
      if (season !== "winter") {
        for (let i = 0; i < 12; i++) {
          const bx = 48 + Math.random() * (worldW - 96);
          const by = 64 + Math.random() * (worldH - 112);
          const glow = this.scene.add
            .image(bx, by, "warm_glow_disc")
            .setDisplaySize(16, 16)
            .setTint(0xd8ff78)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setAlpha(0)
            .setDepth(18050);
          const dot = this.scene.add.circle(bx, by, 1.1, 0xf2ffa8, 0).setDepth(18060);
          this.fireflies.push({ dot, glow, bx, by, phase: Math.random() * Math.PI * 2 });
        }
      }
    }
  }

  public rebuildLights(lights: GlowLight[]): void {
    for (const g of this.glowSprites) g.destroy();
    this.glowSprites = [];
    for (const l of lights) {
      const sp = this.scene.add
        .image(l.x, l.y, "warm_glow_disc")
        .setDisplaySize(l.radius * 2, l.radius * 2)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(18100)
        .setAlpha(0);
      if (l.color !== 0xffffff) sp.setTint(l.color);
      this.glowSprites.push(sp);
    }
  }

  private clearWeatherEntities(): void {
    this.rainDrops.forEach((r) => r.sprite.destroy());
    this.snowFlakes.forEach((s) => s.rect.destroy());
    this.leaves.forEach((l) => l.sprite.destroy());
    this.petals.forEach((p) => p.rect.destroy());
    this.fireflies.forEach((f) => {
      f.dot.destroy();
      f.glow.destroy();
    });
    this.clouds.forEach((c) => c.sp.destroy());
    this.butterflies.forEach((b) => b.sp.destroy());
    this.rainDrops = [];
    this.snowFlakes = [];
    this.leaves = [];
    this.petals = [];
    this.fireflies = [];
    this.clouds = [];
    this.butterflies = [];
  }

  public update(time: number, delta: number, minutesOfDay: number): void {
    const dt = delta / 1000;

    // 1. Day/Night color tint curve
    let tintColor = 0x162044;
    let tintAlpha = 0;
    let lightIntensity = 0;

    if (this.isIndoor) {
      // Subtle warm indoor ambiance (keeps crisp floor/furniture colors unwashed!)
      tintColor = 0x2b1d12;
      tintAlpha = minutesOfDay >= 19 * 60 ? 0.16 : 0.03;
      lightIntensity = minutesOfDay >= 18 * 60 ? 0.45 : 0.3;
    } else if (minutesOfDay < 7 * 60 + 30) {
      // Dawn 06:00 -> 07:30
      const t = 1 - Math.max(0, Math.min(1, (minutesOfDay - 360) / 90));
      tintColor = 0xf2a666;
      tintAlpha = 0.14 * t;
      lightIntensity = 0.25 * t;
    } else if (minutesOfDay < 17 * 60) {
      // Daylight
      if (this.weather === "rain") {
        tintColor = 0x2a405e;
        tintAlpha = 0.22;
      } else if (this.season === "winter") {
        tintColor = 0x7aa8d6;
        tintAlpha = 0.08;
      } else {
        tintAlpha = 0;
      }
      lightIntensity = this.weather === "rain" ? 0.25 : 0;
    } else if (minutesOfDay < 19 * 60 + 30) {
      // Golden hour -> sunset (17:00 -> 19:30)
      const t = (minutesOfDay - 17 * 60) / 150;
      tintColor = t < 0.55 ? 0xd9743b : 0x3b2c66;
      tintAlpha = 0.12 + t * 0.24;
      lightIntensity = t * 0.75;
    } else {
      // Night (19:30 -> 02:00)
      const t = Math.min(1, (minutesOfDay - (19 * 60 + 30)) / 120);
      tintColor = 0x111a3d;
      tintAlpha = 0.36 + t * 0.2;
      lightIntensity = 0.78 + t * 0.2;
    }

    this.tintOverlay.setFillStyle(tintColor, tintAlpha);
    this.tintOverlay.setSize(this.scene.scale.width + 64, this.scene.scale.height + 64);

    // Subtle organic lamp flicker
    const flicker = 0.94 + Math.sin(time * 0.009) * 0.06;
    for (const g of this.glowSprites) {
      g.setAlpha(lightIntensity * 0.72 * flicker);
    }

    // 2. Weather particles
    if (this.rainDrops.length > 0) {
      for (const r of this.rainDrops) {
        r.sprite.x += r.vx * dt;
        r.sprite.y += r.vy * dt;
        if (r.sprite.y > this.worldH) {
          r.sprite.y = -10;
          r.sprite.x = Math.random() * (this.worldW + 100);
        }
        if (r.sprite.x < -10) r.sprite.x = this.worldW + 20;
      }
      this.splashTimer += delta;
      if (this.splashTimer >= 120) {
        this.splashTimer = 0;
        const sx = Math.random() * this.worldW;
        const sy = 32 + Math.random() * (this.worldH - 48);
        const sp = this.scene.add
          .sprite(sx, sy, "weather_rain_impact")
          .setDepth(16800)
          .setAlpha(0.75)
          .play("rain_splash");
        sp.once("animationcomplete", () => sp.destroy());
      }
    }

    for (const s of this.snowFlakes) {
      s.rect.y += s.speed * dt;
      s.rect.x += Math.sin(time * 0.002 + s.phase) * s.drift * dt;
      if (s.rect.y > this.worldH) {
        s.rect.y = -4;
        s.rect.x = Math.random() * this.worldW;
      }
    }

    for (const l of this.leaves) {
      l.sprite.x += l.vx * dt;
      l.sprite.y += l.vy * dt + Math.sin(time * 0.004 + l.spin * 10) * 8 * dt;
      l.sprite.rotation += l.spin * dt;
      if (l.sprite.x > this.worldW + 16 || l.sprite.y > this.worldH + 16) {
        l.sprite.x = -12;
        l.sprite.y = Math.random() * this.worldH * 0.7;
      }
    }

    for (const c of this.clouds) {
      c.sp.x += c.speed * dt;
      if (c.sp.x > this.worldW + 90) c.sp.x = -90;
    }

    for (const b of this.butterflies) {
      const t = time * 0.0015 + b.phase;
      b.sp.x = b.bx + Math.sin(t) * 26;
      b.sp.y = b.by + Math.cos(t * 1.4) * 14;
      b.sp.setFlipX(Math.cos(t) < 0);
      b.sp.setVisible(minutesOfDay < 19 * 60);
    }

    for (const p of this.petals) {
      p.rect.x += (p.vx + Math.sin(time * 0.002 + p.phase) * 6) * dt;
      p.rect.y += p.vy * dt;
      p.rect.rotation = Math.sin(time * 0.003 + p.phase) * 0.8;
      if (p.rect.x > this.worldW + 8 || p.rect.y > this.worldH + 8) {
        p.rect.x = Math.random() * this.worldW;
        p.rect.y = -6;
      }
    }

    const fireflyVis =
      minutesOfDay >= 18 * 60 + 30 ? Math.min(1, (minutesOfDay - (18 * 60 + 30)) / 60) : 0;
    for (const f of this.fireflies) {
      if (fireflyVis <= 0.01) {
        f.dot.setAlpha(0);
        f.glow.setAlpha(0);
        continue;
      }
      const t = time * 0.0012 + f.phase;
      const fx = f.bx + Math.sin(t) * 18;
      const fy = f.by + Math.cos(t * 1.3) * 10;
      const pulse = 0.35 + 0.65 * Math.max(0, Math.sin(time * 0.0032 + f.phase * 2));
      f.dot.setPosition(fx, fy).setAlpha(fireflyVis * pulse * 0.95);
      f.glow.setPosition(fx, fy).setAlpha(fireflyVis * pulse * 0.5);
    }
  }

  public destroy(): void {
    this.clearWeatherEntities();
    this.tintOverlay.destroy();
    this.glowSprites.forEach((g) => g.destroy());
  }
}
