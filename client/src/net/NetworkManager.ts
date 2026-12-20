import { Client, Callbacks, type Room } from "@colyseus/sdk";
import type {
  Appearance,
  ChatBroadcast,
  DaySummaryPayload,
  EffectBroadcast,
  Facing,
  FishingBiteOffer,
  MailboxPayload,
  ShippingBinPayload,
} from "@farm/shared";

const PLAYER_ID_KEY = "meadowbrook_player_id";
const FARM_PLAYER_IDS_KEY = "meadowbrook_farm_player_ids";
const PROFILE_KEY = "meadowbrook_profile";

export interface SavedLocalProfile {
  name: string;
  appearance: Appearance;
  lastRoomCode?: string;
}

export interface FarmFarmerSummaryDTO {
  playerId: string;
  name: string;
  toolTier: number;
  itemCount: number;
  appearance: Appearance;
  online: boolean;
}

export interface FarmSummaryDTO {
  roomCode: string;
  farmName: string;
  day: number;
  season: string;
  year: number;
  gold: number;
  savedAt: number;
  playerNames: string[];
  live: boolean;
  playerCount: number;
}

export function generatePlayerId(): string {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function isGuestTabMode(): boolean {
  try {
    return new URLSearchParams(window.location.search).get("guest") === "1";
  } catch {
    return false;
  }
}

export function getOrCreatePlayerId(): string {
  // Optional ?guest=1 query param keeps an isolated sessionStorage identity for 2-tab local co-op testing.
  if (isGuestTabMode()) {
    let sid = sessionStorage.getItem(PLAYER_ID_KEY);
    if (!sid) {
      sid = generatePlayerId();
      sessionStorage.setItem(PLAYER_ID_KEY, sid);
    }
    return sid;
  }
  // Persistent identity in localStorage so closing tabs or restarting the browser always resumes your farmer!
  try {
    let id = localStorage.getItem(PLAYER_ID_KEY);
    if (!id) {
      id = sessionStorage.getItem(PLAYER_ID_KEY) || generatePlayerId();
      localStorage.setItem(PLAYER_ID_KEY, id);
    }
    return id;
  } catch {
    let sid = sessionStorage.getItem(PLAYER_ID_KEY);
    if (!sid) {
      sid = generatePlayerId();
      sessionStorage.setItem(PLAYER_ID_KEY, sid);
    }
    return sid;
  }
}

export function getRememberedPlayerIdForFarm(roomCode: string): string | null {
  if (isGuestTabMode()) return sessionStorage.getItem(PLAYER_ID_KEY);
  const clean = roomCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!clean) return null;
  try {
    const raw = localStorage.getItem(FARM_PLAYER_IDS_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, string>;
    return typeof map[clean] === "string" && map[clean].length > 0 ? map[clean] : null;
  } catch {
    return null;
  }
}

export function rememberPlayerIdForFarm(roomCode: string, playerId: string): void {
  if (!playerId) return;
  if (isGuestTabMode()) {
    sessionStorage.setItem(PLAYER_ID_KEY, playerId);
    return;
  }
  const clean = roomCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
  try {
    localStorage.setItem(PLAYER_ID_KEY, playerId);
    if (clean) {
      const raw = localStorage.getItem(FARM_PLAYER_IDS_KEY);
      const map: Record<string, string> = raw ? (JSON.parse(raw) as Record<string, string>) : {};
      map[clean] = playerId;
      localStorage.setItem(FARM_PLAYER_IDS_KEY, JSON.stringify(map));
    }
  } catch {
    // ignore storage errors
  }
}

export function loadLocalProfile(): SavedLocalProfile | null {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SavedLocalProfile;
  } catch {
    return null;
  }
}

export function saveLocalProfile(profile: SavedLocalProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage errors
  }
}

export function getServerBaseUrl(): string {
  // In Vite dev (:5173), connect directly to Colyseus (:2567) so WS upgrades always succeed cleanly.
  if (import.meta.env.DEV) {
    return `${window.location.protocol}//${window.location.hostname}:2567`;
  }
  return window.location.origin;
}

export function getWsEndpoint(): string {
  const base = getServerBaseUrl();
  return base.replace(/^http/, "ws");
}

export class NetworkManager {
  private client: Client;
  public room: Room<any> | null = null;
  public callbacks: ReturnType<typeof Callbacks.get<any>> | null = null;

