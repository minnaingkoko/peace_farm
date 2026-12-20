import fs from "node:fs";
import path from "node:path";
import type { Appearance, InventoryItemDTO, Season, Weather } from "@farm/shared";
import { CHEST_SIZE, INVENTORY_SIZE } from "@farm/shared";
import {
  AnimalState,
  ChestState,
  FarmRoomState,
  InventorySlot,
  PlayerState,
  TileFarmState,
  WorldObjectState,
} from "../schema/FarmRoomState.ts";

export interface SavedPlayerProfile {
  playerId: string;
  name: string;
  toolTier: number;
  waterCharges: number;
  energy: number;
  selectedSlot: number;
  appearance: Appearance;
  inventory: InventoryItemDTO[];
}

export interface FarmSaveData {
  version: 1;
  roomCode: string;
  farmName: string;
  savedAt: number;
  day: number;
  season: Season;
  year: number;
  minutesOfDay: number;
  weather: Weather;
  gold: number;
  hayStock: number;
  shippingBin: Record<string, number>;
  tilledTiles: Array<{
    tx: number;
    ty: number;
    watered: boolean;
    cropId: string;
    stage: number;
    daysGrown: number;
    regrowing: boolean;
  }>;
  worldObjects: Array<{
    id: string;
    zone: string;
    kind: string;
    tx: number;
    ty: number;
    hp: number;
    maxHp: number;
    variant: number;
    crowsScared?: number;
    chestId: string;
    itemId: string;
  }>;
  chests: Array<{
    id: string;
    zone: string;
    tx: number;
    ty: number;
    slots: InventoryItemDTO[];
  }>;
  animals: Array<{
    id: string;
    kind: string;
    name: string;
    variant: number;
    x: number;
    y: number;
    pettedToday: boolean;
    fedToday: boolean;
    hasProduce: boolean;
    friendship: number;
  }>;
  playerProfiles: Record<string, SavedPlayerProfile>;
}

const SAVE_DIR = process.env.SAVE_DIR || path.resolve(import.meta.dirname, "../../saves");

function ensureSaveDir(): void {
  if (!fs.existsSync(SAVE_DIR)) {
    fs.mkdirSync(SAVE_DIR, { recursive: true });
  }
}

export function sanitizeRoomCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
}

function getSavePath(roomCode: string): string {
  ensureSaveDir();
  return path.join(SAVE_DIR, `${sanitizeRoomCode(roomCode)}.json`);
}

export function hasSavedFarm(roomCode: string): boolean {
  const clean = sanitizeRoomCode(roomCode);
  if (!clean) return false;
  return fs.existsSync(getSavePath(clean));
}

export interface FarmFarmerSummary {
  playerId: string;
  name: string;
  toolTier: number;
  itemCount: number;
  appearance: Appearance;
  online: boolean;
}

export function summarizeProfile(prof: SavedPlayerProfile, online = false): FarmFarmerSummary {
  const itemCount = Array.isArray(prof.inventory)
    ? prof.inventory.filter((s) => s && s.itemId && s.qty > 0).length
    : 0;
  return {
    playerId: prof.playerId,
    name: prof.name || "Farmer",
    toolTier: prof.toolTier ?? 0,
    itemCount,
    appearance: prof.appearance,
    online,
  };
}

export function getSavedFarmFarmers(roomCode: string): {
  exists: boolean;
  farmName: string;
  farmers: FarmFarmerSummary[];
} {
  const saved = loadFarmFromDisk(roomCode);
  if (!saved) return { exists: false, farmName: "", farmers: [] };
  const farmers = Object.values(saved.playerProfiles || {})
    .filter((p): p is SavedPlayerProfile => !!p && typeof p.playerId === "string" && p.playerId.length > 0)
    .map((p) => summarizeProfile(p, false));
  return {
    exists: true,
    farmName: saved.farmName || "Meadowbrook Farm",
    farmers,
  };
}

export interface SavedFarmSummary {
  roomCode: string;
  farmName: string;
  day: number;
  season: Season;
  year: number;
  gold: number;
  savedAt: number;
  playerNames: string[];
}

