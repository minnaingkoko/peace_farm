import Phaser from "phaser";
import {
  CROPS_BY_ID,
  findDoorWarpNear,
  findWarpAt,
  getItemDef,
  getSurfaceAt,
  hasAdjacentWater,
  isFarmableTile,
  isStaticSolidTile,
  isWaterTile,
  MAPS,
  PLAYER_SPEED,
  PLAYER_SPRINT_SPEED,
  SCARECROW_RADIUS_TILES,
  thinWallBlocksBox,
  TILE_SIZE,
  tileKey,
  type Appearance,
  type EffectBroadcast,
  type Facing,
  type PlayerAnim,
  type Season,
  type WarpPoint,
  type Weather,
  type ZoneId,
} from "@farm/shared";
import type { NetworkManager } from "../../net/NetworkManager.ts";
import { audioManager } from "../../audio/AudioManager.ts";
import { FENCE_4BIT_FRAME, MapRenderer, type GlowLight } from "../rendering/MapRenderer.ts";
import { LayeredPlayer } from "../rendering/LayeredPlayer.ts";
import { LightingWeather } from "../rendering/LightingWeather.ts";
import { JuiceEffects } from "../rendering/JuiceEffects.ts";
import { FishingController } from "../minigames/FishingController.ts";
import { hasUnreadMail } from "../../ui/mailboxLetters.ts";

interface CropVisual {
  sprite: Phaser.GameObjects.Sprite;
  ripeGlow?: Phaser.GameObjects.Arc;
  cropId: string;
  stage: number;
}

interface WorldObjVisual {
  sprite: Phaser.GameObjects.Sprite;
  shadow?: Phaser.GameObjects.Ellipse;
  kind: string;
  tx: number;
  ty: number;
}

interface AnimalVisual {
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Ellipse;
  produceBadge: Phaser.GameObjects.Container;
  targetX: number;
  targetY: number;
  kind: string;
  anim: string;
  facing: string;
  animElapsed: number;
}

interface DropVisual {
  sprite: Phaser.GameObjects.Sprite;
  baseY: number;
  phase: number;
  pickingUp: boolean;
}

interface SyncedCrowVisual {
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Ellipse;
  alertGroup: Phaser.GameObjects.Container;
  alertFill: Phaser.GameObjects.Rectangle;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  altitude: number;
  phase: string;
  facing: string;
  eatProgress: number;
  nibbleAccumMs: number;
}

export class WorldScene extends Phaser.Scene {
  private net!: NetworkManager;
  private mapRenderer!: MapRenderer;
  private lighting!: LightingWeather;
  private juice!: JuiceEffects;
  public fishing!: FishingController;

  private players = new Map<string, LayeredPlayer>();
  private crops = new Map<string, CropVisual>();
  private worldObjs = new Map<string, WorldObjVisual>();
  private animals = new Map<string, AnimalVisual>();
  private drops = new Map<string, DropVisual>();
  private npcSprites: Phaser.GameObjects.GameObject[] = [];
  private crows = new Map<string, SyncedCrowVisual>();

  private currentZone: ZoneId = "farm";
  private currentSeason: Season = "spring";
  private currentWeather: Weather = "sunny";
  private localX = 8 * TILE_SIZE + 8;
  private localY = 11 * TILE_SIZE + 8;
  private localFacing: Facing = "down";
  private isWarping = false;
  private warpCooldownUntil = 0;
  private doorPushAccum = 0;
  private moveSendAccum = 0;
  private footstepAccum = 0;
  private rustleCooldownUntil = 0;
  private lastActionTime = 0;

  private cursorGraphics!: Phaser.GameObjects.Graphics;
  private lastPromptKey = "";
  private keys!: {
    w: Phaser.Input.Keyboard.Key;
    a: Phaser.Input.Keyboard.Key;
    s: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    shift: Phaser.Input.Keyboard.Key;
    f: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key;
  };

  public isModalOpen = false;
  public onHudRefresh?: () => void;
  public onContextPrompt?: (prompt: { key: string; label: string } | null) => void;
  public onSleepTuckInUi?: (passedOut: boolean) => void;
  public onSleepCancelUi?: () => void;
  public onDaySummaryUi?: (payload: any) => void;
  public onDayStartedUi?: (info?: { day: number; season: string; year: number; weather: string }) => void;

  constructor() {
    super("WorldScene");
  }

  public init(data: {
    net: NetworkManager;
    hudRoot: HTMLElement;
    onHudRefresh?: () => void;
    onContextPrompt?: (prompt: { key: string; label: string } | null) => void;
    onSleepTuckInUi?: (passedOut: boolean) => void;
    onSleepCancelUi?: () => void;
    onDaySummaryUi?: (payload: any) => void;
    onDayStartedUi?: (info?: { day: number; season: string; year: number; weather: string }) => void;
  }): void {
    this.net = data.net;
    this.onHudRefresh = data.onHudRefresh;
    this.onContextPrompt = data.onContextPrompt;
    this.onSleepTuckInUi = data.onSleepTuckInUi;
    this.onSleepCancelUi = data.onSleepCancelUi;
    this.onDaySummaryUi = data.onDaySummaryUi;
    this.onDayStartedUi = data.onDayStartedUi;
    this.fishing = new FishingController(
      data.hudRoot,
      (success) => {
        this.net.sendFishResolve(success);
        const lp = this.players.get(this.net.sessionId);
        lp?.setFishingWaiting(false, this.localFacing);
      },
      (phase) => {
        const lp = this.players.get(this.net.sessionId);
        if (phase === "waiting" || phase === "bite") {
          lp?.triggerAction("fish_cast", this.localFacing, 0);
        } else if (phase === "reeling") {
          lp?.setFishingWaiting(true, this.localFacing);
        } else {
          lp?.setFishingWaiting(false, this.localFacing);
        }
      }
    );
  }

  create(): void {
    this.cameras.main.setBackgroundColor("#19261d");
    this.updateCameraZoom();
    this.scale.on("resize", () => this.updateCameraZoom());

    this.mapRenderer = new MapRenderer(this);
    this.lighting = new LightingWeather(this);
    this.juice = new JuiceEffects(this);

    this.cursorGraphics = this.add.graphics().setDepth(15000);

    this.setupInput();
    this.bindNetworkState();
    window.addEventListener("meadowbrook:mail-read", () => {
      this.mapRenderer.setUnreadMail(false);
    });

    // Render initial zone immediately
    const lp = this.net.localPlayer;
    this.currentZone = (lp?.zone as ZoneId) || "farm";
    this.currentSeason = (this.net.state?.season as Season) || "spring";
    this.currentWeather = (this.net.state?.weather as Weather) || "sunny";
    if (lp) {
      this.localX = lp.x;
      this.localY = lp.y;
    }
    this.rebuildZoneView();
  }

  private updateCameraZoom(): void {
    const minDim = Math.min(this.scale.width, this.scale.height);
    const zoom = minDim >= 720 ? 3 : minDim >= 480 ? 2.5 : 2;
    this.cameras.main.setZoom(zoom);
    this.applyCameraBounds();
  }

  private applyCameraBounds(): void {
    const map = MAPS[this.currentZone];
    if (!map) return;
    const zoom = this.cameras.main.zoom || 3;
    const mapW = map.width * TILE_SIZE;
    const mapH = map.height * TILE_SIZE;
    const viewW = this.scale.width / zoom;
    const viewH = this.scale.height / zoom;
    const padX = Math.max(0, (viewW - mapW) / 2);
    const padY = Math.max(0, (viewH - mapH) / 2);
    this.cameras.main.setBounds(-padX, -padY, mapW + padX * 2, mapH + padY * 2);
  }

