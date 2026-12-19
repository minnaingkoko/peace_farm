import Phaser from "phaser";
import type { Appearance, Facing, PlayerAnim } from "@farm/shared";
import {
  getHairKey,
  getPantsKey,
  getShirtKey,
  getShoesKey,
} from "../assets/playerAssetPaths.ts";

/**
 * Verified 56-row animation definitions for Cute Fantasy 576x3584 (9 cols x 56 rows of 64x64)
 * Order per direction group: [down, right, up] (Left uses Right row with flipX = true)
 */
interface AnimSpec {
  rows: [number, number, number]; // down, right, up
  frames: number;
  fps: number;
  loop: boolean;
  toolSheet?: "iron" | "rod";
  toolRows?: [number, number, number];
}

const PLAYER_ANIMS: Record<PlayerAnim, AnimSpec> = {
  idle: { rows: [0, 1, 2], frames: 6, fps: 6, loop: true },
  walk: { rows: [3, 4, 5], frames: 6, fps: 10, loop: true },
  axe: { rows: [32, 33, 34], frames: 6, fps: 16, loop: false, toolSheet: "iron", toolRows: [0, 1, 2] },
  pickaxe: { rows: [35, 36, 37], frames: 6, fps: 16, loop: false, toolSheet: "iron", toolRows: [3, 4, 5] },
  hoe: { rows: [38, 39, 40], frames: 6, fps: 16, loop: false, toolSheet: "iron", toolRows: [6, 7, 8] },
  water: { rows: [41, 42, 43], frames: 6, fps: 13, loop: false, toolSheet: "iron", toolRows: [9, 10, 11] },
  fish_cast: { rows: [44, 45, 46], frames: 9, fps: 12, loop: false, toolSheet: "rod", toolRows: [0, 1, 2] },
  fish_wait: { rows: [44, 45, 46], frames: 2, fps: 3, loop: true, toolSheet: "rod", toolRows: [0, 1, 2] },
  fish_reel: { rows: [47, 48, 49], frames: 8, fps: 14, loop: false, toolSheet: "rod", toolRows: [3, 4, 5] },
  sleep: { rows: [0, 0, 0], frames: 2, fps: 2, loop: true },
};

const TIER_TINTS = [0xffffff, 0xe89b66, 0xd9e8f5, 0xffdc66];

export class LayeredPlayer {
  public container: Phaser.GameObjects.Container;
  private shadow: Phaser.GameObjects.Ellipse;
  private toolUnder: Phaser.GameObjects.Sprite;
  private base: Phaser.GameObjects.Sprite;
  private shoes: Phaser.GameObjects.Sprite;
  private pants: Phaser.GameObjects.Sprite;
  private shirt: Phaser.GameObjects.Sprite;
  private hair: Phaser.GameObjects.Sprite;
  private hat: Phaser.GameObjects.Sprite;
  private hands: Phaser.GameObjects.Sprite;
  private toolTop: Phaser.GameObjects.Sprite;
  private nameLabel: Phaser.GameObjects.Text;
  private emoteBubble: Phaser.GameObjects.Container;
  private emoteIcon: Phaser.GameObjects.Image;
  private emoteText: Phaser.GameObjects.Text;
  private sleepBadge: Phaser.GameObjects.Text;

  private appearanceKey = "";
  private currentAnim: PlayerAnim = "idle";
  private currentFacing: Facing = "down";
  private animElapsed = 0;
  private actionLockedUntil = 0;
  private lastActionSeq = 0;
  private lastEmoteSeq = 0;
  private emoteHideAt = 0;
  private toolTier = 0;

  public targetX: number;
  public targetY: number;