  public onEffect?: (fx: EffectBroadcast) => void;
  public onChat?: (msg: ChatBroadcast) => void;
  public onToast?: (toast: { text: string; kind: "info" | "error" | "good" }) => void;
  public onOpenChest?: (chestId: string) => void;
  public onOpenShop?: (info: { npcId: string; role: string; name: string; greeting: string }) => void;
  public onShippingBinState?: (payload: ShippingBinPayload) => void;
  public onOpenMailbox?: (payload: MailboxPayload) => void;
  public onInspectNote?: (note: { title: string; text: string; icon?: string }) => void;
  public onFishOffer?: (offer: FishingBiteOffer) => void;
  public onDaySummary?: (summary: DaySummaryPayload) => void;
  public onDayStarted?: (info: { day: number; season: string; year: number; weather: string }) => void;
  public onSleepTuckIn?: (info: { passedOut?: boolean }) => void;
  public onSleepCancel?: () => void;
  public onSaveExport?: (data: unknown) => void;
  public onDisconnected?: (code: number) => void;
  public onSessionReplaced?: () => void;
  public onReconnected?: () => void;

  private lastConnectOpts: {
    roomCode: string;
    farmName?: string;
    playerId?: string;
    name: string;
    appearance: Appearance;
    useSavedProfile?: boolean;
    takeOver?: boolean;
  } | null = null;
  private reconnecting = false;
  private intentionalLeave = false;

  public get isConnected(): boolean {
    return !!this.room && !!this.room.connection?.isOpen;
  }

  constructor() {
    this.client = new Client(getWsEndpoint());
  }