export function listSavedFarms(): SavedFarmSummary[] {
  ensureSaveDir();
  const out: SavedFarmSummary[] = [];
  try {
    const files = fs.readdirSync(SAVE_DIR);
    for (const file of files) {
      if (!file.endsWith(".json")) continue;
      const fullPath = path.join(SAVE_DIR, file);
      try {
        const raw = fs.readFileSync(fullPath, "utf-8");
        const parsed = JSON.parse(raw) as Partial<FarmSaveData>;
        if (!parsed || parsed.version !== 1) continue;
        const code = sanitizeRoomCode(parsed.roomCode || file.replace(/\.json$/i, ""));
        if (!code) continue;
        const stat = fs.statSync(fullPath);
        const playerNames = Object.values(parsed.playerProfiles || {})
          .map((p) => p?.name)
          .filter((n): n is string => typeof n === "string" && n.trim().length > 0);
        out.push({
          roomCode: code,
          farmName: parsed.farmName || "Meadowbrook Farm",
          day: parsed.day || 1,
          season: (parsed.season as Season) || "spring",
          year: parsed.year || 1,
          gold: typeof parsed.gold === "number" ? parsed.gold : 200,
          savedAt: typeof parsed.savedAt === "number" ? parsed.savedAt : stat.mtimeMs,
          playerNames,
        });
      } catch {
        // skip unreadable/corrupt json file
      }
    }
  } catch {
    // ignore dir read errors
  }
  out.sort((a, b) => b.savedAt - a.savedAt);
  return out;
}

export function deleteSavedFarm(roomCode: string): boolean {
  const clean = sanitizeRoomCode(roomCode);
  if (!clean) return false;
  const filePath = getSavePath(clean);
  if (!fs.existsSync(filePath)) return false;
  try {
    fs.unlinkSync(filePath);
    return true;
  } catch {
    return false;
  }
}

export function serializeFarm(
  state: FarmRoomState,
  shippingBin: Map<string, number>,
  playerProfiles: Map<string, SavedPlayerProfile>
): FarmSaveData {
  // Capture latest live players into profiles
  state.players.forEach((p) => {
    playerProfiles.set(p.playerId, extractPlayerProfile(p));
  });

  const tilledTiles: FarmSaveData["tilledTiles"] = [];
  state.tilledTiles.forEach((t) => {
    tilledTiles.push({
      tx: t.tx,
      ty: t.ty,
      watered: t.watered,
      cropId: t.cropId,
      stage: t.stage,
      daysGrown: t.daysGrown,
      regrowing: t.regrowing,
    });
  });

  const worldObjects: FarmSaveData["worldObjects"] = [];
  state.worldObjects.forEach((o) => {
    worldObjects.push({
      id: o.id,
      zone: o.zone,
      kind: o.kind,
      tx: o.tx,
      ty: o.ty,
      hp: o.hp,
      maxHp: o.maxHp,
      variant: o.variant,
      crowsScared: o.crowsScared || 0,
      chestId: o.chestId,
      itemId: o.itemId,
    });
  });

  const chests: FarmSaveData["chests"] = [];
  state.chests.forEach((c) => {
    chests.push({
      id: c.id,
      zone: c.zone,
      tx: c.tx,
      ty: c.ty,
      slots: Array.from(c.slots).map((s) => ({ itemId: s.itemId, qty: s.qty })),
    });
  });

  const animals: FarmSaveData["animals"] = [];
  state.animals.forEach((a) => {
    animals.push({
      id: a.id,
      kind: a.kind,
      name: a.name,
      variant: a.variant,
      x: a.x,
      y: a.y,
      pettedToday: a.pettedToday,
      fedToday: a.fedToday,
      hasProduce: a.hasProduce,
      friendship: a.friendship,
    });
  });

  return {
    version: 1,
    roomCode: state.roomCode,
    farmName: state.farmName,
    savedAt: Date.now(),
    day: state.day,
    season: state.season as Season,
    year: state.year,
    minutesOfDay: state.minutesOfDay,
    weather: state.weather as Weather,
    gold: state.gold,
    hayStock: state.hayStock,
    shippingBin: Object.fromEntries(shippingBin.entries()),
    tilledTiles,
    worldObjects,
    chests,
    animals,
    playerProfiles: Object.fromEntries(playerProfiles.entries()),
  };
}

export function extractPlayerProfile(p: PlayerState): SavedPlayerProfile {
  return {
    playerId: p.playerId,
    name: p.name,
    toolTier: p.toolTier,
    waterCharges: p.waterCharges,
    energy: p.energy,
    selectedSlot: p.selectedSlot,
    appearance: {
      hairStyle: p.appearance.hairStyle,
      hairColor: p.appearance.hairColor,
      shirtStyle: p.appearance.shirtStyle,
      shirtColor: p.appearance.shirtColor,
      pantsColor: p.appearance.pantsColor,
      shoeColor: p.appearance.shoeColor,
      hasHat: p.appearance.hasHat,
    },
    inventory: Array.from(p.inventory).map((s) => ({ itemId: s.itemId, qty: s.qty })),
  };
}