  constructor(scene: Phaser.Scene, x: number, y: number, name: string, appearance: Appearance) {
    this.targetX = x;
    this.targetY = y;

    this.shadow = scene.add.ellipse(0, 2, 13, 6, 0x000000, 0.28);

    const mk = (key: string) => scene.add.sprite(0, -4, key, 0).setOrigin(0.5, 0.56);

    this.toolUnder = mk("pl_iron_tools").setVisible(false);
    this.base = mk("pl_base");
    this.shoes = mk(getShoesKey(appearance.shoeColor));
    this.pants = mk(getPantsKey(appearance.pantsColor));
    this.shirt = mk(getShirtKey(appearance.shirtStyle, appearance.shirtColor));
    this.hair = mk(getHairKey(appearance.hairStyle, appearance.hairColor));
    this.hat = mk("pl_hat").setVisible(!!appearance.hasHat);
    this.hands = mk("pl_hands");
    this.toolTop = mk("pl_iron_tools").setVisible(false);

    this.nameLabel = scene.add
      .text(0, -24, name, {
        fontFamily: "PixelFont, monospace",
        fontSize: "8px",
        color: "#ffffff",
        stroke: "#1b1410",
        strokeThickness: 3,
      })
      .setOrigin(0.5, 1)
      .setResolution(2);

    // Hand-crafted pixel-art speech bubble (clean parchment card + dark wood border + tail, zero OS emojis!)
    const bubbleBg = scene.add.rectangle(0, -10, 19, 16, 0xfff7e2, 0.96).setStrokeStyle(1, 0x3b2213);
    const bubbleTail = scene.add.rectangle(0, -1, 4, 3, 0xfff7e2, 0.96).setStrokeStyle(1, 0x3b2213);
    const bubbleSeam = scene.add.rectangle(0, -2.5, 4, 2, 0xfff7e2, 1);
    this.emoteIcon = scene.add.image(0, -10, "icon_other", 0).setScale(0.75).setVisible(false);
    this.emoteText = scene.add
      .text(0, -10, "", {
        fontFamily: "PixelFont, monospace",
        fontSize: "7px",
        color: "#3b2213",
      })
      .setOrigin(0.5)
      .setResolution(2)
      .setVisible(false);
    this.emoteBubble = scene.add
      .container(0, -32, [bubbleTail, bubbleBg, bubbleSeam, this.emoteIcon, this.emoteText])
      .setVisible(false);

    this.sleepBadge = scene.add
      .text(10, -18, "Zzz", {
        fontFamily: "PixelFont, monospace",
        fontSize: "8px",
        color: "#a7d8ff",
        stroke: "#101a2e",
        strokeThickness: 2,
      })
      .setOrigin(0.5, 1)
      .setResolution(2)
      .setVisible(false);

    this.container = scene.add.container(x, y, [
      this.shadow,
      this.toolUnder,
      this.base,
      this.shoes,
      this.pants,
      this.shirt,
      this.hair,
      this.hat,
      this.hands,
      this.toolTop,
      this.nameLabel,
      this.emoteBubble,
      this.sleepBadge,
    ]);

    this.applyAppearance(appearance, name);
    this.applyFrame(0);
  }

  public applyAppearance(a: Appearance, name?: string): void {
    if (name) this.nameLabel.setText(name);
    const key = `${a.hairStyle}|${a.hairColor}|${a.shirtStyle}|${a.shirtColor}|${a.pantsColor}|${a.shoeColor}|${a.hasHat}`;
    if (key === this.appearanceKey) return;
    this.appearanceKey = key;

    const tex = this.container.scene.textures;
    const setTex = (sp: Phaser.GameObjects.Sprite, k: string) => {
      if (tex.exists(k)) sp.setTexture(k);
    };
    setTex(this.shoes, getShoesKey(a.shoeColor));
    setTex(this.pants, getPantsKey(a.pantsColor));
    setTex(this.shirt, getShirtKey(a.shirtStyle, a.shirtColor));
    setTex(this.hair, getHairKey(a.hairStyle, a.hairColor));
    this.hat.setVisible(!!a.hasHat);
  }

  public triggerAction(anim: PlayerAnim, facing: Facing, toolTier: number, actionSeq?: number): void {
    if (actionSeq !== undefined && actionSeq === this.lastActionSeq) return;
    if (actionSeq !== undefined) this.lastActionSeq = actionSeq;

    this.toolTier = toolTier;
    this.currentFacing = facing;
    this.currentAnim = anim;
    this.animElapsed = 0;

    const spec = PLAYER_ANIMS[anim];
    if (!spec.loop) {
      this.actionLockedUntil = performance.now() + (spec.frames / spec.fps) * 1000;
    } else {
      this.actionLockedUntil = 0;
    }
    this.applyFrame(0);
  }

  public showEmote(emoteId: string, seq?: number): void {
    if (seq !== undefined && seq === this.lastEmoteSeq) return;
    if (seq !== undefined) this.lastEmoteSeq = seq;
    if (!emoteId) return;

    const iconMap: Record<string, { tex: string; frame: number }> = {
      love: { tex: "icon_other", frame: 0 }, // Red blossom
      happy: { tex: "icon_food", frame: 64 }, // Bright sunflower
      farm: { tex: "icon_food", frame: 34 }, // Fresh carrot
      fish: { tex: "icon_food", frame: 16 }, // Blue fish
      egg: { tex: "icon_food", frame: 14 }, // Farm egg
    };
    const textMap: Record<string, { text: string; color: string }> = {
      wave: { text: "Hi!", color: "#3b2213" },
      sleep: { text: "Zzz", color: "#2c5f9e" },
      question: { text: "?", color: "#8c3b1f" },
    };

    const ic = iconMap[emoteId];
    if (ic) {
      this.emoteIcon.setTexture(ic.tex, ic.frame).setVisible(true);
      this.emoteText.setVisible(false);
    } else {
      const tm = textMap[emoteId] || { text: emoteId.slice(0, 4), color: "#3b2213" };
      this.emoteText.setText(tm.text).setColor(tm.color).setVisible(true);
      this.emoteIcon.setVisible(false);
    }

    this.emoteBubble.setVisible(true).setScale(0.55);
    this.container.scene.tweens.add({
      targets: this.emoteBubble,
      scale: 1,
      duration: 150,
      ease: "Back.easeOut",
    });
    this.emoteHideAt = performance.now() + 2600;
  }

