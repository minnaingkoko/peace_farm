import { Room, ServerError, type Client } from "colyseus";
import {
  ANIMALS_CATALOG,
  CHEST_SIZE,
  CRAFTING_RECIPES,
  CROPS_BY_ID,
  CROW_MIN_CROPS,
  DAY_END_MIN,
  DAY_START_MIN,
  DAYS_PER_SEASON,
  DEFAULT_APPEARANCE,
  ENERGY_COSTS,
  FISH_BY_ID,
  formatTime,
  getBakeryStock,
  getGeneralStoreStock,
  getItemDef,
  hasAdjacentWater,
  isFarmableTile,
  isInBounds,
  isStaticSolidTile,
  isWaterTile,
  MAPS,
  MAX_ENERGY,
  MAX_WATER_CAN,
  MS_PER_TEN_MINUTES,
  rollFishForLocation,
  SCARECROW_RADIUS_TILES,
  SEASONS,
  TILE_SIZE,
  tileKey,
  TOOL_UPGRADES,
  type Appearance,
  type ChatBroadcast,
  type DaySummaryLine,
  type DaySummaryPayload,
  type EffectBroadcast,
  type Facing,
  type FishingBiteOffer,
  type Season,
  type ShippingBinPayload,
  type Weather,
  type ZoneId,
} from "@farm/shared";
import {
  AnimalState,
  ChestState,
  CrowState,
  DroppedItemState,
  FarmRoomState,
  InventorySlot,
  PlayerState,
  TileFarmState,
  WorldObjectState,
} from "../schema/FarmRoomState.ts";
import {
  extractPlayerProfile,
  hydrateFarmState,
  loadFarmFromDisk,
  sanitizeRoomCode,
  saveFarmToDisk,
  serializeFarm,
  summarizeProfile,
  type FarmFarmerSummary,
  type FarmSaveData,
  type SavedPlayerProfile,
} from "../persistence/SaveManager.ts";
import {
  addItem,
  consumeFromSlot,
  countItem,
  createEmptySlots,
  createStarterInventory,
  removeItem,
  splitSlot,
  swapOrMergeSlots,
} from "../systems/InventorySystem.ts";
import {
  nextObjId,
  populateNewFarmWorld,
  spawnDailyForageables,
  spawnWildWeeds,
} from "../systems/WorldGenerator.ts";

interface JoinOptions {
  roomCode?: string;
  farmName?: string;
  playerId?: string;
  name?: string;
  appearance?: Partial<Appearance>;
  useSavedProfile?: boolean;
  takeOver?: boolean;
}

const CLOSE_SESSION_REPLACED = 4010;

const ANIMAL_NAMES: Record<"chicken" | "cow" | "sheep", string[]> = {
  chicken: ["Clucky", "Sunny", "Pip", "Nugget", "Feather", "Daisy", "Biscuit", "Mochi"],
  cow: ["Bella", "Clover", "Moochi", "Buttercup", "Rosie", "Maple", "Milky"],
  sheep: ["Woolly", "Cloud", "Cotton", "Fluffy", "Marshmallow", "Puff"],
};

export class FarmRoom extends Room {
  state = new FarmRoomState();
  maxClients = 8;

  private shippingBin = new Map<string, number>();
  private playerProfiles = new Map<string, SavedPlayerProfile>();
  private droppedSessionIds = new Set<string>();
  private activeFishingOffers = new Map<string, FishingBiteOffer>();
  private summaryPaused = false;
  private summaryReadyClients = new Set<string>();
  private summaryTimeout: ReturnType<typeof setTimeout> | null = null;
  private sleepDelayTimeout: ReturnType<typeof setTimeout> | null = null;
  private timeAccumMs = 0;
  private animalTickAccumMs = 0;
  private crowSpawnAccumMs = 9_000;
  private daytimeCrowsEatenToday = 0;
  private crowMeta = new Map<
    string,
    {
      startX: number;
      startY: number;
      elapsedMs: number;
      flightMs: number;
      isRaid: boolean;
      guardianId?: string;
    }
  >();
  private autoSaveAccumMs = 0;

  onCreate(options: JoinOptions): void {
    // Generous 20s seat reservation window prevents local browser tab/handshake timeouts (ServerError 524)
    this.seatReservationTimeout = 20;

    const code = sanitizeRoomCode(options.roomCode || this.generateCode());
    this.state.roomCode = code;
    this.state.farmName = (options.farmName || "Meadowbrook Farm").slice(0, 28);

    // Load saved farm from disk if it exists, else generate fresh starter world!
    const saved = loadFarmFromDisk(code);
    if (saved) {
      hydrateFarmState(this.state, saved, this.shippingBin, this.playerProfiles);
      this.state.roomCode = code;
      // Backfill wild weeds on older saved farms so players can immediately gather Plant Fiber!
      let hasWeeds = false;
      this.state.worldObjects.forEach((o) => {
        if (o.kind === "weed") hasWeeds = true;
      });
      if (!hasWeeds) {
        spawnWildWeeds(this.state, true);
      }
      console.log(`[FarmRoom] Loaded saved farm ${code} (Y${this.state.year} ${this.state.season} D${this.state.day})`);
    } else {
      populateNewFarmWorld(this.state);
      saveFarmToDisk(this.state, this.shippingBin, this.playerProfiles);
      console.log(`[FarmRoom] Created new farm ${code}`);
    }

    this.syncRoomMetadata();

    this.registerMessageHandlers();

    // 250ms simulation tick for clock, animal wander AI, and auto-save
    this.setSimulationInterval((dt) => this.onTick(dt), 250);
  }

  onJoin(client: Client, options: JoinOptions = {}): void {
    const playerId = (options.playerId || client.sessionId).slice(0, 48);

    // If a stale/dropped session (or your own browser taking over from another tab) holds this playerId,
    // cleanly save its latest inventory, disconnect the old socket with code 4010, and hand control to the new client!
    let existingSid: string | null = null;
    this.state.players.forEach((p, sid) => {
      if (p.playerId === playerId && sid !== client.sessionId) {
        existingSid = sid;
      }
    });
    if (existingSid) {
      if (this.droppedSessionIds.has(existingSid) || options.takeOver) {
        const oldClient = this.clients.find((c) => c.sessionId === existingSid);
        this.droppedSessionIds.delete(existingSid);
        this.cleanupPlayer(existingSid, true);
        if (oldClient) {
          try {
            oldClient.leave(CLOSE_SESSION_REPLACED, "Resumed in another tab");
          } catch {
            // ignore if already closing
          }
        }
      } else {
        throw new ServerError(
          409,
          "That farmer is already online on this farm! Pick another saved farmer or join as a New Farmer."
        );
      }
    }

    const savedProf = this.playerProfiles.get(playerId);

    const player = new PlayerState();
    player.sessionId = client.sessionId;
    player.playerId = playerId;

    const preferSaved = !!options.useSavedProfile && !!savedProf;
    const rawName = preferSaved
      ? savedProf.name || options.name || "Farmer"
      : options.name || savedProf?.name || "Farmer";
    const cleanName = rawName.trim().slice(0, 18) || "Farmer";
    player.name = cleanName;

    // Spawn at farm front yard
    const spawn = MAPS.farm.defaultSpawn;
    const offset = (this.state.players.size % 4) - 1;
    player.zone = "farm";
    player.x = (spawn.tx + offset) * TILE_SIZE + 8;
    player.y = spawn.ty * TILE_SIZE + 8;
    player.facing = "down";
    player.anim = "idle";
    player.inBed = false;

    const app = preferSaved
      ? { ...DEFAULT_APPEARANCE, ...(savedProf?.appearance || {}) }
      : { ...DEFAULT_APPEARANCE, ...(savedProf?.appearance || {}), ...(options.appearance || {}) };
    player.appearance.hairStyle = Math.max(1, Math.min(6, Number(app.hairStyle) || 1));
    player.appearance.hairColor = app.hairColor || "Brown";
    player.appearance.shirtStyle = app.shirtStyle || "farmer";
    player.appearance.shirtColor = app.shirtColor || "Blue";
    player.appearance.pantsColor = app.pantsColor || "Blue";
    player.appearance.shoeColor = app.shoeColor || "Brown";
    player.appearance.hasHat = !!app.hasHat;

    if (savedProf) {
      player.toolTier = savedProf.toolTier ?? 0;
      player.waterCharges = savedProf.waterCharges ?? MAX_WATER_CAN;
      player.energy = savedProf.energy ?? MAX_ENERGY;
      player.selectedSlot = savedProf.selectedSlot ?? 0;
      player.inventory = createEmptySlots(36);
      for (let i = 0; i < 36; i++) {
        const s = savedProf.inventory[i];
        if (s && s.itemId && s.qty > 0) {
          player.inventory[i].itemId = s.itemId;
          player.inventory[i].qty = s.qty;
        }
      }
    } else {
      player.inventory = createStarterInventory();
      player.waterCharges = MAX_WATER_CAN;
      player.energy = MAX_ENERGY;
      player.toolTier = 0;
    }

    this.state.players.set(client.sessionId, player);
    this.playerProfiles.set(player.playerId, extractPlayerProfile(player));
    this.updatePlayerCounts();
    this.syncRoomMetadata();
    saveFarmToDisk(this.state, this.shippingBin, this.playerProfiles);
    this.broadcastChat({
      id: nextObjId("sys"),
      sender: "System",
      text: savedProf
        ? `${player.name} returned to ${this.state.farmName}!`
        : `${player.name} joined ${this.state.farmName}!`,
      system: true,
      ts: Date.now(),
    });
  }

  async onDrop(client: Client): Promise<void> {
    const p = this.state.players.get(client.sessionId);
    if (p) {
      this.playerProfiles.set(p.playerId, extractPlayerProfile(p));
    }
    this.droppedSessionIds.add(client.sessionId);
    this.syncRoomMetadata();
    try {
      await this.allowReconnection(client, 20);
      this.droppedSessionIds.delete(client.sessionId);
      this.syncRoomMetadata();
    } catch {
      this.droppedSessionIds.delete(client.sessionId);
      this.cleanupPlayer(client.sessionId);
    }
  }

  onLeave(client: Client): void {
    this.droppedSessionIds.delete(client.sessionId);
    this.cleanupPlayer(client.sessionId);
  }

  onDispose(): void {
    if (this.summaryTimeout) clearTimeout(this.summaryTimeout);
    if (this.sleepDelayTimeout) clearTimeout(this.sleepDelayTimeout);
    saveFarmToDisk(this.state, this.shippingBin, this.playerProfiles);
    console.log(`[FarmRoom] Disposed & saved farm ${this.state.roomCode}`);
  }