  private setupInput(): void {
    const kb = this.input.keyboard!;
    this.keys = {
      w: kb.addKey(Phaser.Input.Keyboard.KeyCodes.W, false),
      a: kb.addKey(Phaser.Input.Keyboard.KeyCodes.A, false),
      s: kb.addKey(Phaser.Input.Keyboard.KeyCodes.S, false),
      d: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D, false),
      up: kb.addKey(Phaser.Input.Keyboard.KeyCodes.UP, false),
      down: kb.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN, false),
      left: kb.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT, false),
      right: kb.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT, false),
      shift: kb.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT, false),
      f: kb.addKey(Phaser.Input.Keyboard.KeyCodes.F, false),
      space: kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE, false),
    };

    // Disable browser context menu on canvas so Right-Click interacts smoothly!
    this.input.mouse?.disableContextMenu();

    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      // Clicking the game canvas ALWAYS releases focus from chat/HUD inputs so keys & clicks never stay frozen!
      if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
        document.activeElement.blur();
      }
      if (this.isModalOpen || this.fishing.phase !== "idle") return;
      const worldPt = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      const tx = Math.floor(worldPt.x / TILE_SIZE);
      const ty = Math.floor(worldPt.y / TILE_SIZE);

      // Turn player toward clicked tile
      const dx = worldPt.x - this.localX;
      const dy = worldPt.y - this.localY;
      if (Math.abs(dx) > Math.abs(dy)) {
        this.localFacing = dx >= 0 ? "right" : "left";
      } else {
        this.localFacing = dy >= 0 ? "down" : "up";
      }

      if (pointer.rightButtonDown()) {
        const clickedDoor = this.findClickedDoor(tx, ty);
        if (clickedDoor) {
          this.triggerDoorWarp(clickedDoor);
        } else {
          this.net.sendInteract(tx, ty);
        }
      } else {
        this.triggerPrimaryUse(tx, ty);
      }
    });

    this.keys.f.on("down", () => {
      if (this.isModalOpen || this.isInputFocused() || this.fishing.phase !== "idle") return;
      const ptx = Math.floor(this.localX / TILE_SIZE);
      const pty = Math.floor(this.localY / TILE_SIZE);
      const doorRadius = MAPS[this.currentZone]?.isIndoor ? 1.55 : 1.95;
      const nearbyDoor = findDoorWarpNear(this.currentZone, ptx, pty, doorRadius);
      if (nearbyDoor) {
        this.triggerDoorWarp(nearbyDoor);
        return;
      }
      const target = this.findBestInteractTarget();
      this.net.sendInteract(target.tx, target.ty);
    });

    this.keys.space.on("down", () => {
      if (this.isModalOpen || this.isInputFocused() || this.fishing.phase !== "idle") return;
      const target = this.getFacingTile();
      this.triggerPrimaryUse(target.tx, target.ty);
    });
  }

  private isInputFocused(): boolean {
    const tag = document.activeElement?.tagName;
    return tag === "INPUT" || tag === "TEXTAREA";
  }

  private getFacingTile(): { tx: number; ty: number } {
    const ptx = Math.floor(this.localX / TILE_SIZE);
    const pty = Math.floor(this.localY / TILE_SIZE);
    const dx = this.localFacing === "right" ? 1 : this.localFacing === "left" ? -1 : 0;
    const dy = this.localFacing === "down" ? 1 : this.localFacing === "up" ? -1 : 0;
    return { tx: ptx + dx, ty: pty + dy };
  }

  /** Forgiving Stardew-style interact target resolver: checks facing tile, feet tile, then nearest adjacent interactable! */
  private findBestInteractTarget(): { tx: number; ty: number } {
    const facing = this.getFacingTile();
    const ptx = Math.floor(this.localX / TILE_SIZE);
    const pty = Math.floor(this.localY / TILE_SIZE);

    const hasInteractiveAt = (tx: number, ty: number): boolean => {
      let found = false;
      this.worldObjs.forEach((o) => {
        if (
          o.tx === tx &&
          o.ty === ty &&
          (o.kind === "forage" || o.kind === "chest" || o.kind === "weed" || o.kind === "scarecrow")
        ) {
          found = true;
        }
      });
      if (found) return true;
      const crop = this.crops.get(tileKey(tx, ty));
      if (crop && crop.stage >= 3) return true;
      return false;
    };

    if (hasInteractiveAt(facing.tx, facing.ty)) return facing;
    if (hasInteractiveAt(ptx, pty)) return { tx: ptx, ty: pty };

    // Check nearby animals first so pressing F next to a chicken/cow always pets & collects!
    let bestAnimal: { tx: number; ty: number; d: number } | null = null;
    this.animals.forEach((a) => {
      const d = Math.hypot(a.sprite.x - this.localX, a.sprite.y - this.localY);
      if (d <= 34 && (!bestAnimal || d < bestAnimal.d)) {
        bestAnimal = { tx: Math.floor(a.sprite.x / TILE_SIZE), ty: Math.floor(a.sprite.y / TILE_SIZE), d };
      }
    });
    if (bestAnimal) return { tx: (bestAnimal as { tx: number; ty: number }).tx, ty: (bestAnimal as { tx: number; ty: number }).ty };

    // Check nearest forageable / chest / ripe crop within 1.5 tiles
    let bestTile: { tx: number; ty: number; d: number } | null = null;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const tx = ptx + dx;
        const ty = pty + dy;
        if (hasInteractiveAt(tx, ty)) {
          const d = Math.hypot(dx, dy);
          if (!bestTile || d < bestTile.d) bestTile = { tx, ty, d };
        }
      }
    }
    if (bestTile) return { tx: bestTile.tx, ty: bestTile.ty };

    // Check nearby map interact spots & readable wooden signs
    const map = MAPS[this.currentZone];
    for (const spot of map.interactSpots) {
      if (Math.hypot(ptx - spot.tx, pty - spot.ty) <= spot.radiusTiles) {
        return { tx: spot.tx, ty: spot.ty };
      }
    }
    for (const p of map.props) {
      if (p.kind === "sign" && p.label && Math.hypot(ptx - p.tx, pty - p.ty) <= 2.2) {
        return { tx: p.tx, ty: p.ty };
      }
    }

    return facing;
  }

  private findClickedDoor(tx: number, ty: number): WarpPoint | undefined {
    const ptx = Math.floor(this.localX / TILE_SIZE);
    const pty = Math.floor(this.localY / TILE_SIZE);
    const door = findDoorWarpNear(this.currentZone, tx, ty, 1.75);
    if (!door) return undefined;
    const dcx = door.rect.x + (door.rect.w - 1) * 0.5;
    const dcy = door.rect.y + (door.rect.h - 1) * 0.5;
    if (Math.hypot(ptx - dcx, pty - dcy) <= 2.8) return door;
    return undefined;
  }

  private triggerDoorWarp(warp: WarpPoint): void {
    if (this.isWarping || performance.now() < this.warpCooldownUntil) return;
    if (!this.net.isConnected) {
      this.net.onToast?.({ text: "Reconnecting to farm server — try entering again in a moment!", kind: "error" });
      return;
    }
    if (this.fishing.phase !== "idle") this.fishing.cancel();
    this.isWarping = true;
    this.doorPushAccum = 0;
    this.warpCooldownUntil = performance.now() + 800;
    audioManager.playDoorOpen();

    const isExteriorDoor = !MAPS[this.currentZone]?.isIndoor && !!warp.doorVisual;
    if (isExteriorDoor) {
      this.mapRenderer.playDoorOpen(warp.id, () => {
        this.juice.playDoorFade(() => {
          this.net.sendWarp(warp.id);
        });
      });
    } else {
      this.juice.playDoorFade(() => {
        this.net.sendWarp(warp.id);
      });
    }
    this.time.delayedCall(950, () => {
      this.isWarping = false;
    });
  }

  /** Cleanly re-binds Colyseus room listeners & visuals after an automatic server reconnect */
  public handleReconnected(): void {
    this.isWarping = false;
    this.doorPushAccum = 0;
    this.warpCooldownUntil = 0;
    if (this.fishing?.phase !== "idle") this.fishing.cancel();

    this.players.forEach((p) => p.destroy());
    this.players.clear();
    this.bindNetworkState();

    const lp = this.net.localPlayer;
    if (lp) {
      this.currentZone = (lp.zone as ZoneId) || "farm";
      this.localX = lp.x;
      this.localY = lp.y;
    }
    this.currentSeason = (this.net.state?.season as Season) || this.currentSeason;
    this.currentWeather = (this.net.state?.weather as Weather) || this.currentWeather;
    this.rebuildZoneView();
  }

  private triggerPrimaryUse(tx: number, ty: number): void {
    const now = performance.now();
    if (now - this.lastActionTime < 220) return;
    this.lastActionTime = now;

    // 1. Clicking a nearby house/shop door opens it with a wooden swing animation!
    const clickedDoor = this.findClickedDoor(tx, ty);
    if (clickedDoor) {
      this.triggerDoorWarp(clickedDoor);
      return;
    }

    // 2. Clicking a nearby villager (even across a 1-tile shop counter!) opens their Stardew dialogue!
    const ptx = Math.floor(this.localX / TILE_SIZE);
    const pty = Math.floor(this.localY / TILE_SIZE);
    const map = MAPS[this.currentZone];
    const clickedNpc = map.npcs.find(
      (n) => Math.hypot(n.tx - tx, n.ty - ty) <= 1.65 && Math.hypot(n.tx - ptx, n.ty - pty) <= 3.2
    );
    if (clickedNpc) {
      this.net.sendInteract(clickedNpc.tx, clickedNpc.ty);
      return;
    }

    // 3. Clicking any nearby interactive fixture (Shipping Bin, Mailbox, Bell, Bed, Piano, Anvil, Fireplace, Bookshelf, etc.)
    const clickedSpot = map.interactSpots.find(
      (s) =>
        s.kind !== "npc" &&
        Math.hypot(s.tx - tx, s.ty - ty) <= 1.5 &&
        Math.hypot(s.tx - ptx, s.ty - pty) <= s.radiusTiles + 0.35
    );
    if (clickedSpot) {
      this.net.sendInteract(clickedSpot.tx, clickedSpot.ty);
      return;
    }

    // 4. Clicking a readable wooden sign
    const clickedSign = map.props.find(
      (pr) =>
        pr.kind === "sign" &&
        pr.label &&
        Math.hypot(pr.tx - tx, pr.ty - ty) <= 1.2 &&
        Math.hypot(pr.tx - ptx, pr.ty - pty) <= 2.3
    );
    if (clickedSign) {
      this.net.sendInteract(clickedSign.tx, clickedSign.ty);
      return;
    }

    const lp = this.net.localPlayer;
    if (!lp) return;
    const slot = lp.inventory?.[lp.selectedSlot];
    const itemId = slot?.itemId || "";
    const def = itemId ? getItemDef(itemId) : undefined;

    if (def?.toolKind === "fishing_rod") {
      if (isWaterTile(this.currentZone, tx, ty) || hasAdjacentWater(this.currentZone, Math.floor(this.localX / TILE_SIZE), Math.floor(this.localY / TILE_SIZE))) {
        this.net.sendFishCast(tx, ty);
      } else {
        this.net.onToast?.({ text: "Stand next to water and click the water to cast!", kind: "info" });
      }
      return;
    }

    // Immediate snappy local swing animation for responsive feel (only play swing swoosh on axe/pickaxe, never heavy club on hoe!)
    if (def?.toolKind) {
      const animMap: Record<string, PlayerAnim> = {
        hoe: "hoe",
        watering_can: "water",
        axe: "axe",
        pickaxe: "pickaxe",
      };
      const anim = animMap[def.toolKind];
      if (anim) {
        this.players.get(this.net.sessionId)?.triggerAction(anim, this.localFacing, lp.toolTier || 0);
        if (def.toolKind === "axe" || def.toolKind === "pickaxe") {
          audioManager.playSfx("swing", 0.28, 0.08, 1.05);
        }
      }
    }

    this.net.sendUseItem(tx, ty, this.localFacing);
  }

  // ==================== NETWORK SYNC (Colyseus 0.18 Callbacks.get) ====================

  private bindNetworkState(): void {
    const cb = this.net.callbacks as any;
    if (!cb) return;

    cb.onAdd("players", (player: any, sessionId: string) => {
      const app = this.extractAppearance(player.appearance);
      const visual = new LayeredPlayer(this, player.x, player.y, player.name, app);
      this.players.set(sessionId, visual);
      visual.setVisible(player.zone === this.currentZone);

      if (sessionId === this.net.sessionId) {
        this.localX = player.x;
        this.localY = player.y;
        this.cameras.main.startFollow(visual.container, true, 0.14, 0.14);
        cb.onAdd(player, "inventory", (slot: any) => {
          this.onHudRefresh?.();
          cb.onChange(slot, () => this.onHudRefresh?.());
        });
      }

      cb.onChange(player, () => {
        const v = this.players.get(sessionId);
        if (!v) return;
        v.applyAppearance(this.extractAppearance(player.appearance), player.name);

        if (sessionId === this.net.sessionId) {
          if (player.zone !== this.currentZone) {
            const wasIndoor = !!MAPS[this.currentZone]?.isIndoor;
            this.currentZone = player.zone as ZoneId;
            this.localX = player.x;
            this.localY = player.y;
            if (player.facing) this.localFacing = player.facing as Facing;
            this.isWarping = false;
            this.doorPushAccum = 0;
            this.warpCooldownUntil = performance.now() + 500;
            v.setPosition(player.x, player.y);
            this.rebuildZoneView();
            this.cameras.main.centerOn(player.x, player.y);
            // Stepping back outside plays the wooden door swinging shut behind you!
            if (wasIndoor && !MAPS[this.currentZone]?.isIndoor) {
              const exitDoor = findDoorWarpNear(
                this.currentZone,
                Math.floor(player.x / TILE_SIZE),
                Math.floor(player.y / TILE_SIZE) - 1,
                1.6
              );
              if (exitDoor) {
                this.mapRenderer.playDoorClose(exitDoor.id);
                audioManager.playDoorClose();
              }
            }
          } else if (
            !this.isWarping &&
            (player.inBed || Math.hypot(player.x - this.localX, player.y - this.localY) > 36)
          ) {
            // Authoritative snap (climbing cleanly into bed OR morning wake-up reset!)
            this.localX = player.x;
            this.localY = player.y;
            v.setPosition(player.x, player.y);
          }
          if (player.emote) v.showEmote(player.emote, player.emoteSeq);
        } else {
          v.setVisible(player.zone === this.currentZone);
          v.targetX = player.x;
          v.targetY = player.y;
          if (
            player.anim === "axe" ||
            player.anim === "pickaxe" ||
            player.anim === "hoe" ||
            player.anim === "water" ||
            player.anim === "fish_cast" ||
            player.anim === "fish_reel"
          ) {
            v.triggerAction(player.anim as PlayerAnim, player.facing as Facing, player.toolTier || 0, player.actionSeq);
          } else {
            v.setMotion(player.facing as Facing, player.anim === "walk", !!player.inBed, player.toolTier || 0);
          }
          if (player.emote) v.showEmote(player.emote, player.emoteSeq);
        }
        this.onHudRefresh?.();
      });

      this.onHudRefresh?.();
    });

    cb.onRemove("players", (_player: any, sessionId: string) => {
      this.players.get(sessionId)?.destroy();
      this.players.delete(sessionId);
      this.onHudRefresh?.();
    });

    cb.onAdd("tilledTiles", (tile: any, key: string) => {
      this.refreshFarmlandAndCrop(key, tile);
      cb.onChange(tile, () => this.refreshFarmlandAndCrop(key, tile));
    });
    cb.onRemove("tilledTiles", (_tile: any, key: string) => {
      this.removeCropVisual(key);
      this.syncAllFarmland();
    });

    cb.onAdd("worldObjects", (obj: any, id: string) => {
      this.syncWorldObject(id, obj);
      cb.onChange(obj, () => this.syncWorldObject(id, obj));
    });
    cb.onRemove("worldObjects", (_obj: any, id: string) => {
      const existing = this.worldObjs.get(id);
      const wasFenceOrLight = existing && (existing.kind === "wood_fence" || existing.kind === "campfire" || existing.kind === "lantern_post");
      existing?.sprite.destroy();
      existing?.shadow?.destroy();
      this.worldObjs.delete(id);
      if (wasFenceOrLight) {
        this.refreshFenceMasks();
        this.refreshDynamicLights();
      }
    });

    cb.onAdd("animals", (ani: any, id: string) => {
      this.syncAnimal(id, ani);
      cb.onChange(ani, () => this.syncAnimal(id, ani));
    });
    cb.onRemove("animals", (_ani: any, id: string) => {
      const v = this.animals.get(id);
      if (v) {
        v.sprite.destroy();
        v.shadow.destroy();
        v.produceBadge.destroy();
        this.animals.delete(id);
      }
    });

    cb.onAdd("droppedItems", (drop: any, id: string) => {
      this.syncDrop(id, drop);
      cb.onChange(drop, () => this.syncDrop(id, drop));
    });
    cb.onRemove("droppedItems", (_drop: any, id: string) => {
      this.drops.get(id)?.sprite.destroy();
      this.drops.delete(id);
    });

    cb.onAdd("crows", (crow: any, id: string) => {
      this.syncCrow(id, crow);
      cb.onChange(crow, () => this.syncCrow(id, crow));
    });
    cb.onRemove("crows", (_crow: any, id: string) => {
      const c = this.crows.get(id);
      if (c) {
        c.sprite.destroy();
        c.shadow.destroy();
        c.alertGroup.destroy();
        this.crows.delete(id);
      }
    });

    cb.onAdd("chests", (chest: any) => {
      cb.onAdd(chest, "slots", (slot: any) => {
        cb.onChange(slot, () => this.onHudRefresh?.());
      });
    });

    cb.listen("season", (season: string) => {
      if (season && season !== this.currentSeason) {
        this.currentSeason = season as Season;
        this.rebuildZoneView();
      }
      this.updateMusic();
      this.onHudRefresh?.();
    });
    cb.listen("weather", (weather: string) => {
      if (weather && weather !== this.currentWeather) {
        this.currentWeather = weather as Weather;
        this.refreshWeatherAndLights();
      }
      this.updateMusic();
      this.onHudRefresh?.();
    });
    cb.listen("minutesOfDay", () => {
      this.updateMusic();
      this.onHudRefresh?.();
    });
    cb.listen("day", () => this.onHudRefresh?.());
    cb.listen("gold", () => this.onHudRefresh?.());
    cb.listen("sleepingCount", () => this.onHudRefresh?.());
    cb.listen("totalPlayers", () => this.onHudRefresh?.());
    cb.listen("shippingCount", () => this.onHudRefresh?.());

    // Wire server events
    this.net.onEffect = (fx: EffectBroadcast) => {
      if (fx.zone !== this.currentZone) return;
      if (fx.kind === "hearth") {
        const isLit = this.mapRenderer.toggleFireplaceNear(fx.tx, fx.ty);
        if (isLit !== null) {
          this.juice.spawnFloatText(
            fx.tx * TILE_SIZE + 16,
            fx.ty * TILE_SIZE,
            isLit ? "Hearth Lit!" : "Hearth Doused",
            isLit ? "#ffb366" : "#b8b0a8"
          );
        }
      }
      this.juice.handleBroadcastEffect(fx, fx.playerId === this.net.sessionId);
    };
    this.net.onFishOffer = (offer) => {
      this.fishing.startWithOffer(offer);
    };
    this.net.onSleepTuckIn = (info) => {
      this.juice.spawnSleepZzz(this.localX, this.localY);
      audioManager.playSfx("sleep", 0.65, 0);
      audioManager.fadeOutMusic(1350);
      this.onSleepTuckInUi?.(!!info?.passedOut);
    };
    this.net.onSleepCancel = () => {
      audioManager.restoreMusicVolume(500);
      this.onSleepCancelUi?.();
    };
    this.net.onDaySummary = (payload) => {
      if (payload?.passedOut) {
        audioManager.playSfx("sleep", 0.65, 0);
        audioManager.fadeOutMusic(1100);
      }
      this.onDaySummaryUi?.(payload);
    };
    this.net.onDayStarted = (info) => {
      const lp = this.net.localPlayer;
      if (lp) {
        this.localX = lp.x;
        this.localY = lp.y;
        this.localFacing = (lp.facing as Facing) || "down";
        this.players.get(this.net.sessionId)?.setPosition(lp.x, lp.y);
      }
      this.rebuildZoneView();
      audioManager.restoreMusicVolume(1400);
      this.onDayStartedUi?.(info);
    };
  }

  private extractAppearance(a: any): Appearance {
    return {
      hairStyle: a?.hairStyle ?? 1,
      hairColor: a?.hairColor ?? "Brown",
      shirtStyle: a?.shirtStyle ?? "farmer",
      shirtColor: a?.shirtColor ?? "Blue",
      pantsColor: a?.pantsColor ?? "Blue",
      shoeColor: a?.shoeColor ?? "Brown",
      hasHat: !!a?.hasHat,
    };
  }

  // ==================== ZONE & ENTITY RENDERING ====================

  private rebuildZoneView(): void {
    if (this.fishing?.phase !== "idle") this.fishing.cancel();
    const map = MAPS[this.currentZone];
    this.cameras.main.setBackgroundColor(map.isIndoor ? "#140f0c" : "#19261d");
    this.mapRenderer.renderZone(this.currentZone, this.currentSeason);
    this.refreshMailboxBadge();
    this.applyCameraBounds();

    // Clear & rebuild zone-filtered entities
    this.crops.forEach((c) => {
      c.sprite.destroy();
      c.ripeGlow?.destroy();
    });
    this.crops.clear();

    this.worldObjs.forEach((o) => {
      o.sprite.destroy();
      o.shadow?.destroy();
    });
    this.worldObjs.clear();

    this.animals.forEach((a) => {
      a.sprite.destroy();
      a.shadow.destroy();
      a.produceBadge.destroy();
    });
    this.animals.clear();

    this.drops.forEach((d) => d.sprite.destroy());
    this.drops.clear();

    this.npcSprites.forEach((s) => s.destroy());
    this.npcSprites = [];

    this.crows.forEach((c) => {
      c.sprite.destroy();
      c.shadow.destroy();
      c.alertGroup.destroy();
    });
    this.crows.clear();

    // Render NPCs for this zone
    for (const npc of map.npcs) {
      const px = npc.tx * TILE_SIZE + 8;
      const py = npc.ty * TILE_SIZE + 8;
      const animKey =
        npc.id === "npc_farmer_bob"
          ? "npc_bob_idle"
          : npc.id === "npc_lumberjack_jack"
          ? "npc_jack_idle"
          : npc.id === "npc_chef_chloe"
          ? "npc_chloe_idle"
          : "npc_fin_idle";
      const sp = this.add
        .sprite(px, py - 4, npc.textureKey, 0)
        .setOrigin(0.5, 0.56)
        .setDepth(py)
        .play(animKey);
      const lbl = this.add
        .text(px, py - 24, npc.name.replace(/ /g, "  "), {
          fontFamily: "PixelFont, monospace",
          fontSize: "8px",
          color: "#ffe799",
          stroke: "#1d140e",
          strokeThickness: 3,
        })
        .setOrigin(0.5, 1)
        .setResolution(2)
        .setDepth(py + 1);
      this.npcSprites.push(sp, lbl);
    }

    // Re-sync visibility of players
    this.net.state?.players?.forEach((p: any, sid: string) => {
      const v = this.players.get(sid);
      if (v) v.setVisible(p.zone === this.currentZone);
    });

    // Re-sync farmland, crops, worldObjects, animals, drops, and live farm crows
    this.syncAllFarmland();
    this.net.state?.tilledTiles?.forEach((t: any, k: string) => this.syncCropVisual(k, t));
    this.net.state?.worldObjects?.forEach((o: any, id: string) => this.syncWorldObject(id, o));
    this.net.state?.animals?.forEach((a: any, id: string) => this.syncAnimal(id, a));
    this.net.state?.droppedItems?.forEach((d: any, id: string) => this.syncDrop(id, d));
    this.net.state?.crows?.forEach((c: any, id: string) => this.syncCrow(id, c));

    this.refreshFenceMasks();
    this.refreshWeatherAndLights();
    this.updateMusic();
    this.onHudRefresh?.();
  }

  private refreshMailboxBadge(): void {
    const st = this.net.state;
    if (!st || this.currentZone !== "farm") return;
    const unread = hasUnreadMail({
      day: st.day ?? 1,
      season: (st.season as Season) || "spring",
      year: st.year ?? 1,
      weather: (st.weather as Weather) || "sunny",
      farmName: st.farmName || "Meadowbrook Farm",
      gold: st.gold ?? 200,
      animalsCount: st.animals?.size ?? 0,
    });
    this.mapRenderer.setUnreadMail(unread);
  }

  private refreshWeatherAndLights(): void {
    const map = MAPS[this.currentZone];
    const lights = this.collectAllGlowLights();
    this.lighting.configureZone(
      this.currentZone,
      map.width * TILE_SIZE,
      map.height * TILE_SIZE,
      this.currentSeason,
      this.currentWeather,
      lights
    );
  }

  private refreshDynamicLights(): void {
    this.lighting.rebuildLights(this.collectAllGlowLights());
  }

  private collectAllGlowLights(): GlowLight[] {
    const lights: GlowLight[] = [...this.mapRenderer.glowLights];
    this.worldObjs.forEach((o) => {
      const x = o.tx * TILE_SIZE + 8;
      const y = o.ty * TILE_SIZE + 8;
      if (o.kind === "campfire") lights.push({ x, y: y - 4, radius: 74, color: 0xff9b3d });
      if (o.kind === "lantern_post") lights.push({ x, y: y - 22, radius: 68, color: 0xffc45c });
    });
    return lights;
  }

  private updateMusic(): void {
    audioManager.updateAmbience(
      "world",
      this.currentZone,
      this.currentSeason,
      this.net.state?.minutesOfDay ?? 480,
      this.currentWeather
    );
  }

  private syncAllFarmland(): void {
    const map = new Map<string, { tx: number; ty: number; watered: boolean }>();
    this.net.state?.tilledTiles?.forEach((t: any, k: string) => {
      map.set(k, { tx: t.tx, ty: t.ty, watered: !!t.watered });
    });
    this.mapRenderer.syncFarmland(map);
  }

  private refreshFarmlandAndCrop(key: string, tile: any): void {
    this.syncAllFarmland();
    this.syncCropVisual(key, tile);
  }

  private removeCropVisual(key: string): void {
    const c = this.crops.get(key);
    if (c) {
      c.sprite.destroy();
      c.ripeGlow?.destroy();
      this.crops.delete(key);
    }
  }

  private syncCropVisual(key: string, tile: any): void {
    if (this.currentZone !== "farm" || !tile.cropId) {
      this.removeCropVisual(key);
      return;
    }
    const def = CROPS_BY_ID[tile.cropId];
    if (!def) {
      this.removeCropVisual(key);
      return;
    }
    const stage = Math.max(0, Math.min(3, tile.stage || 0));
    const frame = def.sheetRow * 7 + (2 + stage);
    const px = tile.tx * TILE_SIZE + 8;
    const py = tile.ty * TILE_SIZE + 15;

    let cv = this.crops.get(key);
    if (!cv) {
      const sp = this.add.sprite(px, py, "crops_sheet", frame).setOrigin(0.5, 1).setDepth(py);
      cv = { sprite: sp, cropId: tile.cropId, stage };
      this.crops.set(key, cv);
    } else {
      cv.sprite.setFrame(frame);
      cv.cropId = tile.cropId;
      cv.stage = stage;
    }

    if (stage >= 3 && !cv.ripeGlow) {
      cv.ripeGlow = this.add.circle(px + 4, py - 12, 1.5, 0xfff5a8, 0.85).setDepth(py + 1);
      this.tweens.add({
        targets: cv.ripeGlow,
        alpha: 0.25,
        duration: 900,
        yoyo: true,
        repeat: -1,
      });
    } else if (stage < 3 && cv.ripeGlow) {
      cv.ripeGlow.destroy();
      cv.ripeGlow = undefined;
    }
  }

  private syncWorldObject(id: string, obj: any): void {
    if (obj.zone !== this.currentZone) {
      const old = this.worldObjs.get(id);
      if (old) {
        old.sprite.destroy();
        old.shadow?.destroy();
        this.worldObjs.delete(id);
      }
      return;
    }

    const px = obj.tx * TILE_SIZE + 8;
    const py = obj.ty * TILE_SIZE + 14;
    const depth = obj.kind === "stone_path" ? 3 : py;

    const existing = this.worldObjs.get(id);
    if (existing) {
      if (existing.kind === obj.kind) {
        // Shake if hit!
        this.tweens.add({
          targets: existing.sprite,
          x: px + 2,
          duration: 45,
          yoyo: true,
          repeat: 1,
          onComplete: () => existing.sprite.setX(px),
        });
        return;
      }
      existing.sprite.destroy();
      existing.shadow?.destroy();
      this.worldObjs.delete(id);
    }

    let sp: Phaser.GameObjects.Sprite;
    if (obj.kind === "tree_oak" || obj.kind === "tree_birch" || obj.kind === "tree_spruce") {
      sp = this.add.sprite(px, py + 2, obj.kind, 1).setOrigin(0.5, 0.92).setDepth(depth);
      if (this.currentSeason === "autumn" && obj.kind === "tree_oak") sp.setTint(0xf2a85c);
      if (this.currentSeason === "winter") sp.setTint(0xd8ecff);
    } else if (obj.kind.startsWith("stump_")) {
      const species = obj.kind.replace("stump_", "");
      const tex = species === "birch" ? "tree_birch" : species === "spruce" ? "tree_spruce" : "tree_oak";
      sp = this.add.sprite(px, py + 2, tex, 0).setOrigin(0.5, 0.92).setDepth(depth - 2);
    } else if (obj.kind === "rock" || obj.kind === "copper_rock" || obj.kind === "iron_rock" || obj.kind === "gold_rock") {
      const row = obj.kind === "copper_rock" ? 1 : obj.kind === "gold_rock" ? 2 : 0;
      const col = obj.kind === "rock" ? 2 : 1;
      sp = this.add.sprite(px, py - 2, "ores_sheet", row * 8 + col).setOrigin(0.5, 0.75).setDepth(depth);
    } else if (obj.kind === "weed") {
      // Real Kenmi dry-land wild grass & weed clumps from Outdoor_Decor.png (frames 33, 87, 88) — drop Plant Fiber!
      const weedFrames = [33, 87, 88];
      const frame = weedFrames[Math.abs(obj.variant || 0) % weedFrames.length];
      sp = this.add.sprite(px, py - 2, "outdoor_decor", frame).setOrigin(0.5, 0.85).setDepth(depth);
      if (this.currentSeason === "autumn") sp.setTint(0xe0b76e);
      if (this.currentSeason === "winter") sp.setTint(0xcde2f5);
      const shadow = this.add.ellipse(px, py - 1, 11, 4, 0x162410, 0.24).setDepth(depth - 1);
      this.worldObjs.set(id, { sprite: sp, shadow, kind: obj.kind, tx: obj.tx, ty: obj.ty });
      return;
    } else if (obj.kind === "forage") {
      // Grounded, natural world forage sprites resting firmly on the ground with soft contact shadow!
      if (obj.itemId === "forage_mushroom") {
        sp = this.add.sprite(px, py - 3, "outdoor_decor", 27).setOrigin(0.5, 0.8).setDepth(depth);
      } else if (obj.itemId === "forage_flower") {
        sp = this.add.sprite(px, py - 3, "outdoor_decor", 12).setOrigin(0.5, 0.8).setDepth(depth);
      } else if (obj.itemId === "forage_berry") {
        sp = this.add.sprite(px, py - 4, "icon_food", 69).setOrigin(0.5, 0.8).setScale(0.75).setDepth(depth);
      } else {
        // Beach sea crystal resting on the sand
        sp = this.add.sprite(px, py - 4, "icon_resources", 4).setOrigin(0.5, 0.8).setScale(0.75).setDepth(depth);
      }
      const shadow = this.add.ellipse(px, py - 2, 10, 4, 0x162010, 0.28).setDepth(depth - 1);
      this.worldObjs.set(id, { sprite: sp, shadow, kind: obj.kind, tx: obj.tx, ty: obj.ty });
      return;
    } else if (obj.kind === "wood_fence") {
      sp = this.add.sprite(px, py - 6, "fences_sheet", 12).setDepth(depth);
    } else if (obj.kind === "stone_path") {
      sp = this.add.sprite(px, py - 6, "cobble_road", 4).setDepth(3);
    } else if (obj.kind === "chest") {
      sp = this.add.sprite(px, py - 4, "prop_chest_anim", 0).setOrigin(0.5, 0.75).setDepth(depth);
    } else if (obj.kind === "basic_sprinkler" || obj.kind === "quality_sprinkler") {
      // Crisp 1:1 animated farming sprinkler (Copper Basic vs Gold/Silver Quality) with rhythmic water spray!
      const isQuality = obj.kind === "quality_sprinkler";
      const texKey = isQuality ? "prop_sprinkler_quality" : "prop_sprinkler_basic";
      const animKey = isQuality ? "sprinkler_quality_spray" : "sprinkler_basic_spray";
      const startFrame = Math.abs((obj.tx * 3 + obj.ty * 5) % 8);
      sp = this.add
        .sprite(px, py - 1, texKey, 0)
        .setOrigin(0.5, 26 / 32)
        .setDepth(depth);
      sp.play({ key: animKey, startFrame });
      const shadow = this.add
        .ellipse(px, py - 1, 11, 4, 0x162410, 0.3)
        .setDepth(depth - 1);
      this.worldObjs.set(id, { sprite: sp, shadow, kind: obj.kind, tx: obj.tx, ty: obj.ty });
      return;
    } else if (obj.kind === "scarecrow") {
      sp = this.add.sprite(px, py, "scarecrows_sheet", 0).setOrigin(0.5, 0.85).setDepth(depth);
    } else if (obj.kind === "campfire") {
      sp = this.add.sprite(px, py, "prop_campfire_anim").play("campfire_burn").setOrigin(0.5, 0.85).setDepth(depth);
    } else if (obj.kind === "lantern_post") {
      sp = this.add.sprite(px, py + 2, "lantern_posts", 0).play("lantern_flicker").setOrigin(0.5, 0.92).setDepth(depth);
    } else {
      sp = this.add.sprite(px, py - 6, "outdoor_decor", 0).setDepth(depth);
    }

    this.worldObjs.set(id, { sprite: sp, kind: obj.kind, tx: obj.tx, ty: obj.ty });

    if (obj.kind === "wood_fence") this.refreshFenceMasks();
    if (obj.kind === "campfire" || obj.kind === "lantern_post") this.refreshDynamicLights();
  }

  private refreshFenceMasks(): void {
    const fenceCoords = new Set<string>();
    this.worldObjs.forEach((o) => {
      if (o.kind === "wood_fence") fenceCoords.add(`${o.tx},${o.ty}`);
    });
    this.worldObjs.forEach((o) => {
      if (o.kind !== "wood_fence") return;
      let mask = 0;
      if (fenceCoords.has(`${o.tx},${o.ty - 1}`)) mask |= 1;
      if (fenceCoords.has(`${o.tx + 1},${o.ty}`)) mask |= 2;
      if (fenceCoords.has(`${o.tx},${o.ty + 1}`)) mask |= 4;
      if (fenceCoords.has(`${o.tx - 1},${o.ty}`)) mask |= 8;
      o.sprite.setFrame(FENCE_4BIT_FRAME[mask] ?? 12);
    });
  }

  private syncAnimal(id: string, ani: any): void {
    if (this.currentZone !== "farm") return;
    let v = this.animals.get(id);
    if (!v) {
      const kind = ani.kind as "chicken" | "cow" | "sheep";
      const vIdx = ((ani.variant || 1) % (kind === "chicken" ? 3 : 2)) + 1;
      const texKey = `ani_${kind}_${vIdx}`;
      const shadow = this.add
        .ellipse(ani.x, ani.y + 3, kind === "chicken" ? 10 : 16, kind === "chicken" ? 4 : 6, 0x162410, 0.28)
        .setDepth(ani.y - 1);
      const sp = this.add.sprite(ani.x, ani.y, texKey, 0).setOrigin(0.5, 0.72).setDepth(ani.y);
      // Crisp grounded pixel-art produce badge (real Cute Fantasy egg/milk/wool icon, no floaty emoji!)
      const iconFrame = kind === "chicken" ? 14 : kind === "cow" ? 7 : 6;
      const pillBg = this.add.rectangle(0, 0, 13, 13, 0xfff6dc, 0.94).setStrokeStyle(1, 0x3b2213);
      const iconSp = this.add.image(0, 0, "icon_food", iconFrame).setScale(0.66);
      const badge = this.add
        .container(ani.x + 9, ani.y - 11, [pillBg, iconSp])
        .setDepth(ani.y + 10)
        .setVisible(!!ani.hasProduce);
      v = {
        sprite: sp,
        shadow,
        produceBadge: badge,
        targetX: ani.x,
        targetY: ani.y,
        kind,
        anim: ani.anim || "idle",
        facing: ani.facing || "left",
        animElapsed: Math.random() * 1000,
      };
      this.animals.set(id, v);
    } else {
      v.targetX = ani.x;
      v.targetY = ani.y;
      v.anim = ani.anim || "idle";
      v.facing = ani.facing || "left";
      v.produceBadge.setVisible(!!ani.hasProduce);
    }
  }

  private syncDrop(id: string, drop: any): void {
    if (drop.zone !== this.currentZone) {
      this.drops.get(id)?.sprite.destroy();
      this.drops.delete(id);
      return;
    }
    if (this.drops.has(id)) return;

    const def = getItemDef(drop.itemId);
    let tex = "icon_resources";
    let frame = 0;
    if (def) {
      if (def.icon.sheet === "tools") {
        tex = "icon_tools";
        frame = def.icon.col;
      } else if (def.icon.sheet === "resources") {
        tex = "icon_resources";
        frame = def.icon.row * 6 + def.icon.col;
      } else if (def.icon.sheet === "food") {
        tex = "icon_food";
        frame = def.icon.row * 8 + def.icon.col;
      } else if (def.icon.sheet === "other") {
        tex = "icon_other";
        frame = def.icon.row * 5 + def.icon.col;
      } else if (def.icon.sheet === "crops") {
        tex = "crops_sheet";
        frame = def.icon.row * 7 + def.icon.col;
      } else if (def.icon.sheet === "decor") {
        tex = def.icon.col === 0 ? "prop_chest_anim" : "scarecrows_sheet";
        frame = 0;
      }
    }
    const isSprinkler = drop.itemId === "basic_sprinkler" || drop.itemId === "quality_sprinkler";
    let sp: Phaser.GameObjects.Sprite;
    if (isSprinkler) {
      const iconKey = drop.itemId === "quality_sprinkler" ? "icon_sprinkler_quality" : "icon_sprinkler_basic";
      sp = this.add
        .sprite(drop.x, drop.y - 9, iconKey)
        .setOrigin(0.5, 0.82)
        .setScale(0.52)
        .setDepth(drop.y);
    } else {
      sp = this.add.sprite(drop.x, drop.y - 9, tex, frame).setScale(0.72).setDepth(drop.y);
    }
    // Single physical hop-and-land onto the ground (no endless floating!)
    this.tweens.add({
      targets: sp,
      y: drop.y,
      duration: 240,
      ease: "Bounce.easeOut",
    });
    this.drops.set(id, { sprite: sp, baseY: drop.y, phase: 0, pickingUp: false });
  }

  // ==================== UPDATE LOOP ====================

  update(time: number, delta: number): void {
    const dt = Math.min(0.05, delta / 1000);
    this.fishing.update(delta);

    this.updateLocalMovement(dt, delta);

    // Update all players
    this.players.forEach((v, sid) => {
      v.update(delta, sid === this.net.sessionId);
    });

    // Update animals smoothly
    this.animals.forEach((a) => {
      const alpha = 1 - Math.exp(-3.5 * dt);
      a.sprite.x += (a.targetX - a.sprite.x) * alpha;
      a.sprite.y += (a.targetY - a.sprite.y) * alpha;
      a.sprite.setDepth(a.sprite.y);
      a.sprite.setFlipX(a.facing === "right");
      a.shadow.setPosition(a.sprite.x, a.sprite.y + 3).setDepth(a.sprite.y - 1);
      a.produceBadge.setPosition(a.sprite.x + 9, a.sprite.y - 11);
      a.produceBadge.setDepth(a.sprite.y + 5);

      a.animElapsed += delta;
      // Verified rows for Chicken_01 (8 cols): 0=idle(2f), 1=walk(6f), 2=eat(8f), 6=sleep(8f)
      // Verified rows for Cow_01 / Sheep_01 (8 cols): 0=idle(2f), 3=walk(8f), 6=eat(8f), 11=sleep(8f)
      let row = 0;
      let frames = 2;
      let fps = 3;
      if (a.kind === "chicken") {
        if (a.anim === "walk") { row = 1; frames = 6; fps = 8; }
        else if (a.anim === "eat") { row = 2; frames = 8; fps = 7; }
        else if (a.anim === "sleep") { row = 6; frames = 8; fps = 4; }
      } else {
        if (a.anim === "walk") { row = 3; frames = 8; fps = 8; }
        else if (a.anim === "eat") { row = 6; frames = 8; fps = 6; }
        else if (a.anim === "sleep") { row = 11; frames = 8; fps = 4; }
      }
      const f = Math.floor((a.animElapsed / 1000) * fps) % frames;
      a.sprite.setFrame(row * 8 + f);
    });

    // Update dropped items + magnetic pickup!
    this.drops.forEach((d, id) => {
      const dist = Math.hypot(d.sprite.x - this.localX, d.sprite.y - this.localY);
      if (dist < 40) {
        const pull = 1 - Math.exp(-10 * dt);
        d.sprite.x += (this.localX - d.sprite.x) * pull;
        d.sprite.y += (this.localY - d.sprite.y) * pull;
        if (dist < 14 && !d.pickingUp) {
          d.pickingUp = true;
          this.net.sendPickup(id);
        }
      }
      d.sprite.setDepth(d.sprite.y);
    });

    this.updateCrows(dt, delta);
    this.updateCursorAndPrompts();
    const mins = this.net.state?.minutesOfDay ?? 480;
    this.mapRenderer.updateInteriorWindows(mins);
    this.lighting.update(time, delta, mins);
  }

  // ==================== SERVER-SYNCED LIVE FARM CROWS ====================

  private syncCrow(id: string, crow: any): void {
    if (this.currentZone !== "farm") return;
    if (!this.textures.exists("ani_crow")) return;

    let v = this.crows.get(id);
    if (!v) {
      const shadow = this.add.ellipse(crow.x, crow.y + 3, 10, 4, 0x101418, 0.25).setDepth(crow.y - 1);
      const startAlt = crow.phase === "swoop" ? 92 : 0;
      const sprite = this.add
        .sprite(crow.x, crow.y - startAlt, "ani_crow", 36)
        .setOrigin(0.5, 0.76)
        .setScale(0.86)
        .setDepth(startAlt > 5 ? 15800 : crow.y + 1)
        .play(crow.phase === "pecking" ? "crow_peck" : "crow_flap");

      // Crisp pixel-art crop-eating warning gauge above crow while actively nibbling an unprotected seed/plant!
      const barBg = this.add.rectangle(0, 0, 18, 4, 0x1f1410, 0.92).setStrokeStyle(0.8, 0xffe484, 0.9);
      const alertFill = this.add.rectangle(-8, 0, 0, 2.2, 0xff5a3d, 1).setOrigin(0, 0.5);
      const bangTxt = this.add
        .text(0, -8, "!", {
          fontFamily: "PixelFont, monospace",
          fontSize: "8px",
          color: "#ffdd6b",
          stroke: "#36120c",
          strokeThickness: 2,
        })
        .setOrigin(0.5)
        .setResolution(2);
      const alertGroup = this.add
        .container(crow.x, crow.y - 16, [barBg, alertFill, bangTxt])
        .setDepth(16200)
        .setVisible(false);

      v = {
        sprite,
        shadow,
        alertGroup,
        alertFill,
        x: crow.x,
        y: crow.y,
        targetX: crow.x,
        targetY: crow.y,
        altitude: startAlt,
        phase: crow.phase || "swoop",
        facing: crow.facing || "left",
        eatProgress: crow.eatProgress || 0,
        nibbleAccumMs: 0,
      };
      this.crows.set(id, v);
    } else {
      const prevPhase = v.phase;
      v.targetX = crow.x;
      v.targetY = crow.y;
      v.phase = crow.phase || "swoop";
      v.facing = crow.facing || "left";
      v.eatProgress = crow.eatProgress || 0;
      if (v.phase !== prevPhase) {
        if (v.phase === "pecking") v.sprite.play("crow_peck", true);
        else v.sprite.play("crow_flap", true);
      }
    }
  }

  private updateCrows(dt: number, deltaMs: number): void {
    const smooth = 1 - Math.exp(-7.5 * dt);
    this.crows.forEach((c) => {
      c.x += (c.targetX - c.x) * smooth;
      c.y += (c.targetY - c.y) * smooth;
      c.sprite.setFlipX(c.facing === "right");

      if (c.phase === "swoop") {
        c.altitude = Math.max(0, c.altitude - 52 * dt);
      } else if (c.phase === "pecking") {
        c.altitude = Math.max(0, c.altitude - 90 * dt);
      } else {
        // scared / flee -> launch rapidly into the sky!
        c.altitude = Math.min(180, c.altitude + 72 * dt);
      }

      const shadowScale = Math.max(0.24, 1 - c.altitude / 150);
      c.shadow.setPosition(c.x, c.y + 3).setScale(shadowScale).setAlpha(0.32 * shadowScale).setDepth(c.y - 1);
      c.sprite.setPosition(c.x, c.y - c.altitude).setDepth(c.altitude > 5 ? 15800 : c.y + 1);

      // Show crisp red-gold nibble progress gauge while crow is actively eating an unprotected seed/plant!
      const showGauge = c.phase === "pecking" && c.eatProgress > 0.02;
      c.alertGroup.setVisible(showGauge);
      if (showGauge) {
        c.alertGroup.setPosition(c.x, c.y - 16);
        c.alertFill.width = Math.max(1, Math.round(16 * Math.min(1, c.eatProgress)));
        c.nibbleAccumMs += deltaMs;
        if (c.nibbleAccumMs >= 650) {
          c.nibbleAccumMs = 0;
          this.juice.spawnBurst(c.x, c.y - 1, 0x8f5d38, 3, 14);
        }
      }
    });
  }

  private updateLocalMovement(dt: number, deltaMs: number): void {
    const localVis = this.players.get(this.net.sessionId);
    const lp = this.net.localPlayer;
    if (!localVis || !lp) return;

    let vx = 0;
    let vy = 0;
    if (!this.isWarping && !this.isModalOpen && !this.isInputFocused() && this.fishing.phase === "idle") {
      if (this.keys.a.isDown || this.keys.left.isDown) vx -= 1;
      if (this.keys.d.isDown || this.keys.right.isDown) vx += 1;
      if (this.keys.w.isDown || this.keys.up.isDown) vy -= 1;
      if (this.keys.s.isDown || this.keys.down.isDown) vy += 1;
    }

    const moving = vx !== 0 || vy !== 0;
    if (moving) {
      const len = Math.hypot(vx, vy);
      const speed = this.keys.shift.isDown ? PLAYER_SPRINT_SPEED : PLAYER_SPEED;
      const dx = (vx / len) * speed * dt;
      const dy = (vy / len) * speed * dt;

      if (Math.abs(vx) >= Math.abs(vy)) {
        this.localFacing = vx > 0 ? "right" : "left";
      } else {
        this.localFacing = vy > 0 ? "down" : "up";
      }

      const nx = this.localX + dx;
      if (!this.collidesAt(nx, this.localY)) this.localX = nx;
      const ny = this.localY + dy;
      const blockedY = this.collidesAt(this.localX, ny);
      if (!blockedY) {
        this.localY = ny;
        this.doorPushAccum = 0;
      } else if (vy < 0 && !this.isWarping && performance.now() > this.warpCooldownUntil) {
        // Classic Stardew feel: intentionally pushing up against a closed exterior door swings it open!
        const checkTx = Math.floor(this.localX / TILE_SIZE);
        const checkTy = Math.floor((ny - 4) / TILE_SIZE);
        const pushedDoor =
          findWarpAt(this.currentZone, checkTx, checkTy) ||
          findDoorWarpNear(this.currentZone, checkTx, checkTy, 1.15);
        if (pushedDoor?.isDoor && !MAPS[this.currentZone]?.isIndoor) {
          this.doorPushAccum += deltaMs;
          if (this.doorPushAccum >= 110) {
            this.triggerDoorWarp(pushedDoor);
          }
        } else {
          this.doorPushAccum = 0;
        }
      } else {
        this.doorPushAccum = 0;
      }

      localVis.setPosition(this.localX, this.localY);

      // Subtle Stardew grass & wildflower rustle when walking through flower patches!
      const curTileKey = `${Math.floor(this.localX / TILE_SIZE)},${Math.floor(this.localY / TILE_SIZE)}`;
      if (
        this.mapRenderer.meadowFlowerCoords.has(curTileKey) &&
        performance.now() > this.rustleCooldownUntil
      ) {
        this.rustleCooldownUntil = performance.now() + 360;
        this.juice.spawnGrassRustle(this.localX, this.localY);
      }

      // Surface-aware footsteps!
      this.footstepAccum += deltaMs * (this.keys.shift.isDown ? 1.35 : 1);
      if (this.footstepAccum >= 310) {
        this.footstepAccum = 0;
        const surf = getSurfaceAt(
          this.currentZone,
          Math.floor(this.localX / TILE_SIZE),
          Math.floor(this.localY / TILE_SIZE)
        );
        const sfx =
          surf === "stone"
            ? "step_stone"
            : surf === "wood"
            ? "step_wood"
            : surf === "water"
            ? "step_water"
            : "step_grass";
        audioManager.playSfx(sfx, 0.28, 0.1);
      }

      // Warp check (road borders & stepping south onto an indoor exit mat!)
      if (!this.isWarping && performance.now() > this.warpCooldownUntil) {
        const tx = Math.floor(this.localX / TILE_SIZE);
        const ty = Math.floor(this.localY / TILE_SIZE);
        const warp = findWarpAt(this.currentZone, tx, ty);
        if (warp) {
          if (warp.isDoor) {
            if (MAPS[this.currentZone]?.isIndoor && vy > 0) {
              this.triggerDoorWarp(warp);
            }
          } else {
            this.isWarping = true;
            this.warpCooldownUntil = performance.now() + 900;
            audioManager.playSfx("step_grass", 0.5);
            this.juice.playDoorFade(() => {
              this.net.sendWarp(warp.id);
            });
            this.time.delayedCall(1200, () => {
              this.isWarping = false;
            });
          }
        }
      }
    } else {
      this.doorPushAccum = 0;
    }

    localVis.setMotion(this.localFacing, moving, !!lp.inBed && !moving, lp.toolTier || 0);

    // Send movement updates at ~20Hz (never send stale coordinates during a warp!)
    if (!this.isWarping) {
      this.moveSendAccum += deltaMs;
      if (this.moveSendAccum >= 50) {
        this.moveSendAccum = 0;
        this.net.sendMove(
          this.currentZone,
          Math.round(this.localX * 10) / 10,
          Math.round(this.localY * 10) / 10,
          this.localFacing,
          moving
        );
      }
    }
  }

  private boxOverlapsTile(px: number, py: number, tx: number, ty: number, r = 4.5): boolean {
    const minX = tx * TILE_SIZE;
    const maxX = (tx + 1) * TILE_SIZE;
    const minY = ty * TILE_SIZE;
    const maxY = (ty + 1) * TILE_SIZE;
    return px + r > minX && px - r < maxX && py + 4 > minY && py - 2 < maxY;
  }

  private isTileOccupiedByAnyPlayer(tx: number, ty: number): boolean {
    if (this.boxOverlapsTile(this.localX, this.localY, tx, ty, 5)) return true;
    let occupied = false;
    this.net.state?.players?.forEach((p: any, sid: string) => {
      if (sid === this.net.sessionId || p.zone !== this.currentZone) return;
      if (this.boxOverlapsTile(p.x, p.y, tx, ty, 5)) occupied = true;
    });
    return occupied;
  }

  private collidesAt(px: number, py: number): boolean {
    const r = 4.5;
    if (thinWallBlocksBox(this.currentZone, px - r, px + r, py - 2, py + 4)) return true;
    const pts = [
      [px - r, py - 2],
      [px + r, py - 2],
      [px - r, py + 4],
      [px + r, py + 4],
    ];
    for (const [cx, cy] of pts) {
      const tx = Math.floor(cx / TILE_SIZE);
      const ty = Math.floor(cy / TILE_SIZE);
      if (isStaticSolidTile(this.currentZone, tx, ty)) return true;

      // Check solid dynamic objects — unstuck safety: if player ALREADY overlaps a dynamic object's tile,
      // allow walking OUT of it so a placed fence/scarecrow/chest can NEVER trap a player in place!
      let blocked = false;
      this.worldObjs.forEach((o) => {
        if (
          o.tx === tx &&
          o.ty === ty &&
          o.kind !== "forage" &&
          o.kind !== "weed" &&
          o.kind !== "stone_path" &&
          !this.boxOverlapsTile(this.localX, this.localY, tx, ty, r)
        ) {
          blocked = true;
        }
      });
      if (blocked) return true;
    }
    return false;
  }

  private emitContextPrompt(prompt: { key: string; label: string } | null): void {
    const k = prompt ? `${prompt.key}:${prompt.label}` : "";
    if (k === this.lastPromptKey) return;
    this.lastPromptKey = k;
    this.onContextPrompt?.(prompt);
  }

  private updateCursorAndPrompts(): void {
    this.cursorGraphics.clear();
    if (this.isModalOpen || this.fishing.phase !== "idle" || this.net.localPlayer?.inBed) {
      this.emitContextPrompt(null);
      if (this.game.canvas) this.game.canvas.style.cursor = "default";
      return;
    }

    const pointer = this.input.activePointer;
    const wp = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    const tx = Math.floor(wp.x / TILE_SIZE);
    const ty = Math.floor(wp.y / TILE_SIZE);
    const ptx = Math.floor(this.localX / TILE_SIZE);
    const pty = Math.floor(this.localY / TILE_SIZE);
    const inRange = Math.hypot(tx - ptx, ty - pty) <= 2.6;
    const map = MAPS[this.currentZone];

    // Show subtle pointer cursor & warm golden hover frame when hovering a nearby villager, door, or interactive fixture!
    const hoveredNpc = map.npcs.find(
      (n) => Math.hypot(n.tx - tx, n.ty - ty) <= 1.65 && Math.hypot(n.tx - ptx, n.ty - pty) <= 3.2
    );
    const hoveredDoor = this.findClickedDoor(tx, ty);
    const hoveredSpot = map.interactSpots.find(
      (s) =>
        s.kind !== "npc" &&
        Math.hypot(s.tx - tx, s.ty - ty) <= 1.4 &&
        Math.hypot(s.tx - ptx, s.ty - pty) <= s.radiusTiles + 0.3
    );
    const hoveringNpc = !!hoveredNpc;
    const hoveringDoor = !!hoveredDoor;
    const hoveringSpot = !!hoveredSpot;
    if (this.game.canvas) {
      this.game.canvas.style.cursor = hoveringNpc || hoveringDoor || hoveringSpot ? "pointer" : "default";
    }

    // Subtle crisp golden hover indicator on hovered interactive doors & indoor props!
    if (hoveredDoor) {
      this.cursorGraphics.lineStyle(1, 0xffe484, 0.9);
      this.cursorGraphics.fillStyle(0xffe484, 0.14);
      this.cursorGraphics.fillRect(
        hoveredDoor.rect.x * TILE_SIZE,
        hoveredDoor.rect.y * TILE_SIZE,
        hoveredDoor.rect.w * TILE_SIZE,
        hoveredDoor.rect.h * TILE_SIZE
      );
      this.cursorGraphics.strokeRect(
        hoveredDoor.rect.x * TILE_SIZE + 0.5,
        hoveredDoor.rect.y * TILE_SIZE + 0.5,
        hoveredDoor.rect.w * TILE_SIZE - 1,
        hoveredDoor.rect.h * TILE_SIZE - 1
      );
    } else if (hoveredSpot) {
      this.cursorGraphics.lineStyle(1, 0xffe484, 0.85);
      this.cursorGraphics.fillStyle(0xffe484, 0.12);
      this.cursorGraphics.fillRect(hoveredSpot.tx * TILE_SIZE, hoveredSpot.ty * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      this.cursorGraphics.strokeRect(hoveredSpot.tx * TILE_SIZE + 0.5, hoveredSpot.ty * TILE_SIZE + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
    }

    if (inRange && !hoveringNpc && !hoveringDoor && !hoveringSpot) {
      const lp = this.net.localPlayer;
      const slot = lp?.inventory?.[lp.selectedSlot];
      const def = slot?.itemId ? getItemDef(slot.itemId) : undefined;
      const showBox =
        !!def &&
        (def.category === "tool" || def.category === "seed" || def.category === "placeable");

      if (showBox && def) {
        const isAreaTool = def.toolKind === "hoe" || def.toolKind === "watering_can";
        const tier = isAreaTool ? lp?.toolTier || 0 : 0;

        const tiles: Array<[number, number]> = [[tx, ty]];
        if (tier === 1 || tier === 2) {
          const dx = this.localFacing === "right" ? 1 : this.localFacing === "left" ? -1 : 0;
          const dy = this.localFacing === "down" ? 1 : this.localFacing === "up" ? -1 : 0;
          tiles.push([tx + dx, ty + dy]);
          if (tier === 2) tiles.push([tx + dx * 2, ty + dy * 2]);
        } else if (tier >= 3) {
          tiles.length = 0;
          for (let oy = -1; oy <= 1; oy++) {
            for (let ox = -1; ox <= 1; ox++) tiles.push([tx + ox, ty + oy]);
          }
        }

        // Smart Stardew-style cursor color feedback (emerald = valid, warm gold = target object, soft red = invalid)
        const tilled = this.net.state?.tilledTiles?.get(tileKey(tx, ty));
        let objAt: WorldObjVisual | undefined;
        this.worldObjs.forEach((o) => {
          if (o.tx === tx && o.ty === ty) objAt = o;
        });

        let strokeCol = 0xfff3a8;
        let fillCol = 0xfff3a8;
        if (def.toolKind === "hoe") {
          const ok = (isFarmableTile(this.currentZone, tx, ty) && !tilled && !objAt) || objAt?.kind === "weed";
          strokeCol = ok ? 0x82f07a : 0xff9285;
          fillCol = strokeCol;
        } else if (def.toolKind === "watering_can") {
          const ok = (!!tilled && !tilled.watered) || isWaterTile(this.currentZone, tx, ty);
          strokeCol = ok ? 0x73d2ff : 0xfff3a8;
          fillCol = strokeCol;
        } else if (def.category === "seed") {
          const ok = this.currentZone === "farm" && !!tilled && !tilled.cropId;
          strokeCol = ok ? 0x82f07a : 0xff9285;
          fillCol = strokeCol;
        } else if (def.category === "placeable") {
          const overlapsPlayer =
            def.placeableKind !== "stone_path" && this.isTileOccupiedByAnyPlayer(tx, ty);
          const ok = !isStaticSolidTile(this.currentZone, tx, ty) && !objAt && !overlapsPlayer;
          strokeCol = ok ? 0x82f07a : 0xff9285;
          fillCol = strokeCol;
        } else if (def.toolKind === "fishing_rod") {
          const ok = isWaterTile(this.currentZone, tx, ty);
          strokeCol = ok ? 0x73d2ff : 0xff9285;
          fillCol = strokeCol;
        } else if (def.toolKind === "axe" || def.toolKind === "pickaxe") {
          const hasTarget = !!objAt && objAt.kind !== "forage";
          strokeCol = hasTarget ? 0xffe478 : 0xfff3a8;
          fillCol = strokeCol;
        }

        // Stardew-style 8-tile circular coverage preview ring when holding a Scarecrow on the Farm!
        if (def.placeableKind === "scarecrow" && this.currentZone === "farm") {
          const cx = tx * TILE_SIZE + 8;
          const cy = ty * TILE_SIZE + 8;
          const rad = SCARECROW_RADIUS_TILES * TILE_SIZE;
          this.cursorGraphics.fillStyle(0xffe478, 0.07);
          this.cursorGraphics.fillCircle(cx, cy, rad);
          this.cursorGraphics.lineStyle(1.2, 0xffe478, 0.6);
          this.cursorGraphics.strokeCircle(cx, cy, rad);
        }

        // Stardew-style morning watering-range preview when holding a Sprinkler on the Farm!
        if (
          (def.placeableKind === "basic_sprinkler" || def.placeableKind === "quality_sprinkler") &&
          this.currentZone === "farm"
        ) {
          const offsets: Array<[number, number]> =
            def.placeableKind === "basic_sprinkler"
              ? [
                  [0, -1],
                  [0, 1],
                  [-1, 0],
                  [1, 0],
                ]
              : [
                  [-1, -1],
                  [0, -1],
                  [1, -1],
                  [-1, 0],
                  [1, 0],
                  [-1, 1],
                  [0, 1],
                  [1, 1],
                ];
          this.cursorGraphics.fillStyle(0x69ceff, 0.24);
          this.cursorGraphics.lineStyle(1, 0x8be2ff, 0.8);
          for (const [ox, oy] of offsets) {
            const wx = (tx + ox) * TILE_SIZE;
            const wy = (ty + oy) * TILE_SIZE;
            this.cursorGraphics.fillRect(wx + 1, wy + 1, TILE_SIZE - 2, TILE_SIZE - 2);
            this.cursorGraphics.strokeRect(wx + 1.5, wy + 1.5, TILE_SIZE - 3, TILE_SIZE - 3);
          }
        }

        this.cursorGraphics.lineStyle(1, strokeCol, 0.85);
        this.cursorGraphics.fillStyle(fillCol, 0.14);
        for (const [hx, hy] of tiles) {
          this.cursorGraphics.fillRect(hx * TILE_SIZE, hy * TILE_SIZE, TILE_SIZE, TILE_SIZE);
          this.cursorGraphics.strokeRect(hx * TILE_SIZE + 0.5, hy * TILE_SIZE + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
        }
      }
    }

    // Clean HUD context prompt (anchored neatly above the hotbar — zero overlap with player/NPC nameplates!)
    let nearestLabel = "";
    let bestD = 999;

    for (const w of map.warps) {
      if (!w.isDoor || !w.doorLabel) continue;
      const dcx = w.rect.x + (w.rect.w - 1) * 0.5;
      const dcy = w.rect.y + (w.rect.h - 1) * 0.5;
      const d = Math.hypot(ptx - dcx, pty - dcy);
      const maxPromptDist = map.isIndoor ? 1.55 : 1.95;
      if (d <= maxPromptDist && d < bestD) {
        bestD = d;
        nearestLabel = w.doorLabel;
      }
    }

    for (const spot of map.interactSpots) {
      const d = Math.hypot(ptx - spot.tx, pty - spot.ty);
      if (d <= spot.radiusTiles && d < bestD) {
        bestD = d;
        nearestLabel = spot.label;
      }
    }

    // Readable wooden direction & shop signs
    for (const p of map.props) {
      if (p.kind === "sign" && p.label) {
        const d = Math.hypot(ptx - p.tx, pty - p.ty);
        if (d <= 2.1 && d < bestD) {
          bestD = d;
          nearestLabel = "Read Sign";
        }
      }
    }

    // Nearby placed chest, Scarecrow (with live 8-tile radius ring!), or harvestable wild weeds
    let nearScarecrowObj: WorldObjVisual | undefined;
    let nearWeedDist = 999;
    this.worldObjs.forEach((o) => {
      const d = Math.hypot(ptx - o.tx, pty - o.ty);
      if (o.kind === "chest" && d <= 2.2 && d < bestD) {
        bestD = d;
        nearestLabel = "Open Chest";
      } else if (o.kind === "scarecrow" && d <= 2.1 && d < bestD) {
        bestD = d;
        nearestLabel = "Check Scarecrow";
        nearScarecrowObj = o;
      } else if (o.kind === "weed" && d <= 1.7 && d < nearWeedDist) {
        nearWeedDist = d;
      }
    });

    if (nearScarecrowObj && this.currentZone === "farm") {
      const cx = nearScarecrowObj.tx * TILE_SIZE + 8;
      const cy = nearScarecrowObj.ty * TILE_SIZE + 8;
      const rad = SCARECROW_RADIUS_TILES * TILE_SIZE;
      this.cursorGraphics.fillStyle(0xffe478, 0.06);
      this.cursorGraphics.fillCircle(cx, cy, rad);
      this.cursorGraphics.lineStyle(1, 0xffe478, 0.45);
      this.cursorGraphics.strokeCircle(cx, cy, rad);
    }

    if (!nearestLabel && nearWeedDist <= 1.7) {
      nearestLabel = "Cut Weeds (Fiber)";
    }

    this.emitContextPrompt(nearestLabel ? { key: "F", label: nearestLabel } : null);
  }
}