  public async checkRoom(code: string): Promise<{ exists: boolean; live: boolean; saved: boolean; roomCode?: string }> {
    const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!clean) return { exists: false, live: false, saved: false };
    const res = await fetch(`${getServerBaseUrl()}/api/rooms/${encodeURIComponent(clean)}`);
    if (!res.ok) return { exists: false, live: false, saved: false };
    return res.json();
  }

  public async listFarms(): Promise<FarmSummaryDTO[]> {
    try {
      const res = await fetch(`${getServerBaseUrl()}/api/farms`);
      if (!res.ok) return [];
      const data = (await res.json()) as { farms?: FarmSummaryDTO[] };
      return Array.isArray(data.farms) ? data.farms : [];
    } catch {
      return [];
    }
  }

  public async deleteFarm(code: string): Promise<{ ok: boolean; error?: string }> {
    try {
      const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
      const res = await fetch(`${getServerBaseUrl()}/api/farms/${encodeURIComponent(clean)}`, {
        method: "DELETE",
      });
      return (await res.json()) as { ok: boolean; error?: string };
    } catch {
      return { ok: false, error: "Could not reach server." };
    }
  }

  public async getFarmFarmers(
    code: string
  ): Promise<{ exists: boolean; roomCode: string; farmName: string; farmers: FarmFarmerSummaryDTO[] }> {
    const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!clean) return { exists: false, roomCode: "", farmName: "", farmers: [] };
    try {
      const res = await fetch(`${getServerBaseUrl()}/api/farms/${encodeURIComponent(clean)}/farmers`);
      if (!res.ok) return { exists: false, roomCode: clean, farmName: "", farmers: [] };
      const data = (await res.json()) as {
        exists?: boolean;
        roomCode?: string;
        farmName?: string;
        farmers?: FarmFarmerSummaryDTO[];
      };
      return {
        exists: !!data.exists,
        roomCode: data.roomCode || clean,
        farmName: data.farmName || "Meadowbrook Farm",
        farmers: Array.isArray(data.farmers) ? data.farmers : [],
      };
    } catch {
      return { exists: false, roomCode: clean, farmName: "", farmers: [] };
    }
  }

  public async hostFarm(opts: {
    farmName: string;
    name: string;
    appearance: Appearance;
    roomCode?: string;
    playerId?: string;
  }): Promise<Room<any>> {
    const code = (opts.roomCode || this.generateLocalCode()).toUpperCase().replace(/[^A-Z0-9]/g, "");
    return this.connectToFarm({
      roomCode: code,
      farmName: opts.farmName,
      playerId: opts.playerId,
      name: opts.name,
      appearance: opts.appearance,
    });
  }

  public async joinFarm(opts: {
    roomCode: string;
    name: string;
    appearance: Appearance;
    playerId?: string;
    useSavedProfile?: boolean;
    takeOver?: boolean;
  }): Promise<Room<any>> {
    const clean = opts.roomCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
    const status = await this.checkRoom(clean);
    if (!status.exists) {
      throw new Error(`No farm found with code "${clean}". Double-check the code or Host a new farm!`);
    }
    return this.connectToFarm({
      roomCode: clean,
      playerId: opts.playerId,
      name: opts.name,
      appearance: opts.appearance,
      useSavedProfile: opts.useSavedProfile,
      takeOver: opts.takeOver,
    });
  }

  public async leaveFarm(): Promise<void> {
    if (!this.room) return;
    const active = this.room;
    this.room = null;
    this.callbacks = null;
    this.intentionalLeave = true;
    try {
      await Promise.race([
        active.leave(true),
        new Promise<void>((resolve) => window.setTimeout(resolve, 600)),
      ]);
    } catch {
      // ignore close errors
    } finally {
      this.intentionalLeave = false;
    }
  }

  public leaveImmediate(): void {
    if (!this.room) return;
    const active = this.room;
    this.room = null;
    this.callbacks = null;
    this.intentionalLeave = true;
    try {
      void active.leave(true);
    } catch {
      // ignore unload errors
    }
  }

  private async connectToFarm(opts: {
    roomCode: string;
    farmName?: string;
    playerId?: string;
    name: string;
    appearance: Appearance;
    useSavedProfile?: boolean;
    takeOver?: boolean;
  }): Promise<Room<any>> {
    if (this.room) {
      await this.leaveFarm();
    }

    const playerId =
      opts.playerId || getRememberedPlayerIdForFarm(opts.roomCode) || getOrCreatePlayerId();
    this.lastConnectOpts = { ...opts, playerId, useSavedProfile: true, takeOver: true };

    const room = await this.client.joinOrCreate("farm", {
      roomCode: opts.roomCode,
      farmName: opts.farmName,
      playerId,
      name: opts.name,
      appearance: opts.appearance,
      useSavedProfile: !!opts.useSavedProfile,
      takeOver: !!opts.takeOver,
    });

    this.bindRoomInstance(room);
    rememberPlayerIdForFarm(opts.roomCode, playerId);

    saveLocalProfile({
      name: opts.name,
      appearance: opts.appearance,
      lastRoomCode: opts.roomCode,
    });

    // Update URL share parameter without reloading
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("farm", opts.roomCode);
      window.history.replaceState({}, "", url.toString());
    } catch {
      // ignore
    }

    return room;
  }

  public async tryReconnect(): Promise<boolean> {
    if (!this.lastConnectOpts || this.reconnecting || this.isConnected) return this.isConnected;
    this.reconnecting = true;
    try {
      // First try instant Colyseus seat resumption if the room is still alive in allowReconnection(60s)!
      const token = this.room?.reconnectionToken;
      if (token) {
        try {
          const resumed = await this.client.reconnect(token);
          this.bindRoomInstance(resumed);
          this.onReconnected?.();
          return true;
        } catch {
          // Server likely restarted or seat expired -> cleanly rejoin saved farm code below!
        }
      }
      await this.connectToFarm(this.lastConnectOpts);
      this.onReconnected?.();
      return true;
    } catch {
      return false;
    } finally {
      this.reconnecting = false;
    }
  }

  private bindRoomInstance(room: Room<any>): void {
    this.room = room;
    this.callbacks = Callbacks.get(room);
    room.onMessage("effect", (fx: EffectBroadcast) => this.onEffect?.(fx));
    room.onMessage("chat", (msg: ChatBroadcast) => this.onChat?.(msg));
    room.onMessage("toast", (t: { text: string; kind: "info" | "error" | "good" }) => this.onToast?.(t));
    room.onMessage("open_chest", (d: { chestId: string }) => this.onOpenChest?.(d.chestId));
    room.onMessage("open_shop", (d: { npcId: string; role: string; name: string; greeting: string }) =>
      this.onOpenShop?.(d)
    );
    room.onMessage("shipping_bin_state", (payload: ShippingBinPayload) => this.onShippingBinState?.(payload));
    room.onMessage("open_mailbox", (payload: MailboxPayload) => this.onOpenMailbox?.(payload));
    room.onMessage("inspect_note", (note: { title: string; text: string; icon?: string }) => this.onInspectNote?.(note));
    room.onMessage("fish_offer", (offer: FishingBiteOffer) => this.onFishOffer?.(offer));
    room.onMessage("day_summary", (summary: DaySummaryPayload) => this.onDaySummary?.(summary));
    room.onMessage("day_started", (info: any) => this.onDayStarted?.(info));
    room.onMessage("sleep_tuck_in", (info: any) => this.onSleepTuckIn?.(info || {}));
    room.onMessage("sleep_cancel", () => this.onSleepCancel?.());
    room.onMessage("save_export", (data: unknown) => this.onSaveExport?.(data));
    room.onLeave((code) => {
      if (this.intentionalLeave) return;
      if (code === 4010) {
        this.room = null;
        this.onSessionReplaced?.();
        return;
      }
      this.onDisconnected?.(code);
    });
  }

  public get sessionId(): string {
    return this.room?.sessionId || "";
  }

  public get state(): any {
    return this.room?.state;
  }

  public get localPlayer(): any {
    if (!this.room?.state?.players) return null;
    return this.room.state.players.get(this.room.sessionId) || null;
  }

  private safeSend(type: string, data?: unknown): void {
    if (!this.isConnected) return;
    try {
      this.room!.send(type, data);
    } catch {
      // ignore transient socket errors while reconnecting
    }
  }

  public sendMove(zone: string, x: number, y: number, facing: Facing, moving: boolean): void {
    this.safeSend("move", { zone, x, y, facing, moving });
  }

  public sendWarp(warpId: string): void {
    this.safeSend("warp", { warpId });
  }

  public sendSelectSlot(slot: number): void {
    this.safeSend("select_slot", { slot });
  }

  public sendUseItem(tx: number, ty: number, facing: Facing): void {
    this.safeSend("use_item", { tx, ty, facing });
  }

  public sendInteract(tx: number, ty: number): void {
    this.safeSend("interact", { tx, ty });
  }

  public sendPickup(dropId: string): void {
    this.safeSend("pickup", { dropId });
  }

  public sendInvMove(from: number, to: number): void {
    this.safeSend("inv_move", { from, to });
  }

  public sendInvSplit(slot: number): void {
    this.safeSend("inv_split", { slot });
  }

  public sendEatItem(slotIdx: number): void {
    this.safeSend("eat_item", { slotIdx });
  }

  public sendShipItem(slotIdx: number, qty?: number): void {
    this.safeSend("ship_item", { slotIdx, qty });
  }

  public sendUnshipItem(itemId: string, qty = 1): void {
    this.safeSend("unship_item", { itemId, qty });
  }

  public sendChestTransfer(
    chestId: string,
    from: "player" | "chest",
    fromIdx: number,
    to: "player" | "chest",
    toIdx: number
  ): void {
    this.safeSend("chest_transfer", { chestId, from, fromIdx, to, toIdx });
  }

  public sendCraft(recipeId: string): void {
    this.safeSend("craft", { recipeId });
  }

  public sendShopBuy(itemId: string, qty = 1): void {
    this.safeSend("shop_buy", { itemId, qty });
  }

  public sendShopSell(slotIndex: number, qty?: number, bonusFish = false): void {
    this.safeSend("shop_sell", { slotIndex, qty, bonusFish });
  }

  public sendUpgradeTool(): void {
    this.safeSend("upgrade_tool", {});
  }

  public sendBuyAnimal(kind: "chicken" | "cow" | "sheep"): void {
    this.safeSend("buy_animal", { kind });
  }

  public sendFishCast(tx: number, ty: number): void {
    this.safeSend("fish_cast", { tx, ty });
  }

  public sendFishResolve(success: boolean): void {
    this.room?.send("fish_resolve", { success });
  }

  public sendBedToggle(): void {
    this.room?.send("bed_toggle", {});
  }

  public sendDaySummaryReady(): void {
    this.room?.send("day_summary_ready", {});
  }

  public sendChat(text: string): void {
    this.room?.send("chat", { text });
  }

  public sendEmote(emote: string): void {
    this.room?.send("emote", { emote });
  }

  public sendExportSave(): void {
    this.room?.send("export_save", {});
  }

  public sendImportSave(data: unknown): void {
    this.room?.send("import_save", data);
  }

  private generateLocalCode(): string {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let out = "";
    for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
  }
}