export function saveFarmToDisk(
  state: FarmRoomState,
  shippingBin: Map<string, number>,
  playerProfiles: Map<string, SavedPlayerProfile>
): void {
  if (!state.roomCode) return;
  try {
    const data = serializeFarm(state, shippingBin, playerProfiles);
    const filePath = getSavePath(state.roomCode);
    const tmpPath = `${filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), "utf-8");
    fs.renameSync(tmpPath, filePath);
  } catch (err) {
    console.error("[SaveManager] Failed to save farm:", err);
  }
}

export function loadFarmFromDisk(roomCode: string): FarmSaveData | null {
  try {
    const filePath = getSavePath(roomCode);
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, "utf-8");
    const parsed = JSON.parse(raw) as FarmSaveData;
    if (parsed && parsed.version === 1) return parsed;
    return null;
  } catch (err) {
    console.error("[SaveManager] Failed to load farm:", err);
    return null;
  }
}

export function hydrateFarmState(
  state: FarmRoomState,
  data: FarmSaveData,
  shippingBin: Map<string, number>,
  playerProfiles: Map<string, SavedPlayerProfile>
): void {
  state.farmName = data.farmName || "Meadowbrook Farm";
  state.day = data.day || 1;
  state.season = data.season || "spring";
  state.year = data.year || 1;
  state.minutesOfDay = data.minutesOfDay || 360;
  state.weather = data.weather || "sunny";
  state.gold = typeof data.gold === "number" ? data.gold : 200;
  state.hayStock = typeof data.hayStock === "number" ? data.hayStock : 6;

  shippingBin.clear();
  let shipTotal = 0;
  for (const [k, v] of Object.entries(data.shippingBin || {})) {
    if (v > 0) {
      shippingBin.set(k, v);
      shipTotal += v;
    }
  }
  state.shippingCount = shipTotal;

  state.tilledTiles.clear();
  for (const t of data.tilledTiles || []) {
    const tile = new TileFarmState();
    tile.tx = t.tx;
    tile.ty = t.ty;
    tile.watered = !!t.watered;
    tile.cropId = t.cropId || "";
    tile.stage = t.stage || 0;
    tile.daysGrown = t.daysGrown || 0;
    tile.regrowing = !!t.regrowing;
    state.tilledTiles.set(`${t.tx},${t.ty}`, tile);
  }

  state.worldObjects.clear();
  for (const o of data.worldObjects || []) {
    const obj = new WorldObjectState();
    obj.id = o.id;
    obj.zone = o.zone;
    obj.kind = o.kind;
    obj.tx = o.tx;
    obj.ty = o.ty;
    obj.hp = o.hp;
    obj.maxHp = o.maxHp;
    obj.variant = o.variant || 0;
    obj.crowsScared = o.crowsScared || 0;
    obj.chestId = o.chestId || "";
    obj.itemId = o.itemId || "";
    state.worldObjects.set(o.id, obj);
  }

  state.chests.clear();
  for (const c of data.chests || []) {
    const chest = new ChestState();
    chest.id = c.id;
    chest.zone = c.zone;
    chest.tx = c.tx;
    chest.ty = c.ty;
    for (let i = 0; i < CHEST_SIZE; i++) {
      const slot = new InventorySlot();
      const saved = c.slots?.[i];
      if (saved && saved.itemId && saved.qty > 0) {
        slot.itemId = saved.itemId;
        slot.qty = saved.qty;
      }
      chest.slots.push(slot);
    }
    state.chests.set(c.id, chest);
  }

  state.animals.clear();
  for (const a of data.animals || []) {
    const ani = new AnimalState();
    ani.id = a.id;
    ani.kind = a.kind;
    ani.name = a.name;
    ani.variant = a.variant || 1;
    ani.x = a.x;
    ani.y = a.y;
    ani.facing = "left";
    ani.anim = "idle";
    ani.pettedToday = !!a.pettedToday;
    ani.fedToday = !!a.fedToday;
    ani.hasProduce = !!a.hasProduce;
    ani.friendship = a.friendship || 0;
    state.animals.set(a.id, ani);
  }

  playerProfiles.clear();
  for (const [pid, prof] of Object.entries(data.playerProfiles || {})) {
    const fixedInv: InventoryItemDTO[] = [];
    for (let i = 0; i < INVENTORY_SIZE; i++) {
      fixedInv.push(prof.inventory?.[i] ?? { itemId: "", qty: 0 });
    }
    playerProfiles.set(pid, { ...prof, inventory: fixedInv });
  }
}