  private cleanupPlayer(sessionId: string, silent = false): void {
    const player = this.state.players.get(sessionId);
    if (!player) return;
    this.droppedSessionIds.delete(sessionId);
    this.playerProfiles.set(player.playerId, extractPlayerProfile(player));
    const name = player.name;
    this.state.players.delete(sessionId);
    this.activeFishingOffers.delete(sessionId);
    this.summaryReadyClients.delete(sessionId);
    this.updatePlayerCounts();
    this.syncRoomMetadata();
    if (!silent) {
      this.broadcastChat({
        id: nextObjId("sys"),
        sender: "System",
        text: `${name} left the farm.`,
        system: true,
        ts: Date.now(),
      });
    }
    saveFarmToDisk(this.state, this.shippingBin, this.playerProfiles);
    this.checkAllSleeping();
  }

  private generateCode(): string {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let out = "";
    for (let i = 0; i < 6; i++) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    return out;
  }

  private syncRoomMetadata(): void {
    const merged = new Map<string, FarmFarmerSummary>();
    this.playerProfiles.forEach((prof, pid) => {
      merged.set(pid, summarizeProfile(prof, false));
    });
    this.state.players.forEach((p, sid) => {
      const isOnline = !this.droppedSessionIds.has(sid);
      merged.set(p.playerId, summarizeProfile(extractPlayerProfile(p), isOnline));
    });
    const farmers = Array.from(merged.values());
    const playerNames = farmers.map((f) => f.name);
    this.setMetadata({
      roomCode: this.state.roomCode,
      farmName: this.state.farmName,
      day: this.state.day,
      season: this.state.season,
      year: this.state.year,
      gold: this.state.gold,
      playerNames,
      farmers,
    });
  }

  private updatePlayerCounts(): void {
    let total = 0;
    let sleeping = 0;
    this.state.players.forEach((p) => {
      total++;
      if (p.inBed) sleeping++;
    });
    this.state.totalPlayers = total;
    this.state.sleepingCount = sleeping;
  }

  private broadcastEffect(fx: EffectBroadcast): void {
    this.broadcast("effect", fx);
  }

  private broadcastChat(msg: ChatBroadcast): void {
    this.broadcast("chat", msg);
  }

  private sendToast(client: Client, text: string, kind: "info" | "error" | "good" = "info"): void {
    client.send("toast", { text, kind });
  }

  // ==================== SIMULATION TICK ====================

  private onTick(dt: number): void {
    if (this.state.players.size === 0) return;

    // 1. Advance game clock (paused only during Day Summary screen)
    if (!this.summaryPaused) {
      this.timeAccumMs += dt;
      if (this.timeAccumMs >= MS_PER_TEN_MINUTES) {
        this.timeAccumMs -= MS_PER_TEN_MINUTES;
        this.state.minutesOfDay += 10;
        if (this.state.minutesOfDay >= DAY_END_MIN) {
          this.advanceToNextDay(true);
        }
      }
    }

    // 2. Animal wandering AI (~1.5s intervals)
    this.animalTickAccumMs += dt;
    if (this.animalTickAccumMs >= 1500) {
      this.animalTickAccumMs = 0;
      this.tickAnimals();
    }

    // 2b. Live Farm Crow raids (eats unprotected seeds/plants unless shooed away or guarded by a Scarecrow!)
    if (!this.summaryPaused) {
      this.tickCrows(dt);
    }

    // 3. Auto-save every 60s
    this.autoSaveAccumMs += dt;
    if (this.autoSaveAccumMs >= 60_000) {
      this.autoSaveAccumMs = 0;
      saveFarmToDisk(this.state, this.shippingBin, this.playerProfiles);
    }
  }

  private tickAnimals(): void {
    const isNight = this.state.minutesOfDay >= 20 * 60;
    const minX = 26 * TILE_SIZE + 8;
    const maxX = 35 * TILE_SIZE + 8;
    const minY = 16 * TILE_SIZE + 6;
    const maxY = 18 * TILE_SIZE + 6;

    this.state.animals.forEach((ani) => {
      if (isNight) {
        ani.anim = "sleep";
        return;
      }
      const roll = Math.random();
      if (roll < 0.38) {
        ani.anim = "idle";
      } else if (roll < 0.58) {
        ani.anim = "eat";
      } else {
        const dx = (Math.random() - 0.5) * 32;
        const dy = (Math.random() - 0.5) * 20;
        const nx = Math.max(minX, Math.min(maxX, ani.x + dx));
        const ny = Math.max(minY, Math.min(maxY, ani.y + dy));
        if (Math.abs(nx - ani.x) > 1) {
          ani.facing = nx > ani.x ? "right" : "left";
        }
        ani.x = Math.round(nx);
        ani.y = Math.round(ny);
        ani.anim = "walk";
      }
    });
  }

  private tickCrows(dt: number): void {
    const mins = this.state.minutesOfDay;
    const isDayClear =
      mins >= 360 && mins < 1140 && this.state.weather !== "rain" && this.state.weather !== "snow";

    // Gather Scarecrows on the farm
    const scarecrows: WorldObjectState[] = [];
    this.state.worldObjects.forEach((o) => {
      if (o.zone === "farm" && o.kind === "scarecrow") scarecrows.push(o);
    });

    // Spawn a live crow if at least one player is on the farm (or unprotected crops exist!)
    let playerOnFarm = false;
    this.state.players.forEach((p) => {
      if (p.zone === "farm") playerOnFarm = true;
    });

    if (isDayClear && playerOnFarm && this.state.crows.size < 1) {
      this.crowSpawnAccumMs += dt;
      const unprotected: TileFarmState[] = [];
      const protectedTiles: Array<{ tile: TileFarmState; guardian: WorldObjectState }> = [];
      this.state.tilledTiles.forEach((t) => {
        if (!t.cropId) return;
        const g = scarecrows.find((sc) => Math.hypot(t.tx - sc.tx, t.ty - sc.ty) <= SCARECROW_RADIUS_TILES);
        if (g) protectedTiles.push({ tile: t, guardian: g });
        else unprotected.push(t);
      });

      const hasRaidTarget = unprotected.length > 0 && this.daytimeCrowsEatenToday < 2;
      const intervalMs = hasRaidTarget ? 16_000 : 26_000;

      if (this.crowSpawnAccumMs >= intervalMs) {
        this.crowSpawnAccumMs = 0;
        let targetTx = 10 + Math.floor(Math.random() * 10);
        let targetTy = 14 + Math.floor(Math.random() * 8);
        let isRaid = false;
        let guardianId: string | undefined;

        if (hasRaidTarget) {
          const pick = unprotected[Math.floor(Math.random() * unprotected.length)];
          targetTx = pick.tx;
          targetTy = pick.ty;
          isRaid = true;
        } else if (protectedTiles.length > 0) {
          const pick = protectedTiles[Math.floor(Math.random() * protectedTiles.length)];
          targetTx = pick.tile.tx;
          targetTy = pick.tile.ty;
          guardianId = pick.guardian.id;
        }

        const targetX = targetTx * TILE_SIZE + 8;
        const targetY = targetTy * TILE_SIZE + 8;
        const fromLeft = Math.random() < 0.5;
        const startX = Math.max(16, Math.min(MAPS.farm.width * TILE_SIZE - 16, targetX + (fromLeft ? -135 : 135)));
        const startY = Math.max(24, targetY - 84);

        const crow = new CrowState();
        crow.id = nextObjId("crow");
        crow.x = startX;
        crow.y = startY;
        crow.targetTx = targetTx;
        crow.targetTy = targetTy;
        crow.phase = "swoop";
        crow.facing = targetX >= startX ? "right" : "left";
        crow.eatProgress = 0;
        this.state.crows.set(crow.id, crow);
        this.crowMeta.set(crow.id, {
          startX,
          startY,
          elapsedMs: 0,
          flightMs: 1850,
          isRaid,
          guardianId,
        });
      }
    }

    // Advance active crows
    const toRemove: string[] = [];
    this.state.crows.forEach((crow, id) => {
      const meta = this.crowMeta.get(id);
      if (!meta) {
        toRemove.push(id);
        return;
      }
      meta.elapsedMs += dt;

      const targetX = crow.targetTx * TILE_SIZE + 8;
      const targetY = crow.targetTy * TILE_SIZE + 8;

      if (crow.phase === "swoop") {
        const t = Math.min(1, meta.elapsedMs / meta.flightMs);
        crow.x = Math.round(meta.startX + (targetX - meta.startX) * t);
        crow.y = Math.round(meta.startY + (targetY - meta.startY) * t);
        crow.facing = targetX >= meta.startX ? "right" : "left";

        // If crow enters a Scarecrow's 8-tile protection radius, scare it away immediately!
        const guardian = scarecrows.find(
          (sc) => Math.hypot(crow.x - (sc.tx * TILE_SIZE + 8), crow.y - (sc.ty * TILE_SIZE + 8)) <= SCARECROW_RADIUS_TILES * TILE_SIZE
        );
        if (guardian && t >= 0.45) {
          guardian.crowsScared += 1;
          crow.phase = "scared";
          crow.eatProgress = 0;
          meta.elapsedMs = 0;
          this.broadcastEffect({
            zone: "farm",
            kind: "crow_scare",
            tx: Math.floor(crow.x / TILE_SIZE),
            ty: Math.floor(crow.y / TILE_SIZE),
            x: crow.x,
            y: crow.y,
            text: "Scared off!",
          });
          return;
        }

        if (t >= 1) {
          crow.x = targetX;
          crow.y = targetY;
          crow.phase = "pecking";
          meta.elapsedMs = 0;
        }
      } else if (crow.phase === "pecking") {
        // Check if any Scarecrow was just placed nearby!
        const guardian = scarecrows.find(
          (sc) => Math.hypot(crow.targetTx - sc.tx, crow.targetTy - sc.ty) <= SCARECROW_RADIUS_TILES
        );
        if (guardian) {
          guardian.crowsScared += 1;
          crow.phase = "scared";
          crow.eatProgress = 0;
          meta.elapsedMs = 0;
          this.broadcastEffect({
            zone: "farm",
            kind: "crow_scare",
            tx: crow.targetTx,
            ty: crow.targetTy,
            text: "Scared off!",
          });
          return;
        }

        // Check if any player runs close to shoo the crow away!
        let shooedBy: PlayerState | null = null;
        this.state.players.forEach((p) => {
          if (p.zone === "farm" && Math.hypot(p.x - crow.x, p.y - crow.y) <= 58) {
            shooedBy = p;
          }
        });
        if (shooedBy || !isDayClear) {
          crow.phase = "flee";
          crow.eatProgress = 0;
          meta.elapsedMs = 0;
          if (shooedBy) {
            this.broadcastEffect({
              zone: "farm",
              kind: "crow_scare",
              tx: crow.targetTx,
              ty: crow.targetTy,
              text: "Shooed away!",
            });
          }
          return;
        }

        if (meta.isRaid) {
          const tile = this.state.tilledTiles.get(tileKey(crow.targetTx, crow.targetTy));
          if (!tile || !tile.cropId) {
            crow.phase = "flee";
            crow.eatProgress = 0;
            meta.elapsedMs = 0;
            return;
          }
          // Crow nibbles unprotected seed/plant over ~5.0 seconds so attentive players can shoo it away!
          const eatDurationMs = 5000;
          crow.eatProgress = Math.min(1, meta.elapsedMs / eatDurationMs);
          if (meta.elapsedMs >= eatDurationMs) {
            const cropName = CROPS_BY_ID[tile.cropId]?.name || "crop";
            tile.cropId = "";
            tile.stage = 0;
            tile.daysGrown = 0;
            tile.regrowing = false;
            this.daytimeCrowsEatenToday += 1;
            crow.phase = "flee";
            crow.eatProgress = 0;
            meta.elapsedMs = 0;
            this.broadcastEffect({
              zone: "farm",
              kind: "crow_eat",
              tx: crow.targetTx,
              ty: crow.targetTy,
              text: `Crow ate ${cropName}!`,
            });
            this.clients.forEach((cl) => {
              this.sendToast(
                cl,
                `A crow ate your unprotected ${cropName}! Place a Scarecrow to guard an 8-tile radius.`,
                "error"
              );
            });
          }
        } else if (meta.elapsedMs >= 5500) {
          crow.phase = "flee";
          meta.elapsedMs = 0;
        }
      } else {
        // "scared" or "flee": climb away and despawn cleanly after 2.2s
        const dirX = crow.facing === "right" ? 1 : -1;
        crow.x = Math.round(crow.x + dirX * 26);
        crow.y = Math.round(crow.y - 18);
        if (meta.elapsedMs >= 2100) {
          toRemove.push(id);
        }
      }
    });

    for (const id of toRemove) {
      this.state.crows.delete(id);
      this.crowMeta.delete(id);
    }
  }