  public setMotion(facing: Facing, moving: boolean, inBed: boolean, toolTier: number): void {
    this.toolTier = toolTier;
    this.sleepBadge.setVisible(inBed);

    if (performance.now() < this.actionLockedUntil) {
      return;
    }
    if (this.currentAnim === "fish_wait") return;

    this.currentFacing = facing;
    const desired: PlayerAnim = inBed ? "sleep" : moving ? "walk" : "idle";
    if (desired !== this.currentAnim) {
      this.currentAnim = desired;
      this.animElapsed = 0;
    }
  }

  public setFishingWaiting(waiting: boolean, facing: Facing): void {
    if (waiting) {
      this.currentFacing = facing;
      this.currentAnim = "fish_wait";
      this.actionLockedUntil = 0;
    } else if (this.currentAnim === "fish_wait") {
      this.currentAnim = "idle";
    }
  }

  public update(dtMs: number, isLocal: boolean): void {
    // Smooth interpolation for remote players
    if (!isLocal) {
      const alpha = 1 - Math.exp(-15 * (dtMs / 1000));
      this.container.x += (this.targetX - this.container.x) * alpha;
      this.container.y += (this.targetY - this.container.y) * alpha;
    }

    this.container.setDepth(this.container.y);

    if (this.emoteBubble.visible && performance.now() > this.emoteHideAt) {
      this.emoteBubble.setVisible(false);
    }

    const spec = PLAYER_ANIMS[this.currentAnim];
    this.animElapsed += dtMs;
    const rawFrame = Math.floor((this.animElapsed / 1000) * spec.fps);

    let frameCol: number;
    if (this.currentAnim === "fish_wait") {
      // Loop last 2 bobber-ripple frames (cols 7 & 8) of cast row!
      frameCol = 7 + (rawFrame % 2);
    } else if (spec.loop) {
      frameCol = rawFrame % spec.frames;
    } else {
      frameCol = Math.min(spec.frames - 1, rawFrame);
      if (rawFrame >= spec.frames) {
        if (this.currentAnim === "fish_cast") {
          this.currentAnim = "fish_wait";
          this.animElapsed = 0;
          frameCol = 7;
        } else {
          this.currentAnim = "idle";
          this.animElapsed = 0;
          frameCol = 0;
        }
      }
    }

    this.applyFrame(frameCol);
  }

  private applyFrame(col: number): void {
    const spec = PLAYER_ANIMS[this.currentAnim];
    const dirIdx = this.currentFacing === "down" ? 0 : this.currentFacing === "up" ? 2 : 1;
    const flipX = this.currentFacing === "left";
    const row = spec.rows[dirIdx];
    const frameIndex = row * 9 + col;

    const layers = [this.base, this.shoes, this.pants, this.shirt, this.hair, this.hat, this.hands];
    for (const sp of layers) {
      sp.setFrame(frameIndex);
      sp.setFlipX(flipX);
    }

    if (spec.toolSheet && spec.toolRows) {
      const tRow = spec.toolRows[dirIdx];
      const cols = spec.toolSheet === "iron" ? 6 : 9;
      const tTex = spec.toolSheet === "iron" ? "pl_iron_tools" : "pl_fishing_rod";
      const tFrame = tRow * cols + Math.min(cols - 1, col);
      const tint = spec.toolSheet === "iron" ? TIER_TINTS[Math.min(3, this.toolTier)] : 0xffffff;

      const behind = this.currentFacing === "up";
      this.toolUnder.setVisible(behind);
      this.toolTop.setVisible(!behind);
      const activeTool = behind ? this.toolUnder : this.toolTop;
      if (activeTool.texture.key !== tTex) activeTool.setTexture(tTex);
      activeTool.setFrame(tFrame);
      activeTool.setFlipX(flipX);
      activeTool.setTint(tint);
    } else {
      this.toolUnder.setVisible(false);
      this.toolTop.setVisible(false);
    }
  }

  public setVisible(v: boolean): void {
    this.container.setVisible(v);
  }

  public setPosition(x: number, y: number): void {
    this.container.setPosition(x, y);
    this.targetX = x;
    this.targetY = y;
  }

  public destroy(): void {
    this.container.destroy(true);
  }
}