  // ==================== MESSAGE HANDLERS ====================

  private registerMessageHandlers(): void {
    this.onMessage("move", (client, msg: { zone?: string; x: number; y: number; facing: Facing; moving: boolean }) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || this.summaryPaused) return;
      // Reject stale in-flight move packets from a previous zone after a warp!
      if (msg.zone && msg.zone !== p.zone) return;
      const map = MAPS[p.zone as ZoneId];
      if (!map) return;

      const x = Math.max(8, Math.min(map.width * TILE_SIZE - 8, Number(msg.x) || p.x));
      const y = Math.max(8, Math.min(map.height * TILE_SIZE - 8, Number(msg.y) || p.y));
      // While tucked in bed, ignore stationary move heartbeats; only actual movement gets out of bed!
      if (p.inBed) {
        if (!msg.moving) return;
        p.inBed = false;
        this.updatePlayerCounts();
        this.cancelPendingSleep();
      }
      p.x = x;
      p.y = y;
      if (msg.facing === "down" || msg.facing === "up" || msg.facing === "left" || msg.facing === "right") {
        p.facing = msg.facing;
      }
      if (p.anim === "idle" || p.anim === "walk" || p.anim === "sleep") {
        p.anim = msg.moving ? "walk" : "idle";
      }
    });

    this.onMessage("warp", (client, msg: { warpId: string }) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || this.summaryPaused) return;
      const map = MAPS[p.zone as ZoneId];
      const warp = map?.warps.find((w) => w.id === msg.warpId);
      if (!warp) return;

      p.zone = warp.targetZone;
      p.x = warp.targetTx * TILE_SIZE + 8;
      p.y = warp.targetTy * TILE_SIZE + 8;
      p.facing = warp.targetFacing;
      p.anim = "idle";
      if (p.inBed) {
        p.inBed = false;
        this.updatePlayerCounts();
      }
      this.activeFishingOffers.delete(client.sessionId);
    });

    this.onMessage("select_slot", (client, msg: { slot: number }) => {
      const p = this.state.players.get(client.sessionId);
      if (!p) return;
      const idx = Math.floor(Number(msg.slot));
      if (idx >= 0 && idx < 10) p.selectedSlot = idx;
    });

    this.onMessage("use_item", (client, msg: { tx: number; ty: number; facing?: Facing }) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || this.summaryPaused) return;
      if (msg.facing) p.facing = msg.facing;
      this.handleUseHeldItem(client, p, Math.floor(msg.tx), Math.floor(msg.ty));
    });

    this.onMessage("interact", (client, msg: { tx: number; ty: number }) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || this.summaryPaused) return;
      this.handleInteract(client, p, Math.floor(msg.tx), Math.floor(msg.ty));
    });

    this.onMessage("pickup", (client, msg: { dropId: string }) => {
      const p = this.state.players.get(client.sessionId);
      if (!p) return;
      const drop = this.state.droppedItems.get(msg.dropId);
      if (!drop || drop.zone !== p.zone) return;
      const dist = Math.hypot(drop.x - p.x, drop.y - p.y);
      if (dist > 44) return;

      const leftover = addItem(p.inventory, drop.itemId, drop.qty);
      const picked = drop.qty - leftover;
      if (picked > 0) {
        this.broadcastEffect({
          zone: p.zone as ZoneId,
          kind: "pickup",
          tx: Math.floor(drop.x / TILE_SIZE),
          ty: Math.floor(drop.y / TILE_SIZE),
          x: drop.x,
          y: drop.y,
          itemId: drop.itemId,
          qty: picked,
          playerId: p.sessionId,
        });
      }
      if (leftover <= 0) {
        this.state.droppedItems.delete(msg.dropId);
      } else {
        drop.qty = leftover;
        this.sendToast(client, "Inventory full!", "error");
      }
    });

    this.onMessage("inv_move", (client, msg: { from: number; to: number }) => {
      const p = this.state.players.get(client.sessionId);
      if (!p) return;
      swapOrMergeSlots(p.inventory, msg.from, p.inventory, msg.to);
    });

    this.onMessage("inv_split", (client, msg: { slot: number }) => {
      const p = this.state.players.get(client.sessionId);
      if (!p) return;
      splitSlot(p.inventory, msg.slot);
    });

    this.onMessage("eat_item", (client, msg: { slotIdx: number }) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || this.summaryPaused) return;
      const idx = Math.floor(Number(msg.slotIdx));
      if (idx < 0 || idx >= p.inventory.length) return;
      this.tryConsumeSlot(client, p, idx);
    });

    this.onMessage("ship_item", (client, msg: { slotIdx: number; qty?: number }) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || this.summaryPaused || p.zone !== "farm") return;
      const idx = Math.floor(Number(msg.slotIdx));
      const slot = p.inventory[idx];
      if (!slot || !slot.itemId || slot.qty <= 0) return;
      const def = getItemDef(slot.itemId);
      if (!def || def.sellPrice <= 0 || def.category === "tool") {
        this.sendToast(client, "Can't ship tools or unsellable items.", "error");
        return;
      }
      const qty = Math.max(1, Math.min(slot.qty, Math.floor(Number(msg.qty) || slot.qty)));
      const itemId = slot.itemId;
      consumeFromSlot(p.inventory, idx, qty);
      this.shippingBin.set(itemId, (this.shippingBin.get(itemId) || 0) + qty);
      this.state.shippingCount += qty;
      this.broadcastEffect({
        zone: "farm",
        kind: "ship",
        tx: 15,
        ty: 9,
        itemId,
        qty,
        text: `Shipped ${qty}x ${def.name}`,
      });
      client.send("shipping_bin_state", this.getShippingBinPayload());
    });

    this.onMessage("unship_item", (client, msg: { itemId: string; qty?: number }) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || this.summaryPaused || p.zone !== "farm") return;
      const itemId = String(msg.itemId || "");
      const queued = this.shippingBin.get(itemId) || 0;
      if (queued <= 0) return;
      const want = Math.max(1, Math.min(queued, Math.floor(Number(msg.qty) || 1)));
      const leftover = addItem(p.inventory, itemId, want);
      const taken = want - leftover;
      if (taken <= 0) {
        this.sendToast(client, "Inventory full!", "error");
        return;
      }
      const next = queued - taken;
      if (next <= 0) this.shippingBin.delete(itemId);
      else this.shippingBin.set(itemId, next);
      this.state.shippingCount = Math.max(0, this.state.shippingCount - taken);
      client.send("shipping_bin_state", this.getShippingBinPayload());
    });

    this.onMessage(
      "chest_transfer",
      (client, msg: { chestId: string; from: "player" | "chest"; fromIdx: number; to: "player" | "chest"; toIdx: number }) => {
        const p = this.state.players.get(client.sessionId);
        if (!p) return;
        const chest = this.state.chests.get(msg.chestId);
        if (!chest || chest.zone !== p.zone) return;
        const src = msg.from === "player" ? p.inventory : chest.slots;
        const dst = msg.to === "player" ? p.inventory : chest.slots;
        swapOrMergeSlots(src, msg.fromIdx, dst, msg.toIdx);
      }
    );

    this.onMessage("craft", (client, msg: { recipeId: string }) => {
      const p = this.state.players.get(client.sessionId);
      if (!p) return;
      const recipe = CRAFTING_RECIPES.find((r) => r.id === msg.recipeId);
      if (!recipe) return;

      for (const ing of recipe.ingredients) {
        if (countItem(p.inventory, ing.itemId) < ing.qty) {
          this.sendToast(client, "Not enough materials!", "error");
          return;
        }
      }
      // Verify inventory room
      const hasSpace = Array.from(p.inventory).some(
        (s) => !s.itemId || (s.itemId === recipe.outputItemId && s.qty + recipe.outputQty <= 99)
      );
      if (!hasSpace) {
        this.sendToast(client, "Inventory is full!", "error");
        return;
      }
      for (const ing of recipe.ingredients) {
        removeItem(p.inventory, ing.itemId, ing.qty);
      }
      addItem(p.inventory, recipe.outputItemId, recipe.outputQty);
      this.broadcastEffect({
        zone: p.zone as ZoneId,
        kind: "craft",
        tx: Math.floor(p.x / TILE_SIZE),
        ty: Math.floor(p.y / TILE_SIZE),
        itemId: recipe.outputItemId,
        qty: recipe.outputQty,
      });
      this.sendToast(client, `Crafted ${recipe.name}!`, "good");
    });

    this.onMessage("shop_buy", (client, msg: { itemId: string; qty?: number }) => {
      const p = this.state.players.get(client.sessionId);
      if (!p) return;
      const qty = Math.max(1, Math.min(20, Math.floor(msg.qty || 1)));
      const stock = [...getGeneralStoreStock(this.state.season as Season), ...getBakeryStock()];
      const offer = stock.find((s) => s.itemId === msg.itemId);
      if (!offer) {
        this.sendToast(client, "Item not in stock this season.", "error");
        return;
      }
      const totalCost = offer.price * qty;
      if (this.state.gold < totalCost) {
        this.sendToast(client, `Need ${totalCost}g (have ${this.state.gold}g).`, "error");
        return;
      }
      const leftover = addItem(p.inventory, msg.itemId, qty);
      const bought = qty - leftover;
      if (bought <= 0) {
        this.sendToast(client, "Inventory full!", "error");
        return;
      }
      this.state.gold -= offer.price * bought;
      const def = getItemDef(msg.itemId);
      this.sendToast(client, `Bought ${bought}× ${def?.name || msg.itemId}!`, "good");
    });

    this.onMessage("shop_sell", (client, msg: { slotIndex: number; qty?: number; bonusFish?: boolean }) => {
      const p = this.state.players.get(client.sessionId);
      if (!p) return;
      const slot = p.inventory[msg.slotIndex];
      if (!slot || !slot.itemId || slot.qty <= 0) return;
      const def = getItemDef(slot.itemId);
      if (!def || def.sellPrice <= 0 || def.category === "tool") {
        this.sendToast(client, "Can't sell that item.", "error");
        return;
      }
      const qty = Math.max(1, Math.min(slot.qty, Math.floor(msg.qty || slot.qty)));
      const mult = msg.bonusFish && def.category === "fish" ? 1.1 : 1.0;
      const earned = Math.round(def.sellPrice * qty * mult);
      consumeFromSlot(p.inventory, msg.slotIndex, qty);
      this.state.gold += earned;
      this.sendToast(client, `Sold ${qty}× ${def.name} for +${earned}g!`, "good");
    });

    this.onMessage("upgrade_tool", (client) => {
      const p = this.state.players.get(client.sessionId);
      if (!p) return;
      const nextTier = p.toolTier + 1;
      const up = TOOL_UPGRADES.find((u) => u.tier === nextTier);
      if (!up) {
        this.sendToast(client, "Your tools are already Gold tier!", "info");
        return;
      }
      if (this.state.gold < up.goldCost) {
        this.sendToast(client, `Need ${up.goldCost}g to upgrade.`, "error");
        return;
      }
      if (countItem(p.inventory, up.oreItemId) < up.oreQty) {
        const oreName = getItemDef(up.oreItemId)?.name || up.oreItemId;
        this.sendToast(client, `Need ${up.oreQty}× ${oreName}!`, "error");
        return;
      }
      this.state.gold -= up.goldCost;
      removeItem(p.inventory, up.oreItemId, up.oreQty);
      p.toolTier = nextTier;
      this.sendToast(client, `Upgraded to ${up.name}! (${up.areaLabel})`, "good");
      this.broadcastChat({
        id: nextObjId("sys"),
        sender: "System",
        text: `${p.name} upgraded to ${up.name}!`,
        system: true,
        ts: Date.now(),
      });
    });

    this.onMessage("buy_animal", (client, msg: { kind: "chicken" | "cow" | "sheep" }) => {
      const p = this.state.players.get(client.sessionId);
      if (!p) return;
      const def = ANIMALS_CATALOG[msg.kind];
      if (!def) return;
      if (this.state.gold < def.cost) {
        this.sendToast(client, `Need ${def.cost}g to buy a ${def.name}.`, "error");
        return;
      }
      let housingCount = 0;
      this.state.animals.forEach((a) => {
        if (ANIMALS_CATALOG[a.kind as "chicken" | "cow" | "sheep"]?.housing === def.housing) {
          housingCount++;
        }
      });
      if (housingCount >= 6) {
        this.sendToast(client, `Your ${def.housing} is full (max 6 animals)!`, "error");
        return;
      }
      this.state.gold -= def.cost;
      const names = ANIMAL_NAMES[msg.kind];
      const ani = new AnimalState();
      ani.id = nextObjId("ani");
      ani.kind = msg.kind;
      ani.name = names[Math.floor(Math.random() * names.length)];
      ani.variant = 1 + Math.floor(Math.random() * (msg.kind === "chicken" ? 12 : 8));
      ani.x = (27 + Math.floor(Math.random() * 7)) * TILE_SIZE + 8;
      ani.y = (16 + Math.floor(Math.random() * 2)) * TILE_SIZE + 8;
      ani.facing = "left";
      ani.anim = "idle";
      ani.fedToday = true;
      this.state.animals.set(ani.id, ani);
      this.sendToast(client, `${ani.name} the ${def.name} moved into your pasture!`, "good");
      this.broadcastChat({
        id: nextObjId("sys"),
        sender: "System",
        text: `${p.name} adopted ${ani.name} the ${def.name}!`,
        system: true,
        ts: Date.now(),
      });
    });

    this.onMessage("fish_cast", (client, msg: { tx: number; ty: number }) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || this.summaryPaused) return;
      const zone = p.zone as ZoneId;
      const tx = Math.floor(msg.tx);
      const ty = Math.floor(msg.ty);
      if (!isWaterTile(zone, tx, ty) && !hasAdjacentWater(zone, Math.floor(p.x / TILE_SIZE), Math.floor(p.y / TILE_SIZE))) {
        this.sendToast(client, "Face water to cast your fishing rod!", "error");
        return;
      }
      if (p.energy < ENERGY_COSTS.fish) {
        this.sendToast(client, "Too tired to fish! Eat food or sleep.", "error");
        return;
      }
      p.energy = Math.max(0, p.energy - ENERGY_COSTS.fish);
      p.anim = "fish_cast";
      p.actionSeq++;
      const fish = rollFishForLocation(zone, this.state.season as Season, this.state.weather as Weather);
      const inches = Math.round(fish.minInches + Math.random() * (fish.maxInches - fish.minInches));
      const offer: FishingBiteOffer = {
        fishId: fish.id,
        name: fish.name,
        difficulty: fish.difficulty,
        inches,
      };
      this.activeFishingOffers.set(client.sessionId, offer);
      client.send("fish_offer", offer);
    });

    this.onMessage("fish_resolve", (client, msg: { success: boolean }) => {
      const p = this.state.players.get(client.sessionId);
      const offer = this.activeFishingOffers.get(client.sessionId);
      this.activeFishingOffers.delete(client.sessionId);
      if (!p) return;
      p.anim = msg.success ? "fish_reel" : "idle";
      p.actionSeq++;
      if (!msg.success || !offer) return;
      const fish = FISH_BY_ID[offer.fishId];
      if (!fish) return;
      const leftover = addItem(p.inventory, fish.id, 1);
      if (leftover > 0) {
        this.spawnDrop(p.zone as ZoneId, p.x, p.y, fish.id, 1);
      }
      this.broadcastEffect({
        zone: p.zone as ZoneId,
        kind: "fish_catch",
        tx: Math.floor(p.x / TILE_SIZE),
        ty: Math.floor(p.y / TILE_SIZE),
        x: p.x,
        y: p.y,
        itemId: fish.id,
        qty: 1,
        text: `${fish.name} (${offer.inches}")`,
        playerId: p.sessionId,
      });
    });

    this.onMessage("bed_toggle", (client) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || this.summaryPaused) return;
      if (p.zone !== "farmhouse") {
        this.sendToast(client, "Go inside your farmhouse to sleep in a bed!", "info");
        return;
      }
      p.inBed = !p.inBed;
      p.anim = p.inBed ? "sleep" : "idle";
      this.updatePlayerCounts();
      this.checkAllSleeping();
    });

    this.onMessage("day_summary_ready", (client) => {
      if (!this.summaryPaused) return;
      this.summaryReadyClients.add(client.sessionId);
      if (this.summaryReadyClients.size >= this.state.players.size) {
        this.finishDayTransition();
      }
    });

    this.onMessage("chat", (client, msg: { text: string }) => {
      const p = this.state.players.get(client.sessionId);
      if (!p) return;
      const text = String(msg.text || "").trim().slice(0, 140);
      if (!text) return;
      this.broadcastChat({
        id: nextObjId("chat"),
        sender: p.name,
        text,
        ts: Date.now(),
      });
    });

    this.onMessage("emote", (client, msg: { emote: string }) => {
      const p = this.state.players.get(client.sessionId);
      if (!p) return;
      p.emote = String(msg.emote || "").slice(0, 12);
      p.emoteSeq++;
    });

    this.onMessage("export_save", (client) => {
      const data = serializeFarm(this.state, this.shippingBin, this.playerProfiles);
      client.send("save_export", data);
    });

    this.onMessage("import_save", (client, data: FarmSaveData) => {
      if (!data || data.version !== 1 || !Array.isArray(data.tilledTiles)) {
        this.sendToast(client, "Invalid farm save file!", "error");
        return;
      }
      const code = this.state.roomCode;
      hydrateFarmState(this.state, data, this.shippingBin, this.playerProfiles);
      this.state.roomCode = code;
      saveFarmToDisk(this.state, this.shippingBin, this.playerProfiles);
      this.broadcastChat({
        id: nextObjId("sys"),
        sender: "System",
        text: "Farm save restored from backup!",
        system: true,
        ts: Date.now(),
      });
    });
  }

  // ==================== TOOL & ITEM ACTIONS ====================

  private getTierTargetTiles(tx: number, ty: number, facing: Facing, tier: number): Array<{ tx: number; ty: number }> {
    if (tier <= 0) return [{ tx, ty }];
    const dx = facing === "right" ? 1 : facing === "left" ? -1 : 0;
    const dy = facing === "down" ? 1 : facing === "up" ? -1 : 0;
    if (tier === 1) {
      return [{ tx, ty }, { tx: tx + dx, ty: ty + dy }];
    }
    if (tier === 2) {
      return [{ tx, ty }, { tx: tx + dx, ty: ty + dy }, { tx: tx + dx * 2, ty: ty + dy * 2 }];
    }
    // Tier 3 (Gold): 3x3!
    const out: Array<{ tx: number; ty: number }> = [];
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        out.push({ tx: tx + ox, ty: ty + oy });
      }
    }
    return out;
  }

  private findWorldObjectAt(zone: ZoneId, tx: number, ty: number): WorldObjectState | undefined {
    let found: WorldObjectState | undefined;
    this.state.worldObjects.forEach((o) => {
      if (o.zone === zone && o.tx === tx && o.ty === ty) found = o;
    });
    return found;
  }

  private handleUseHeldItem(client: Client, p: PlayerState, tx: number, ty: number): void {
    const zone = p.zone as ZoneId;
    const ptx = Math.floor(p.x / TILE_SIZE);
    const pty = Math.floor(p.y / TILE_SIZE);
    if (Math.hypot(tx - ptx, ty - pty) > 2.8) return;

    // Clicking on a nearby NPC always opens their conversation instead of swinging a tool!
    const clickedNpc = MAPS[zone].npcs.find(
      (n) => Math.hypot(n.tx - tx, n.ty - ty) <= 1.25 && Math.hypot(n.tx - ptx, n.ty - pty) <= 2.8
    );
    if (clickedNpc) {
      client.send("open_shop", {
        npcId: clickedNpc.id,
        role: clickedNpc.role,
        name: clickedNpc.name,
        greeting: clickedNpc.greeting,
      });
      return;
    }

    if (Math.hypot(tx - ptx, ty - pty) > 2.6) return;

    const slot = p.inventory[p.selectedSlot];
    if (!slot || !slot.itemId || slot.qty <= 0) {
      // Bare hands: try harvest/forage/interact
      this.handleInteract(client, p, tx, ty);
      return;
    }

    const def = getItemDef(slot.itemId);
    if (!def) return;

    // 1. TOOLS
    if (def.category === "tool" && def.toolKind) {
      if (def.toolKind === "hoe") {
        p.anim = "hoe";
        p.actionSeq++;
        const targets = this.getTierTargetTiles(tx, ty, p.facing as Facing, p.toolTier);
        // Clear any wild weeds on targeted tiles first at 0 energy (drops Plant Fiber!)
        let cutAnyWeed = false;
        for (const t of targets) {
          const obj = this.findWorldObjectAt(zone, t.tx, t.ty);
          if (obj && obj.kind === "weed") {
            this.cutWeed(p, obj);
            cutAnyWeed = true;
          }
        }
        if (cutAnyWeed) return;

        if (p.energy < ENERGY_COSTS.hoe) {
          this.sendToast(client, "Out of energy! Eat food or sleep.", "error");
          return;
        }
        let didTill = false;
        for (const t of targets) {
          if (!isFarmableTile(zone, t.tx, t.ty)) continue;
          const key = tileKey(t.tx, t.ty);
          if (this.state.tilledTiles.has(key)) continue;
          if (this.findWorldObjectAt(zone, t.tx, t.ty)) continue;
          const tile = new TileFarmState();
          tile.tx = t.tx;
          tile.ty = t.ty;
          tile.watered = this.state.weather === "rain";
          this.state.tilledTiles.set(key, tile);
          this.broadcastEffect({ zone, kind: "till", tx: t.tx, ty: t.ty });
          didTill = true;
        }
        if (didTill) p.energy = Math.max(0, p.energy - ENERGY_COSTS.hoe);
        return;
      }

      if (def.toolKind === "watering_can") {
        p.anim = "water";
        p.actionSeq++;
        // Refill if clicking water or next to well
        const nearWell = zone === "farm" && Math.hypot(tx - 18, ty - 7) <= 1.8;
        if (isWaterTile(zone, tx, ty) || nearWell) {
          p.waterCharges = MAX_WATER_CAN;
          this.broadcastEffect({
            zone,
            kind: "water_refill",
            tx: nearWell ? 18 : tx,
            ty: nearWell ? 7 : ty,
            text: "Refilled!",
          });
          return;
        }
        if (p.waterCharges <= 0) {
          this.sendToast(client, "Watering can empty! Refill at the pond or well.", "error");
          return;
        }
        if (p.energy < ENERGY_COSTS.water) {
          this.sendToast(client, "Out of energy!", "error");
          return;
        }
        const targets = this.getTierTargetTiles(tx, ty, p.facing as Facing, p.toolTier);
        let didWater = false;
        for (const t of targets) {
          const tile = this.state.tilledTiles.get(tileKey(t.tx, t.ty));
          if (zone === "farm" && tile && !tile.watered) {
            tile.watered = true;
            this.broadcastEffect({ zone, kind: "water", tx: t.tx, ty: t.ty });
            didWater = true;
          }
        }
        if (didWater) {
          p.waterCharges = Math.max(0, p.waterCharges - 1);
          p.energy = Math.max(0, p.energy - ENERGY_COSTS.water);
        }
        return;
      }

      if (def.toolKind === "axe") {
        p.anim = "axe";
        p.actionSeq++;
        const obj = this.findWorldObjectAt(zone, tx, ty);
        if (!obj) return;
        // Cutting wild weeds with Axe costs 0 energy and drops Plant Fiber!
        if (obj.kind === "weed") {
          this.cutWeed(p, obj);
          return;
        }
        if (p.energy < ENERGY_COSTS.axe) {
          this.sendToast(client, "Out of energy!", "error");
          return;
        }
        const dmg = p.toolTier === 0 ? 1 : p.toolTier === 1 ? 2 : p.toolTier === 2 ? 2 : 3;

        if (obj.kind.startsWith("tree_")) {
          obj.hp -= dmg;
          p.energy = Math.max(0, p.energy - ENERGY_COSTS.axe);
          if (obj.hp <= 0) {
            const species = obj.kind.replace("tree_", "");
            obj.kind = `stump_${species}`;
            obj.hp = 3;
            obj.maxHp = 3;
            this.broadcastEffect({ zone, kind: "tree_fall", tx, ty, variant: species });
            this.spawnDrop(zone, tx * TILE_SIZE + 8, ty * TILE_SIZE + 8, "wood", 6 + p.toolTier);
            this.spawnDrop(zone, tx * TILE_SIZE + 14, ty * TILE_SIZE + 10, "fiber", Math.random() < 0.5 ? 2 : 1);
          } else {
            this.broadcastEffect({ zone, kind: "chop_hit", tx, ty, variant: obj.kind });
          }
        } else if (obj.kind.startsWith("stump_")) {
          obj.hp -= dmg;
          p.energy = Math.max(0, p.energy - ENERGY_COSTS.axe);
          this.broadcastEffect({ zone, kind: "chop_hit", tx, ty, variant: obj.kind });
          if (obj.hp <= 0) {
            this.state.worldObjects.delete(obj.id);
            this.spawnDrop(zone, tx * TILE_SIZE + 8, ty * TILE_SIZE + 8, "wood", 3);
          }
        } else if (
          obj.kind === "wood_fence" ||
          obj.kind === "scarecrow" ||
          obj.kind === "campfire" ||
          obj.kind === "lantern_post"
        ) {
          this.state.worldObjects.delete(obj.id);
          this.spawnDrop(zone, tx * TILE_SIZE + 8, ty * TILE_SIZE + 8, obj.kind, 1);
          this.broadcastEffect({ zone, kind: "chop_hit", tx, ty });
        }
        return;
      }

      if (def.toolKind === "pickaxe") {
        p.anim = "pickaxe";
        p.actionSeq++;
        const obj = this.findWorldObjectAt(zone, tx, ty);
        if (obj && obj.kind === "weed") {
          this.cutWeed(p, obj);
          return;
        }
        if (p.energy < ENERGY_COSTS.pickaxe) {
          this.sendToast(client, "Out of energy!", "error");
          return;
        }
        const dmg = p.toolTier === 0 ? 1 : p.toolTier === 1 ? 2 : p.toolTier === 2 ? 2 : 3;

        if (obj && obj.kind.includes("rock")) {
          obj.hp -= dmg;
          p.energy = Math.max(0, p.energy - ENERGY_COSTS.pickaxe);
          if (obj.hp <= 0) {
            const k = obj.kind;
            this.state.worldObjects.delete(obj.id);
            this.broadcastEffect({ zone, kind: "rock_break", tx, ty, variant: k });
            this.spawnDrop(zone, tx * TILE_SIZE + 8, ty * TILE_SIZE + 8, "stone", 2 + Math.floor(Math.random() * 2));
            if (k === "copper_rock") {
              this.spawnDrop(zone, tx * TILE_SIZE + 12, ty * TILE_SIZE + 8, "copper_ore", 2 + (p.toolTier >= 2 ? 1 : 0));
            } else if (k === "iron_rock") {
              this.spawnDrop(zone, tx * TILE_SIZE + 12, ty * TILE_SIZE + 8, "iron_ore", 2 + (p.toolTier >= 2 ? 1 : 0));
            } else if (k === "gold_rock") {
              this.spawnDrop(zone, tx * TILE_SIZE + 12, ty * TILE_SIZE + 8, "gold_ore", 2);
            }
          } else {
            this.broadcastEffect({ zone, kind: "mine_hit", tx, ty });
          }
          return;
        }

        // Pickaxe also picks up crafted placeables (except non-empty chests)
        if (
          obj &&
          (obj.kind === "stone_path" ||
            obj.kind === "basic_sprinkler" ||
            obj.kind === "quality_sprinkler" ||
            obj.kind === "wood_fence" ||
            obj.kind === "scarecrow" ||
            obj.kind === "campfire" ||
            obj.kind === "lantern_post" ||
            obj.kind === "chest")
        ) {
          if (obj.kind === "chest") {
            const c = this.state.chests.get(obj.chestId);
            const hasItems = c && Array.from(c.slots).some((s) => s.itemId && s.qty > 0);
            if (hasItems) {
              this.sendToast(client, "Empty the chest before picking it up!", "error");
              return;
            }
            if (c) this.state.chests.delete(obj.chestId);
          }
          this.state.worldObjects.delete(obj.id);
          this.spawnDrop(zone, tx * TILE_SIZE + 8, ty * TILE_SIZE + 8, obj.kind, 1);
          this.broadcastEffect({ zone, kind: "mine_hit", tx, ty });
          return;
        }

        // Untill empty farmland
        if (zone === "farm") {
          const tile = this.state.tilledTiles.get(tileKey(tx, ty));
          if (tile && !tile.cropId) {
            this.state.tilledTiles.delete(tileKey(tx, ty));
            this.broadcastEffect({ zone, kind: "till", tx, ty });
          }
        }
        return;
      }

      if (def.toolKind === "fishing_rod") {
        // Trigger cast from client controller too — handled via fish_cast
        return;
      }
    }

    // 2. SEEDS -> Plant on tilled farmland
    if (def.category === "seed" && def.cropId) {
      if (zone !== "farm") {
        this.sendToast(client, "Plant seeds on tilled soil at your farm!", "info");
        return;
      }
      const crop = CROPS_BY_ID[def.cropId];
      if (!crop) return;
      if (!crop.seasons.includes(this.state.season as Season)) {
        this.sendToast(client, `${crop.name} only grows in ${crop.seasons.join("/")}.`, "error");
        return;
      }
      const tile = this.state.tilledTiles.get(tileKey(tx, ty));
      if (!tile) {
        this.sendToast(client, "Till the grass with your Hoe first!", "info");
        return;
      }
      if (tile.cropId) {
        this.sendToast(client, "Something is already planted here.", "info");
        return;
      }
      if (consumeFromSlot(p.inventory, p.selectedSlot, 1)) {
        tile.cropId = crop.id;
        tile.stage = 0;
        tile.daysGrown = 0;
        tile.regrowing = false;
        this.broadcastEffect({ zone, kind: "plant", tx, ty, itemId: crop.seedId });
      }
      return;
    }

    // 3. PLACEABLE CRAFTABLES
    if (def.category === "placeable" && def.placeableKind) {
      if (zone !== "farm" && !(zone === "farmhouse" && def.placeableKind === "chest")) {
        this.sendToast(client, "You can only place crafted items on your farm!", "info");
        return;
      }
      if (!isInBounds(zone, tx, ty) || isStaticSolidTile(zone, tx, ty)) return;
      if (this.findWorldObjectAt(zone, tx, ty)) return;
      // Never place solid crafted objects on top of any player (prevents trapping yourself or friends!)
      if (def.placeableKind !== "stone_path") {
        const minX = tx * TILE_SIZE;
        const maxX = (tx + 1) * TILE_SIZE;
        const minY = ty * TILE_SIZE;
        const maxY = (ty + 1) * TILE_SIZE;
        let blockedByPlayer = false;
        this.state.players.forEach((other) => {
          if (other.zone !== zone) return;
          if (other.x + 5 > minX && other.x - 5 < maxX && other.y + 5 > minY && other.y - 3 < maxY) {
            blockedByPlayer = true;
          }
        });
        if (blockedByPlayer) {
          this.sendToast(client, "Step aside before placing that here!", "info");
          return;
        }
      }
      // Don't place solid items on crops
      if (def.placeableKind !== "stone_path" && this.state.tilledTiles.get(tileKey(tx, ty))?.cropId) {
        this.sendToast(client, "Can't place on top of crops!", "error");
        return;
      }

      if (!consumeFromSlot(p.inventory, p.selectedSlot, 1)) return;
      const obj = new WorldObjectState();
      obj.id = nextObjId(def.placeableKind);
      obj.zone = zone;
      obj.kind = def.placeableKind;
      obj.tx = tx;
      obj.ty = ty;
      obj.hp = 2;
      obj.maxHp = 2;

      if (def.placeableKind === "chest") {
        const chestId = nextObjId("chest");
        const chest = new ChestState();
        chest.id = chestId;
        chest.zone = zone;
        chest.tx = tx;
        chest.ty = ty;
        chest.slots = createEmptySlots(CHEST_SIZE);
        this.state.chests.set(chestId, chest);
        obj.chestId = chestId;
      }

      this.state.worldObjects.set(obj.id, obj);
      this.broadcastEffect({ zone, kind: "place", tx, ty, itemId: def.id });
      return;
    }

    // 4. EDIBLE ITEMS -> Eat to restore energy (check ripe crops & farm props first so we don't eat by mistake!)
    if (def.edibleEnergy && def.edibleEnergy > 0) {
      const tile = zone === "farm" ? this.state.tilledTiles.get(tileKey(tx, ty)) : undefined;
      if (tile && tile.cropId && tile.stage >= 3) {
        this.harvestCrop(p, tile);
        return;
      }
      if (zone === "farm" && Math.hypot(ptx - 15, pty - 9) <= 2.3 && Math.hypot(tx - 15, ty - 9) <= 1.8) {
        client.send("shipping_bin_state", this.getShippingBinPayload());
        return;
      }
      if (zone === "farm" && Math.hypot(ptx - 5, pty - 10) <= 2.2 && Math.hypot(tx - 5, ty - 10) <= 1.6) {
        this.sendMailbox(client);
        return;
      }
      if (zone === "farm" && Math.hypot(ptx - 28, pty - 13) <= 2.2 && Math.hypot(tx - 28, ty - 13) <= 1.6) {
        this.ringFarmBell(client);
        return;
      }
      this.tryConsumeSlot(client, p, p.selectedSlot);
      return;
    }

    // Fallback: interact
    this.handleInteract(client, p, tx, ty);
  }

  private getShippingBinPayload(): ShippingBinPayload {
    const lines: DaySummaryLine[] = [];
    let totalGold = 0;
    this.shippingBin.forEach((qty, itemId) => {
      if (qty <= 0) return;
      const def = getItemDef(itemId);
      const unitPrice = def?.sellPrice || 5;
      const lineGold = unitPrice * qty;
      totalGold += lineGold;
      lines.push({
        itemId,
        name: def?.name || itemId,
        qty,
        unitPrice,
        totalGold: lineGold,
      });
    });
    return { lines, totalGold };
  }

  private sendMailbox(client: Client): void {
    client.send("open_mailbox", {
      day: this.state.day,
      season: this.state.season,
      year: this.state.year,
      weather: this.state.weather,
      farmName: this.state.farmName,
      gold: this.state.gold,
      animalsCount: this.state.animals.size,
    });
  }

  private ringFarmBell(client: Client): void {
    let idx = 0;
    this.state.animals.forEach((ani) => {
      const targetTx = 28 + (idx % 5);
      const targetTy = 16 + Math.floor(idx / 5);
      const nx = targetTx * TILE_SIZE + 8;
      const ny = Math.min(18, targetTy) * TILE_SIZE + 8;
      ani.facing = nx >= ani.x ? "right" : "left";
      ani.x = nx;
      ani.y = ny;
      ani.anim = "walk";
      idx++;
    });
    this.broadcastEffect({ zone: "farm", kind: "bell", tx: 28, ty: 13, text: "Ding!" });
    this.sendToast(client, "Rang the Farm Bell! Animals gathered by the gate.", "good");
  }

  private tryConsumeSlot(client: Client, p: PlayerState, slotIdx: number): boolean {
    const slot = p.inventory[slotIdx];
    if (!slot || !slot.itemId || slot.qty <= 0) return false;
    const def = getItemDef(slot.itemId);
    if (!def || !def.edibleEnergy || def.edibleEnergy <= 0) return false;
    if (p.energy >= p.maxEnergy) {
      this.sendToast(client, "Energy is already full!", "info");
      return false;
    }
    if (!consumeFromSlot(p.inventory, slotIdx, 1)) return false;
    const gained = Math.min(def.edibleEnergy, p.maxEnergy - p.energy);
    p.energy = Math.min(p.maxEnergy, p.energy + def.edibleEnergy);
    this.broadcastEffect({
      zone: p.zone as ZoneId,
      kind: "eat",
      tx: Math.floor(p.x / TILE_SIZE),
      ty: Math.floor(p.y / TILE_SIZE),
      x: p.x,
      y: p.y,
      itemId: def.id,
      text: `+${gained} EN`,
    });
    return true;
  }

  private handleInteract(client: Client, p: PlayerState, tx: number, ty: number): void {
    const zone = p.zone as ZoneId;
    const ptx = Math.floor(p.x / TILE_SIZE);
    const pty = Math.floor(p.y / TILE_SIZE);

    // 1. Check Shipping Bin on farm -> opens Interactive Shipping Bin Preview & Tray!
    if (zone === "farm" && Math.hypot(ptx - 15, pty - 9) <= 2.3 && Math.hypot(tx - 15, ty - 9) <= 1.8) {
      client.send("shipping_bin_state", this.getShippingBinPayload());
      return;
    }

    // 1b. Check Farmhouse Mailbox on farm
    if (zone === "farm" && Math.hypot(ptx - 5, pty - 10) <= 2.2 && Math.hypot(tx - 5, ty - 10) <= 1.8) {
      this.sendMailbox(client);
      return;
    }

    // 1c. Check Farm Bell by pasture gate
    if (zone === "farm" && Math.hypot(ptx - 28, pty - 13) <= 2.2 && Math.hypot(tx - 28, ty - 13) <= 1.8) {
      this.ringFarmBell(client);
      return;
    }

    // 2. Check Animal Feed Trough on farm
    if (zone === "farm" && Math.hypot(tx - 27, ty - 15) <= 1.8 && Math.hypot(ptx - 27, pty - 15) <= 2.5) {
      if (removeItem(p.inventory, "hay", 1)) {
        this.state.hayStock += 1;
        this.state.animals.forEach((a) => {
          a.fedToday = true;
        });
        this.sendToast(client, `Added Hay to trough! (Stock: ${this.state.hayStock})`, "good");
      } else {
        this.sendToast(client, `Feed Trough (Hay stock: ${this.state.hayStock}). Buy Hay from Farmer Bob!`, "info");
      }
      return;
    }

    // 3. Check Farmhouse Beds
    if (zone === "farmhouse") {
      const bedSpot = MAPS.farmhouse.interactSpots.find(
        (s) => s.kind === "bed" && Math.hypot(ptx - s.tx, pty - s.ty) <= 2.4
      );
      if (bedSpot && Math.hypot(tx - bedSpot.tx, ty - bedSpot.ty) <= 2.4) {
        p.x = bedSpot.tx * TILE_SIZE + 8;
        p.y = bedSpot.ty * TILE_SIZE + 8;
        p.inBed = !p.inBed;
        p.anim = p.inBed ? "sleep" : "idle";
        this.updatePlayerCounts();
        if (!p.inBed) {
          this.cancelPendingSleep();
        } else {
          this.checkAllSleeping();
        }
        return;
      }
    }

    // 4. Check Shared Chest or Scarecrow at (tx, ty) or nearby
    const chestObj = this.findWorldObjectAt(zone, tx, ty);
    if (chestObj && chestObj.kind === "chest" && Math.hypot(ptx - tx, pty - ty) <= 2.5) {
      client.send("open_chest", { chestId: chestObj.chestId });
      return;
    }

    // 4b. Check Scarecrow inspection (Stardew-style status: protected crops + crows scared!)
    let scarecrowObj: WorldObjectState | undefined =
      chestObj && chestObj.kind === "scarecrow" ? chestObj : undefined;
    if (!scarecrowObj && zone === "farm") {
      this.state.worldObjects.forEach((o) => {
        if (
          !scarecrowObj &&
          o.zone === "farm" &&
          o.kind === "scarecrow" &&
          Math.hypot(ptx - o.tx, pty - o.ty) <= 2.1 &&
          Math.hypot(tx - o.tx, ty - o.ty) <= 1.8
        ) {
          scarecrowObj = o;
        }
      });
    }
    if (scarecrowObj) {
      let protectedCount = 0;
      this.state.tilledTiles.forEach((t) => {
        if (t.cropId && Math.hypot(t.tx - scarecrowObj!.tx, t.ty - scarecrowObj!.ty) <= SCARECROW_RADIUS_TILES) {
          protectedCount++;
        }
      });
      this.sendToast(
        client,
        `Scarecrow guards ${protectedCount} crop${protectedCount === 1 ? "" : "s"} (${SCARECROW_RADIUS_TILES}-tile radius). Crows scared away: ${scarecrowObj.crowsScared}!`,
        "info"
      );
      return;
    }

    // 5. Check Forageables & Harvestable Wild Weeds (for Plant Fiber!)
    if (chestObj && chestObj.kind === "forage" && Math.hypot(ptx - tx, pty - ty) <= 2.5) {
      const leftover = addItem(p.inventory, chestObj.itemId, 1);
      if (leftover === 0) {
        this.state.worldObjects.delete(chestObj.id);
        this.broadcastEffect({
          zone,
          kind: "harvest",
          tx,
          ty,
          itemId: chestObj.itemId,
          qty: 1,
          playerId: p.sessionId,
        });
      } else {
        this.sendToast(client, "Inventory full!", "error");
      }
      return;
    }

    let weedObj: WorldObjectState | undefined = chestObj && chestObj.kind === "weed" ? chestObj : undefined;
    if (!weedObj) {
      let bestW = 1.65;
      this.state.worldObjects.forEach((o) => {
        if (o.zone === zone && o.kind === "weed") {
          const dP = Math.hypot(ptx - o.tx, pty - o.ty);
          const dT = Math.hypot(tx - o.tx, ty - o.ty);
          if (dP <= 1.9 && dT <= bestW) {
            bestW = dT;
            weedObj = o;
          }
        }
      });
    }
    if (weedObj) {
      this.cutWeed(p, weedObj);
      return;
    }

    // 6. Check Ripe Crop at (tx, ty)
    if (zone === "farm" && Math.hypot(ptx - tx, pty - ty) <= 2.5) {
      const tile = this.state.tilledTiles.get(tileKey(tx, ty));
      if (tile && tile.cropId && tile.stage >= 3) {
        this.harvestCrop(p, tile);
        return;
      }
    }

    // 7. Check Farm Animals (pet & collect produce!)
    if (zone === "farm") {
      let nearestAni: AnimalState | null = null;
      let bestDist = 34;
      const wx = tx * TILE_SIZE + 8;
      const wy = ty * TILE_SIZE + 8;
      this.state.animals.forEach((a) => {
        const dPlayer = Math.hypot(a.x - p.x, a.y - p.y);
        const dClick = Math.hypot(a.x - wx, a.y - wy);
        if (dPlayer <= 38 && dClick < bestDist) {
          bestDist = dClick;
          nearestAni = a;
        }
      });
      if (nearestAni) {
        const ani: AnimalState = nearestAni;
        const def = ANIMALS_CATALOG[ani.kind as "chicken" | "cow" | "sheep"];
        if (ani.hasProduce && def) {
          const leftover = addItem(p.inventory, def.produceItemId, 1);
          if (leftover === 0) {
            ani.hasProduce = false;
            this.broadcastEffect({
              zone: "farm",
              kind: "harvest",
              tx: Math.floor(ani.x / TILE_SIZE),
              ty: Math.floor(ani.y / TILE_SIZE),
              x: ani.x,
              y: ani.y,
              itemId: def.produceItemId,
              qty: 1,
              text: `+1 ${def.produceName}`,
              playerId: p.sessionId,
            });
          } else {
            this.sendToast(client, "Inventory full!", "error");
          }
        }
        if (!ani.pettedToday) {
          ani.pettedToday = true;
          ani.friendship = Math.min(100, ani.friendship + 5);
          this.broadcastEffect({
            zone: "farm",
            kind: "pet",
            tx: Math.floor(ani.x / TILE_SIZE),
            ty: Math.floor(ani.y / TILE_SIZE),
            x: ani.x,
            y: ani.y,
            text: `${ani.name} +5`,
          });
        } else {
          this.sendToast(client, `${ani.name} looks happy! (Friendship ${ani.friendship}/100)`, "info");
        }
        return;
      }
    }

    // 8. Check Indoor / Village NPCs (works seamlessly across 1-tile shop counters!)
    const map = MAPS[zone];
    const npc = map.npcs.find((n) => Math.hypot(n.tx - ptx, n.ty - pty) <= 3.15);
    if (npc) {
      client.send("open_shop", { npcId: npc.id, role: npc.role, name: npc.name, greeting: npc.greeting });
      return;
    }

    // 8b. Check Interactive Interior & World Fixtures (bookshelves, hearth, clocks, piano, guitar, anvil, stove, beehive!)
    const spot = map.interactSpots.find(
      (s) =>
        (s.kind === "inspect" ||
          s.kind === "fireplace" ||
          s.kind === "piano" ||
          s.kind === "guitar" ||
          s.kind === "anvil" ||
          s.kind === "clock") &&
        Math.hypot(s.tx - ptx, s.ty - pty) <= s.radiusTiles + 0.3 &&
        Math.hypot(s.tx - tx, s.ty - ty) <= 2.2
    );
    if (spot) {
      if (spot.kind === "clock") {
        this.broadcastEffect({
          zone,
          kind: "music",
          tx: spot.tx,
          ty: spot.ty,
          text: formatTime(this.state.minutesOfDay),
          variant: "piano",
        });
        this.sendToast(
          client,
          `The grandfather clock chimes: ${formatTime(this.state.minutesOfDay)}.`,
          "info"
        );
        return;
      }
      if (spot.kind === "fireplace") {
        this.broadcastEffect({ zone, kind: "hearth", tx: spot.tx, ty: spot.ty });
        return;
      }
      if (spot.kind === "piano" || spot.kind === "guitar") {
        this.broadcastEffect({
          zone,
          kind: "music",
          tx: spot.tx,
          ty: spot.ty,
          text: spot.kind === "piano" ? "Do-Mi-Sol!" : "Strum~",
          variant: spot.kind,
        });
        if (spot.message) this.sendToast(client, spot.message, "good");
        return;
      }
      if (spot.kind === "anvil") {
        this.broadcastEffect({
          zone,
          kind: "anvil",
          tx: spot.tx,
          ty: spot.ty,
          text: "Clang!",
        });
        if (spot.message) this.sendToast(client, spot.message, "info");
        return;
      }
      if (spot.message) {
        client.send("inspect_note", {
          title: spot.label,
          text: spot.message,
          icon: spot.id.includes("book") || spot.id.includes("almanac") || spot.id.includes("desk") || spot.id.includes("study") || spot.id.includes("recipe")
            ? "chest"
            : spot.id.includes("stove") || spot.id.includes("oven") || spot.id.includes("fridge") || spot.id.includes("cider")
            ? "apple"
            : spot.id.includes("furnace") || spot.id.includes("grindstone")
            ? "pickaxe"
            : spot.id.includes("barrel") || spot.id.includes("fish")
            ? "fish"
            : "sign",
        });
        return;
      }
    }

    // 9. Check Readable Wooden Direction & Shop Signs
    const sign = map.props.find(
      (pr) => pr.kind === "sign" && pr.label && Math.hypot(pr.tx - ptx, pr.ty - pty) <= 2.4 && Math.hypot(pr.tx - tx, pr.ty - ty) <= 2.0
    );
    if (sign?.label) {
      client.send("inspect_note", {
        title: "Wooden Signpost",
        text: sign.label,
        icon: "sign",
      });
      return;
    }

    // 10. Fallback: if holding an edible snack, pressing F / Right-Click eats it to refill energy!
    const heldSlot = p.inventory[p.selectedSlot];
    const heldDef = heldSlot?.itemId ? getItemDef(heldSlot.itemId) : undefined;
    if (heldDef?.edibleEnergy && heldDef.edibleEnergy > 0) {
      this.tryConsumeSlot(client, p, p.selectedSlot);
    }
  }

  private cutWeed(p: PlayerState, obj: WorldObjectState): void {
    const zone = obj.zone as ZoneId;
    const tx = obj.tx;
    const ty = obj.ty;
    this.state.worldObjects.delete(obj.id);
    this.broadcastEffect({ zone, kind: "weed_cut", tx, ty, playerId: p.sessionId });

    // Always drop 1-2 Plant Fiber (0 energy, just like Stardew's Scythe!)
    const fiberQty = Math.random() < 0.55 ? 2 : 1;
    this.spawnDrop(zone, tx * TILE_SIZE + 8, ty * TILE_SIZE + 8, "fiber", fiberQty);

    // 14% Stardew-style bonus chance to shake loose a wild seasonal seed!
    if (Math.random() < 0.14) {
      const s = this.state.season as Season;
      const seedPool =
        s === "summer"
          ? ["seed_melon", "seed_tomato", "seed_blueberry"]
          : s === "autumn"
          ? ["seed_pumpkin", "seed_corn", "seed_cranberry"]
          : ["seed_turnip", "seed_radish", "seed_carrot"];
      const seedId = seedPool[Math.floor(Math.random() * seedPool.length)];
      this.spawnDrop(zone, tx * TILE_SIZE + 12, ty * TILE_SIZE + 10, seedId, 1);
    }
  }

  private harvestCrop(p: PlayerState, tile: TileFarmState): void {
    const crop = CROPS_BY_ID[tile.cropId];
    if (!crop) return;
    let qty = 1;
    if (crop.bonusDropChance && Math.random() < crop.bonusDropChance) qty = 2;

    const leftover = addItem(p.inventory, crop.harvestItemId, qty);
    if (leftover > 0) {
      this.spawnDrop("farm", tile.tx * TILE_SIZE + 8, tile.ty * TILE_SIZE + 8, crop.harvestItemId, leftover);
    }

    this.broadcastEffect({
      zone: "farm",
      kind: "harvest",
      tx: tile.tx,
      ty: tile.ty,
      itemId: crop.harvestItemId,
      qty,
      playerId: p.sessionId,
    });

    if (crop.regrowDays) {
      tile.regrowing = true;
      tile.stage = 2;
      tile.daysGrown = Math.max(0, crop.daysToGrow - crop.regrowDays);
    } else {
      tile.cropId = "";
      tile.stage = 0;
      tile.daysGrown = 0;
      tile.regrowing = false;
    }
  }

  private spawnDrop(zone: ZoneId, x: number, y: number, itemId: string, qty: number): void {
    const drop = new DroppedItemState();
    drop.id = nextObjId("drop");
    drop.zone = zone;
    drop.x = x + (Math.random() - 0.5) * 14;
    drop.y = y + (Math.random() - 0.5) * 14;
    drop.itemId = itemId;
    drop.qty = qty;
    drop.spawnedAt = Date.now();
    this.state.droppedItems.set(drop.id, drop);
  }

  // ==================== OVERNIGHT & DAY TRANSITION ====================

  private cancelPendingSleep(): void {
    if (this.sleepDelayTimeout) {
      clearTimeout(this.sleepDelayTimeout);
      this.sleepDelayTimeout = null;
      this.broadcast("sleep_cancel", {});
    }
  }

  private checkAllSleeping(): void {
    if (this.summaryPaused || this.sleepDelayTimeout || this.state.players.size === 0) return;
    let allInBed = true;
    this.state.players.forEach((p) => {
      if (!p.inBed) allInBed = false;
    });
    if (allInBed) {
      // Cozy unhurried bedtime tuck-in: let players see themselves tucked in with Zzz & twilight before nightfall!
      this.broadcast("sleep_tuck_in", { passedOut: false });
      this.sleepDelayTimeout = setTimeout(() => {
        this.sleepDelayTimeout = null;
        // Double-check everyone is still tucked in
        let stillAllInBed = this.state.players.size > 0;
        this.state.players.forEach((p) => {
          if (!p.inBed) stillAllInBed = false;
        });
        if (stillAllInBed) {
          this.advanceToNextDay(false);
        } else {
          this.broadcast("sleep_cancel", {});
        }
      }, 1550);
    }
  }

  private rollNextWeather(season: Season): Weather {
    const r = Math.random();
    if (season === "winter") return r < 0.48 ? "snow" : "sunny";
    if (season === "spring") return r < 0.28 ? "rain" : r < 0.42 ? "windy" : "sunny";
    if (season === "autumn") return r < 0.25 ? "rain" : r < 0.55 ? "windy" : "sunny";
    // summer
    return r < 0.18 ? "rain" : "sunny";
  }

  private advanceToNextDay(passedOut: boolean): void {
    if (this.sleepDelayTimeout) {
      clearTimeout(this.sleepDelayTimeout);
      this.sleepDelayTimeout = null;
    }
    if (this.summaryPaused) return;
    this.summaryPaused = true;
    this.summaryReadyClients.clear();
    this.state.crows.clear();
    this.crowMeta.clear();
    this.daytimeCrowsEatenToday = 0;
    this.crowSpawnAccumMs = 7_000;

    const completedDay = this.state.day;
    const completedSeason = this.state.season as Season;
    const completedYear = this.state.year;

    // 1. Tally Shipping Bin
    const lines: DaySummaryLine[] = [];
    let totalEarned = 0;
    this.shippingBin.forEach((qty, itemId) => {
      const def = getItemDef(itemId);
      if (!def || qty <= 0) return;
      const lineTotal = def.sellPrice * qty;
      totalEarned += lineTotal;
      lines.push({
        itemId,
        name: def.name,
        qty,
        unitPrice: def.sellPrice,
        totalGold: lineTotal,
      });
    });
    this.shippingBin.clear();
    this.state.shippingCount = 0;
    this.state.gold += totalEarned;

    // 2. Advance Calendar & Weather
    let nextDay = completedDay + 1;
    let nextSeasonIdx = SEASONS.indexOf(completedSeason);
    let nextYear = completedYear;
    if (nextDay > DAYS_PER_SEASON) {
      nextDay = 1;
      nextSeasonIdx = (nextSeasonIdx + 1) % SEASONS.length;
      if (nextSeasonIdx === 0) nextYear += 1;
    }
    const nextSeason = SEASONS[nextSeasonIdx];
    const nextWeather = this.rollNextWeather(nextSeason);

    this.state.day = nextDay;
    this.state.season = nextSeason;
    this.state.year = nextYear;
    this.state.weather = nextWeather;
    this.state.minutesOfDay = DAY_START_MIN;
    this.timeAccumMs = 0;

    // 3. Overnight Crop Growth & Season Wither
    const toDeleteTiles: string[] = [];
    this.state.tilledTiles.forEach((tile, key) => {
      if (tile.cropId) {
        const crop = CROPS_BY_ID[tile.cropId];
        if (!crop || !crop.seasons.includes(nextSeason)) {
          // Out-of-season crops wither cleanly
          tile.cropId = "";
          tile.stage = 0;
          tile.daysGrown = 0;
          tile.regrowing = false;
        } else if (tile.watered) {
          tile.daysGrown += 1;
          const progress = Math.min(1, tile.daysGrown / crop.daysToGrow);
          tile.stage = progress >= 1 ? 3 : Math.min(2, Math.floor(progress * 3));
        }
      } else if (Math.random() < 0.08) {
        // Empty unused soil occasionally returns to grass
        toDeleteTiles.push(key);
      }
      // Morning hydration: rain waters everything!
      tile.watered = nextWeather === "rain";
    });
    for (const k of toDeleteTiles) {
      this.state.tilledTiles.delete(k);
    }

    // 3b. Overnight Crow Raids & Scarecrow Defense (classic Stardew 8-tile circular protection!)
    let crowsEaten = 0;
    const crowsEatenNames: string[] = [];
    let crowsScared = 0;
    const scarecrows: WorldObjectState[] = [];
    this.state.worldObjects.forEach((o) => {
      if (o.zone === "farm" && o.kind === "scarecrow") scarecrows.push(o);
    });
    const plantedTiles: TileFarmState[] = [];
    this.state.tilledTiles.forEach((t) => {
      if (t.cropId) plantedTiles.push(t);
    });
    if (plantedTiles.length >= CROW_MIN_CROPS) {
      const visits = plantedTiles.length >= 12 ? 2 : 1;
      const visited = new Set<string>();
      for (let v = 0; v < visits; v++) {
        const pick = plantedTiles[Math.floor(Math.random() * plantedTiles.length)];
        const pk = tileKey(pick.tx, pick.ty);
        if (visited.has(pk) || !pick.cropId) continue;
        visited.add(pk);
        const guardian = scarecrows.find(
          (sc) => Math.hypot(pick.tx - sc.tx, pick.ty - sc.ty) <= SCARECROW_RADIUS_TILES
        );
        if (guardian) {
          guardian.crowsScared += 1;
          crowsScared += 1;
        } else if (Math.random() < 0.85) {
          // Hungry crow eats the unprotected seed or plant overnight!
          const cropName = CROPS_BY_ID[pick.cropId]?.name || "Crop";
          pick.cropId = "";
          pick.stage = 0;
          pick.daysGrown = 0;
          pick.regrowing = false;
          crowsEaten += 1;
          crowsEatenNames.push(cropName);
        }
      }
    }

    // 4. Sprinklers auto-water surrounding tilled tiles!
    this.state.worldObjects.forEach((o) => {
      if (o.zone !== "farm") return;
      if (o.kind === "basic_sprinkler") {
        const offsets = [[0, -1], [0, 1], [-1, 0], [1, 0]];
        for (const [dx, dy] of offsets) {
          const t = this.state.tilledTiles.get(tileKey(o.tx + dx, o.ty + dy));
          if (t) t.watered = true;
        }
      } else if (o.kind === "quality_sprinkler") {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const t = this.state.tilledTiles.get(tileKey(o.tx + dx, o.ty + dy));
            if (t) t.watered = true;
          }
        }
      }
    });

    // 5. Animals produce & reset daily flags
    const canGrazeOutside = nextSeason !== "winter" && nextWeather !== "rain";
    this.state.animals.forEach((ani) => {
      if (ani.fedToday) {
        ani.hasProduce = true;
      }
      ani.pettedToday = false;
      if (canGrazeOutside) {
        ani.fedToday = true;
      } else if (this.state.hayStock > 0) {
        this.state.hayStock -= 1;
        ani.fedToday = true;
      } else {
        ani.fedToday = false;
      }
    });

    // 6. Respawn daily forageables, rocks, and saplings; clear stale drops
    this.state.droppedItems.clear();
    spawnDailyForageables(this.state, false);

    // 7. Reset players into farmhouse east bedroom wing at 06:00 with restored energy
    let idx = 0;
    this.state.players.forEach((p) => {
      p.zone = "farmhouse";
      p.x = (14 + (idx % 2)) * TILE_SIZE + 8;
      p.y = (6 + Math.floor(idx / 2)) * TILE_SIZE + 8;
      p.facing = "down";
      p.anim = "idle";
      p.inBed = false;
      p.energy = passedOut ? Math.round(p.maxEnergy * 0.65) : p.maxEnergy;
      idx++;
    });
    this.updatePlayerCounts();

    // 8. Persist save to disk immediately & update live room listing metadata!
    saveFarmToDisk(this.state, this.shippingBin, this.playerProfiles);
    this.syncRoomMetadata();

    const payload: DaySummaryPayload = {
      completedDay,
      completedSeason,
      completedYear,
      nextDay,
      nextSeason,
      nextYear,
      nextWeather,
      passedOut,
      lines,
      totalEarned,
      newTreasuryGold: this.state.gold,
      crowsEaten,
      crowsEatenNames,
      crowsScared,
    };

    this.broadcast("day_summary", payload);

    // Generous 45s safety auto-continue for AFK co-op players so nobody feels rushed reading the summary
    if (this.summaryTimeout) clearTimeout(this.summaryTimeout);
    this.summaryTimeout = setTimeout(() => this.finishDayTransition(), 45_000);
  }

  private finishDayTransition(): void {
    if (!this.summaryPaused) return;
    if (this.summaryTimeout) {
      clearTimeout(this.summaryTimeout);
      this.summaryTimeout = null;
    }
    this.summaryPaused = false;
    this.summaryReadyClients.clear();
    this.broadcast("day_started", {
      day: this.state.day,
      season: this.state.season,
      year: this.state.year,
      weather: this.state.weather,
    });
  }
}
