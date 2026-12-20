import {
  ANIMALS_CATALOG,
  CRAFTING_RECIPES,
  EMOTES,
  formatTime,
  getBakeryStock,
  getGeneralStoreStock,
  getItemDef,
  MAPS,
  MAX_WATER_CAN,
  TOOL_UPGRADES,
  type ChatBroadcast,
  type DaySummaryPayload,
  type MailboxPayload,
  type Season,
  type ShippingBinPayload,
  type ZoneId,
} from "@farm/shared";
import type { NetworkManager } from "../net/NetworkManager.ts";
import { audioManager } from "../audio/AudioManager.ts";
import { renderItemIconHtml, renderUiSpriteHtml, type UiSpriteKind } from "./itemIcon.ts";
import { buildNpcConversation, NPC_PROFILES } from "./npcDialog.ts";
import { getLettersForFarm, markMailRead, type MailLetter } from "./mailboxLetters.ts";

type ActiveModal =
  | { type: "none" }
  | { type: "inventory"; tab: "bag" | "craft" }
  | { type: "dialog"; npcId: string; role: string; name: string; greeting: string; lines: string[]; lineIdx: number }
  | { type: "shop"; npcId: string; role: string; name: string; greeting: string; tab: "buy" | "sell" | "upgrades" }
  | { type: "shipping_bin"; payload: ShippingBinPayload }
  | { type: "mailbox"; letters: MailLetter[]; idx: number }
  | { type: "note"; title: string; text: string; icon: UiSpriteKind }
  | { type: "directory" }
  | { type: "chest"; chestId: string }
  | { type: "day_summary"; payload: DaySummaryPayload }
  | { type: "settings"; tab: "audio" | "controls" | "save" | "credits" };

const WEATHER_META: Record<string, { icon: UiSpriteKind; label: string }> = {
  sunny: { icon: "sunny", label: "Sunny" },
  rain: { icon: "rain", label: "Rain" },
  windy: { icon: "windy", label: "Windy" },
  snow: { icon: "snow", label: "Snow" },
};

const SEASON_META: Record<string, { icon: UiSpriteKind; label: string }> = {
  spring: { icon: "spring", label: "Spring" },
  summer: { icon: "summer", label: "Summer" },
  autumn: { icon: "autumn", label: "Autumn" },
  winter: { icon: "winter", label: "Winter" },
};

export class HudManager {
  private root: HTMLElement;
  private net: NetworkManager;
  private onModalToggle: (open: boolean) => void;

  private hudContainer: HTMLDivElement;
  private topHud: HTMLDivElement;
  private playersBar: HTMLDivElement;
  private contextBar: HTMLDivElement;
  private bottomHud: HTMLDivElement;
  private chatPanel: HTMLDivElement;
  private chatCollapsed = false;
  private chatLog: HTMLDivElement;
  private chatInput: HTMLInputElement;
  private modalHost: HTMLDivElement;
  private toastStack: HTMLDivElement;
  private reconnectBanner: HTMLDivElement;
  private sleepVeil: HTMLDivElement;
  private dawnBanner: HTMLDivElement;
  private sleepTimers: number[] = [];

  private activeModal: ActiveModal = { type: "none" };
  private selectedInvSlot: number | null = null;
  private selectedChestSource: { side: "player" | "chest"; idx: number } | null = null;
  private inGame = false;
  private refreshScheduled = false;
  private lastTopHudKey = "";
  private lastPlayersKey = "";
  private lastBottomHudKey = "";
  private optimisticSlot: number | null = null;
  private optimisticSlotTimer: number | null = null;
  private dialogTypeTimer: number | null = null;
  private dialogPortraitTimer: number | null = null;
  private dialogTypingDone = true;
  private dialogFullText = "";

  constructor(root: HTMLElement, net: NetworkManager, onModalToggle: (open: boolean) => void) {
    this.root = root;
    this.net = net;
    this.onModalToggle = onModalToggle;

    this.hudContainer = document.createElement("div");
    this.hudContainer.className = "hidden";
    this.root.appendChild(this.hudContainer);

    this.topHud = document.createElement("div");
    this.topHud.className = "top-hud";
    this.hudContainer.appendChild(this.topHud);

    this.playersBar = document.createElement("div");
    this.playersBar.className = "players-online-bar";
    this.hudContainer.appendChild(this.playersBar);

    this.contextBar = document.createElement("div");
    this.contextBar.className = "context-prompt-host";
    this.hudContainer.appendChild(this.contextBar);

    this.bottomHud = document.createElement("div");
    this.bottomHud.className = "bottom-hud";
    this.hudContainer.appendChild(this.bottomHud);

    this.chatPanel = document.createElement("div");
    this.chatPanel.className = "chat-panel";
    this.chatPanel.innerHTML = `
      <div class="chat-header-row">
        <button class="pixel-btn small secondary chat-toggle-btn" id="btn-toggle-chat" title="Collapse or expand chat">Chat -</button>
      </div>
      <div class="chat-body" id="chat-body">
        <div class="chat-log"></div>
        <div class="emote-bar">
          ${EMOTES.map((e) => {
            const inner =
              "icon" in e
                ? renderUiSpriteHtml(e.icon as UiSpriteKind, 18)
                : `<span class="emote-badge-txt">${e.badge}</span>`;
            return `<button class="emote-btn" title="${e.text}" data-emote="${e.id}">${inner}</button>`;
          }).join("")}
        </div>
        <div class="chat-input-row">
          <input class="pixel-input" id="chat-input" placeholder="Press Enter to chat..." maxlength="140" style="font-size:11px;padding:5px 7px;" />
          <button class="pixel-btn small" id="chat-send">Send</button>
        </div>
      </div>
    `;
    this.hudContainer.appendChild(this.chatPanel);
    this.chatLog = this.chatPanel.querySelector(".chat-log") as HTMLDivElement;
    this.chatInput = this.chatPanel.querySelector("#chat-input") as HTMLInputElement;

    this.modalHost = document.createElement("div");
    this.root.appendChild(this.modalHost);

    this.toastStack = document.createElement("div");
    this.toastStack.className = "toast-stack";
    this.root.appendChild(this.toastStack);

    this.reconnectBanner = document.createElement("div");
    this.reconnectBanner.className = "reconnect-banner hidden";
    this.root.appendChild(this.reconnectBanner);

    // Native-resolution silky Nightfall & Golden Sunrise transition curtain (immune to Phaser 3x camera zoom!)
    this.sleepVeil = document.createElement("div");
    this.sleepVeil.className = "sleep-veil";
    const starsHtml = Array.from({ length: 28 }, (_, i) => {
      const left = ((i * 37 + 11) % 94) + 3;
      const top = ((i * 53 + 7) % 68) + 4;
      const sz = i % 3 === 0 ? 4 : i % 2 === 0 ? 3 : 2;
      const delay = ((i * 29) % 24) / 10;
      return `<span class="night-star" style="left:${left}%;top:${top}%;width:${sz}px;height:${sz}px;animation-delay:${delay}s;"></span>`;
    }).join("");
    this.sleepVeil.innerHTML = `
      <div class="sleep-stars">${starsHtml}<div class="night-moon"></div></div>
      <div class="sleep-caption" id="sleep-caption"></div>
      <div class="sunrise-glow"></div>
    `;
    this.root.insertBefore(this.sleepVeil, this.modalHost);

    this.dawnBanner = document.createElement("div");
    this.dawnBanner.className = "dawn-banner";
    this.root.appendChild(this.dawnBanner);

    this.bindGlobalKeys();
    this.bindChatAndEmotes();
    this.bindDelegatedHudClicks();
  }

  public setConnectionLost(lost: boolean, onManualReconnect?: () => void): void {
    if (!lost) {
      this.reconnectBanner.classList.add("hidden");
      this.reconnectBanner.innerHTML = "";
      return;
    }
    this.reconnectBanner.classList.remove("hidden");
    this.reconnectBanner.innerHTML = `
      <span>Connection lost — reconnecting to farm...</span>
      <button class="pixel-btn small" id="btn-reconnect-now">Reconnect Now</button>
    `;
    this.reconnectBanner.querySelector("#btn-reconnect-now")?.addEventListener("click", () => {
      onManualReconnect?.();
    });
  }

  public setSessionReplaced(): void {
    this.reconnectBanner.classList.remove("hidden");
    this.reconnectBanner.innerHTML = `
      <span>This farmer was resumed in another tab.</span>
      <button class="pixel-btn small" id="btn-replaced-lobby">Return to Lobby</button>
    `;
    this.reconnectBanner.querySelector("#btn-replaced-lobby")?.addEventListener("click", () => {
      const url = new URL(window.location.href);
      url.searchParams.delete("farm");
      window.location.href = url.toString();
    });
  }

  private selectHotbarSlot(slot: number): void {
    const clean = Math.max(0, Math.min(9, Math.floor(slot)));
    audioManager.playSfx("equip", 0.35);
    this.optimisticSlot = clean;
    if (this.optimisticSlotTimer !== null) window.clearTimeout(this.optimisticSlotTimer);
    this.optimisticSlotTimer = window.setTimeout(() => {
      this.optimisticSlot = null;
      this.optimisticSlotTimer = null;
    }, 600);
    this.net.sendSelectSlot(clean);
    this.lastBottomHudKey = "";
    this.renderHud();
  }

  private bindDelegatedHudClicks(): void {
    // Delegated pointerdown on hotbar: instant selection even while walking/updating state!
    this.bottomHud.addEventListener("pointerdown", (e) => {
      const slotEl = (e.target as HTMLElement | null)?.closest<HTMLElement>("[data-hotbar]");
      if (!slotEl) return;
      e.preventDefault();
      e.stopPropagation();
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      this.selectHotbarSlot(Number(slotEl.dataset.hotbar));
    });

    // Delegated pointerdown on top HUD controls so DOM updates never eat clicks!
    this.topHud.addEventListener("click", (e) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const st = this.net.state;
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      if (target.closest("#btn-open-directory")) {
        this.openDirectory();
      } else if (target.closest("#btn-copy-invite") && st) {
        const shareUrl = `${window.location.origin}${window.location.pathname}?farm=${st.roomCode}`;
        navigator.clipboard?.writeText(shareUrl).catch(() => {});
        audioManager.playSfx("ui_confirm", 0.6);
        this.showToast(`Copied invite link! Code: ${st.roomCode}`, "good");
      } else if (target.closest("#btn-open-bag")) {
        audioManager.playSfx("menu_open", 0.55);
        this.selectedInvSlot = null;
        this.setModal({ type: "inventory", tab: "bag" });
      } else if (target.closest("#btn-open-settings")) {
        audioManager.playSfx("menu_open", 0.55);
        this.setModal({ type: "settings", tab: "audio" });
      } else if (target.closest("#btn-open-help")) {
        audioManager.playSfx("menu_open", 0.55);
        this.setModal({ type: "settings", tab: "controls" });
      }
    });
  }

  public enterGame(): void {
    this.inGame = true;
    this.hudContainer.classList.remove("hidden");
    this.renderHud();
  }

  public showToast(text: string, kind: "info" | "error" | "good" = "info"): void {
    const el = document.createElement("div");
    el.className = `toast-item ${kind}`;
    el.textContent = text;
    this.toastStack.appendChild(el);
    if (kind === "error") audioManager.playSfx("ui_denied", 0.55);
    window.setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity 0.25s ease";
      window.setTimeout(() => el.remove(), 260);
    }, 2800);
  }

  public appendChat(msg: ChatBroadcast): void {
    const line = document.createElement("div");
    line.className = `chat-line${msg.system ? " sys" : ""}`;
    line.textContent = msg.system ? `* ${msg.text}` : `${msg.sender}: ${msg.text}`;
    this.chatLog.appendChild(line);
    while (this.chatLog.children.length > 40) this.chatLog.firstChild?.remove();
    this.chatLog.scrollTop = this.chatLog.scrollHeight;
  }

  public openChest(chestId: string): void {
    audioManager.playSfx("menu_open", 0.65);
    this.selectedChestSource = null;
    this.setModal({ type: "chest", chestId });
  }

  public openShippingBin(payload: ShippingBinPayload): void {
    if (this.activeModal.type !== "shipping_bin") {
      audioManager.playSfx("menu_open", 0.6);
    }
    this.setModal({ type: "shipping_bin", payload });
  }

  public setContextPrompt(prompt: { key: string; label: string } | null): void {
    if (!prompt || this.activeModal.type !== "none") {
      this.contextBar.innerHTML = "";
      return;
    }
    this.contextBar.innerHTML = `
      <div class="context-prompt-pill">
        <span class="context-keycap">${this.esc(prompt.key)}</span>
        <span class="context-label">${this.esc(prompt.label)}</span>
      </div>
    `;
  }

  public openNote(note: { title: string; text: string; icon?: string }): void {
    audioManager.playSfx("ui_hover", 0.5);
    const validIcon = (note.icon as UiSpriteKind) || "sign";
    this.setModal({ type: "note", title: note.title, text: note.text, icon: validIcon });
  }

  public openDirectory(): void {
    audioManager.playSfx("menu_open", 0.55);
    this.setModal({ type: "directory" });
  }

  public openMailbox(payload: MailboxPayload): void {
    audioManager.playSfx("menu_open", 0.6);
    const letters = getLettersForFarm(payload);
    markMailRead(letters.map((l) => l.id));
    window.dispatchEvent(new CustomEvent("meadowbrook:mail-read"));
    this.setModal({ type: "mailbox", letters, idx: 0 });
  }

  public openShop(info: { npcId?: string; role: string; name: string; greeting: string }): void {
    audioManager.playSfx("menu_open", 0.55);
    const st = this.net.state;
    const npcId =
      info.npcId ||
      (info.role === "carpenter"
        ? "npc_lumberjack_jack"
        : info.role === "fisherman"
        ? "npc_fisherman_fin"
        : "npc_farmer_bob");
    const lines = buildNpcConversation(npcId, {
      season: (st?.season as Season) || "spring",
      weather: (st?.weather as "sunny" | "rain" | "windy" | "snow") || "sunny",
      minutesOfDay: st?.minutesOfDay ?? 480,
      farmName: st?.farmName || "Meadowbrook Farm",
    });
    this.setModal({
      type: "dialog",
      npcId,
      role: info.role,
      name: info.name,
      greeting: info.greeting,
      lines,
      lineIdx: 0,
    });
  }

  private openShopDirectly(info: { npcId: string; role: string; name: string; greeting: string }): void {
    audioManager.playSfx("ui_confirm", 0.55);
    const defaultTab = info.role === "carpenter" ? "upgrades" : info.role === "fisherman" ? "sell" : "buy";
    this.setModal({
      type: "shop",
      npcId: info.npcId,
      role: info.role,
      name: info.name,
      greeting: info.greeting,
      tab: defaultTab,
    });
  }

  private clearDialogTimers(): void {
    if (this.dialogTypeTimer !== null) {
      window.clearInterval(this.dialogTypeTimer);
      this.dialogTypeTimer = null;
    }
    if (this.dialogPortraitTimer !== null) {
      window.clearInterval(this.dialogPortraitTimer);
      this.dialogPortraitTimer = null;
    }
  }

  private clearSleepTimers(): void {
    for (const t of this.sleepTimers) window.clearTimeout(t);
    this.sleepTimers = [];
  }

  /** Phase 1: Soft evening twilight dim right as players tuck into bed */
  public beginSleepTuckIn(passedOut = false): void {
    this.clearSleepTimers();
    this.contextBar.innerHTML = "";
    const cap = this.sleepVeil.querySelector("#sleep-caption") as HTMLElement | null;
    if (cap) cap.textContent = passedOut ? "Getting sleepy..." : "Tucking in for the night...";
    this.sleepVeil.classList.remove("phase-night", "phase-sunrise", "phase-clear");
    this.sleepVeil.classList.add("phase-tuck");
  }

  /** Smoothly cancels twilight if a player hops back out of bed before nightfall */
  public cancelSleepTuckIn(): void {
    this.clearSleepTimers();
    this.sleepVeil.classList.remove("phase-tuck", "phase-night", "phase-sunrise");
  }

  /** Phase 2: Deep starry midnight curtain -> calm pause -> smooth Day Summary parchment card */
  public openDaySummary(payload: DaySummaryPayload): void {
    this.clearSleepTimers();
    const cap = this.sleepVeil.querySelector("#sleep-caption") as HTMLElement | null;
    if (cap) {
      cap.textContent = payload.passedOut
        ? "Past 2:00 AM — you drifted home drowsy..."
        : "Resting soundly until morning...";
    }
    this.sleepVeil.classList.remove("phase-sunrise", "phase-clear");
    this.sleepVeil.classList.add("phase-tuck", "phase-night");

    // Hold peacefully on the starry night sky so the day's end feels unhurried before revealing earnings!
    const revealTimer = window.setTimeout(() => {
      if (cap) cap.textContent = "";
      this.setModal({ type: "day_summary", payload });
    }, 1450);
    this.sleepTimers.push(revealTimer);
  }

  /** Phase 3: Warm golden dawn crossfade -> crisp sunlit morning room + cozy Dawn Banner */
  public closeDaySummary(info?: { day: number; season: string; year: number; weather: string }): void {
    this.clearSleepTimers();
    if (this.activeModal.type === "day_summary") {
      this.setModal({ type: "none" });
    }
    const cap = this.sleepVeil.querySelector("#sleep-caption") as HTMLElement | null;
    if (cap) cap.textContent = "";

    // Shift smoothly from starry midnight -> warm peach/gold sunrise glow -> clear daylight!
    this.sleepVeil.classList.remove("phase-tuck", "phase-night");
    this.sleepVeil.classList.add("phase-sunrise");

    const fadeOutTimer = window.setTimeout(() => {
      this.sleepVeil.classList.add("phase-clear");
    }, 520);
    const cleanupTimer = window.setTimeout(() => {
      this.sleepVeil.classList.remove("phase-sunrise", "phase-clear");
    }, 1750);
    this.sleepTimers.push(fadeOutTimer, cleanupTimer);

    // Cozy non-blocking Stardew Morning Dawn Banner
    if (info) {
      const seasonInfo = SEASON_META[info.season] || SEASON_META.spring;
      const weatherInfo = WEATHER_META[info.weather] || WEATHER_META.sunny;
      const weatherPhrase =
        info.weather === "rain"
          ? "Gentle Rain"
          : info.weather === "snow"
          ? "Snowy Morning"
          : info.weather === "windy"
          ? "Breezy Morning"
          : "Sunny Morning";
      this.dawnBanner.innerHTML = `
        <div class="pixel-panel dawn-banner-card">
          <div class="dawn-banner-title hud-inline">${renderUiSpriteHtml(seasonInfo.icon, 18)} <span>${seasonInfo.label} · Day ${info.day}, Year ${info.year}</span></div>
          <div class="dawn-banner-sub hud-inline">${renderUiSpriteHtml(weatherInfo.icon, 14)} <span>${weatherPhrase} · 6:00 AM</span></div>
        </div>
      `;
      const showBannerTimer = window.setTimeout(() => {
        this.dawnBanner.classList.add("visible");
      }, 650);
      const hideBannerTimer = window.setTimeout(() => {
        this.dawnBanner.classList.remove("visible");
      }, 3300);
      this.sleepTimers.push(showBannerTimer, hideBannerTimer);
    }
  }

  public openCredits(): void {
    this.setModal({ type: "settings", tab: "credits" });
  }

  public downloadExportedSave(data: unknown): void {
    const code = this.net.state?.roomCode || "farm";
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `meadowbrook-${code}-save.json`;
    a.click();
    URL.revokeObjectURL(url);
    this.showToast("Exported farm save file!", "good");
  }

  public scheduleRefresh(): void {
    if (!this.inGame || this.refreshScheduled) return;
    this.refreshScheduled = true;
    requestAnimationFrame(() => {
      this.refreshScheduled = false;
      this.renderHud();
      if (
        this.activeModal.type === "inventory" ||
        this.activeModal.type === "chest" ||
        this.activeModal.type === "shop" ||
        this.activeModal.type === "shipping_bin"
      ) {
        this.renderModal();
      }
    });
  }

  private setModal(m: ActiveModal): void {
    this.clearDialogTimers();
    this.activeModal = m;
    const isBottomCard = m.type === "dialog" || m.type === "note";
    this.bottomHud.classList.toggle("hidden", isBottomCard);
    this.chatPanel.classList.toggle("hidden", isBottomCard);
    if (m.type !== "none") this.contextBar.innerHTML = "";
    this.onModalToggle(m.type !== "none");
    this.renderModal();
  }

  private bindGlobalKeys(): void {
    window.addEventListener("keydown", (e) => {
      if (!this.inGame) {
        if (e.key === "Escape" && this.activeModal.type !== "none") {
          this.setModal({ type: "none" });
        }
        return;
      }

      const focusedInput =
        document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA";
      if (e.key === "Escape" || e.code === "Escape") {
        if (focusedInput) {
          (document.activeElement as HTMLElement).blur();
        } else if (this.activeModal.type !== "none" && this.activeModal.type !== "day_summary") {
          audioManager.playSfx("menu_close", 0.55);
          this.setModal({ type: "none" });
        } else if (this.activeModal.type === "none") {
          audioManager.playSfx("menu_open", 0.55);
          this.setModal({ type: "settings", tab: "audio" });
        }
        return;
      }

      if ((e.key === "Enter" || e.code === "Enter" || e.code === "NumpadEnter") && this.activeModal.type === "none") {
        if (document.activeElement === this.chatInput) {
          this.sendChatMessage();
          this.chatInput.blur();
        } else if (!focusedInput) {
          e.preventDefault();
          if (this.chatCollapsed) this.setChatCollapsed(false);
          this.chatInput.focus();
        }
        return;
      }

      if (focusedInput) return;

      const isSpace = e.code === "Space" || e.key === " ";
      const isKeyF = e.code === "KeyF" || e.key.toLowerCase() === "f";
      const isKeyM = e.code === "KeyM" || e.key.toLowerCase() === "m";
      const isKeyE = e.code === "KeyE" || e.key.toLowerCase() === "e";
      const isKeyC = e.code === "KeyC" || e.key.toLowerCase() === "c";
      const isKeyH = e.key === "?" || e.code === "KeyH" || e.key.toLowerCase() === "h";

      if (this.activeModal.type === "note" && (isSpace || isKeyF || e.key === "Enter")) {
        e.preventDefault();
        audioManager.playSfx("menu_close", 0.45);
        this.setModal({ type: "none" });
        return;
      }

      if (this.activeModal.type === "dialog" && (isSpace || isKeyF)) {
        e.preventDefault();
        this.advanceOrRevealDialog();
        return;
      }

      if (isKeyM) {
        if (this.activeModal.type === "directory") {
          audioManager.playSfx("menu_close", 0.55);
          this.setModal({ type: "none" });
        } else if (this.activeModal.type === "none") {
          this.openDirectory();
        }
        return;
      }

      if (isKeyE) {
        if (this.activeModal.type === "inventory") {
          audioManager.playSfx("menu_close", 0.55);
          this.setModal({ type: "none" });
        } else if (this.activeModal.type === "none") {
          audioManager.playSfx("menu_open", 0.55);
          this.selectedInvSlot = null;
          this.setModal({ type: "inventory", tab: "bag" });
        }
        return;
      }

      if (isKeyC && this.activeModal.type === "none") {
        audioManager.playSfx("menu_open", 0.55);
        this.setModal({ type: "inventory", tab: "craft" });
        return;
      }

      if (isKeyH) {
        if (this.activeModal.type === "none") {
          this.setModal({ type: "settings", tab: "controls" });
        }
        return;
      }

      // Hotbar keys 1..9, 0 (match physical e.code + Numpad + e.key so IME/non-Latin layouts NEVER freeze selection!)
      if (this.activeModal.type === "none") {
        let slotPick = -1;
        if (e.code.startsWith("Digit") && e.code.length === 6) {
          const d = Number(e.code[5]);
          if (!Number.isNaN(d)) slotPick = d === 0 ? 9 : d - 1;
        } else if (e.code.startsWith("Numpad") && e.code.length === 7) {
          const d = Number(e.code[6]);
          if (!Number.isNaN(d)) slotPick = d === 0 ? 9 : d - 1;
        } else if (e.key >= "1" && e.key <= "9") {
          slotPick = Number(e.key) - 1;
        } else if (e.key === "0") {
          slotPick = 9;
        }
        if (slotPick >= 0 && slotPick <= 9) {
          this.selectHotbarSlot(slotPick);
        }
      }
    });

    window.addEventListener(
      "wheel",
      (e) => {
        if (!this.inGame || this.activeModal.type !== "none") return;
        const lp = this.net.localPlayer;
        if (!lp) return;
        const cur = this.optimisticSlot ?? lp.selectedSlot ?? 0;
        const next = (cur + (e.deltaY > 0 ? 1 : -1) + 10) % 10;
        this.selectHotbarSlot(next);
      },
      { passive: true }
    );
  }

  private setChatCollapsed(collapsed: boolean): void {
    this.chatCollapsed = collapsed;
    const body = this.chatPanel.querySelector("#chat-body") as HTMLElement | null;
    const btn = this.chatPanel.querySelector("#btn-toggle-chat") as HTMLButtonElement | null;
    if (body) body.classList.toggle("hidden", collapsed);
    if (btn) btn.textContent = collapsed ? "Chat +" : "Chat -";
  }

  private bindChatAndEmotes(): void {
    this.chatPanel.querySelector("#btn-toggle-chat")?.addEventListener("click", (e) => {
      (e.currentTarget as HTMLElement).blur();
      audioManager.playSfx("ui_hover", 0.45);
      this.setChatCollapsed(!this.chatCollapsed);
    });
    this.chatPanel.querySelector("#chat-send")?.addEventListener("click", (e) => {
      (e.currentTarget as HTMLElement).blur();
      this.sendChatMessage();
      this.chatInput.blur();
    });
    this.chatPanel.querySelectorAll<HTMLButtonElement>("[data-emote]").forEach((btn) => {
      btn.addEventListener("click", () => {
        btn.blur();
        audioManager.playSfx("cozy_emote", 0.6);
        this.net.sendEmote(btn.dataset.emote || "love");
      });
    });
  }

  private sendChatMessage(): void {
    const text = this.chatInput.value.trim();
    if (!text) return;
    this.net.sendChat(text);
    this.chatInput.value = "";
  }

  // ==================== MAIN HUD RENDERING ====================

  private renderHud(): void {
    const st = this.net.state;
    const lp = this.net.localPlayer;
    if (!st || !lp) return;

    const zoneName = MAPS[lp.zone as ZoneId]?.name || lp.zone;
    const seasonInfo = SEASON_META[st.season] || SEASON_META.spring;
    const weatherInfo = WEATHER_META[st.weather] || WEATHER_META.sunny;

    const topKey = `${st.season}|${st.day}|${st.year}|${st.weather}|${st.minutesOfDay}|${st.gold}|${zoneName}|${st.roomCode}`;
    if (topKey !== this.lastTopHudKey) {
      this.lastTopHudKey = topKey;
      this.topHud.innerHTML = `
        <div class="hud-cluster">
          <div class="pixel-panel hud-pill">
            <span class="hud-inline">${renderUiSpriteHtml(seasonInfo.icon, 16)} ${seasonInfo.label} · Day ${st.day}, Y${st.year}</span>
            <span class="hud-sep">|</span>
            <span class="hud-inline">${renderUiSpriteHtml(weatherInfo.icon, 16)} ${formatTime(st.minutesOfDay)}</span>
          </div>
          <div class="pixel-panel hud-pill gold-pill">
            ${renderUiSpriteHtml("gold", 16)} <span>${st.gold}g</span>
          </div>
          <div class="pixel-panel hud-pill room-pill" id="btn-open-directory" title="Click or press M for Valley Directory">
            ${renderUiSpriteHtml("sign", 16)} <span>${zoneName}</span> <span class="hud-key-hint">(M)</span>
          </div>
        </div>
        <div class="hud-cluster">
          <div class="pixel-panel hud-pill room-pill" id="btn-copy-invite" title="Click to copy invite link">
            <span>Code: <strong>${st.roomCode}</strong></span>
          </div>
          <button class="pixel-btn small hud-btn-inline" id="btn-open-bag">${renderUiSpriteHtml("chest", 15)} <span>Bag (E)</span></button>
          <button class="pixel-btn small secondary" id="btn-open-settings" title="Settings & Save">Menu</button>
          <button class="pixel-btn small secondary" id="btn-open-help" title="Controls">?</button>
        </div>
      `;
    }

    // Online players list (only rewrite when zone/name/bed status changes!)
    const chips: string[] = [];
    const playersSig: string[] = [];
    st.players?.forEach((p: any) => {
      playersSig.push(`${p.name}:${p.zone}:${p.inBed ? 1 : 0}`);
      const zSprite: UiSpriteKind =
        p.zone === "farm"
          ? "carrot"
          : p.zone === "farmhouse" || p.zone === "village_study"
          ? "chest"
          : p.zone === "beach" || p.zone === "fin_cabin"
          ? "fish"
          : p.zone === "jack_forge"
          ? "pickaxe"
          : "apple";
      const sleepTxt = p.inBed ? ` <span style="color:#9ed0ff;">Zzz</span>` : "";
      chips.push(`<div class="player-chip">${renderUiSpriteHtml(zSprite, 14)} <span>${this.esc(p.name)}${sleepTxt}</span></div>`);
    });
    const playersKey = playersSig.join("|");
    if (playersKey !== this.lastPlayersKey) {
      this.lastPlayersKey = playersKey;
      this.playersBar.innerHTML = chips.join("");
    }

    // Hotbar & energy (clear optimistic override once server catches up!)
    const serverSelected = lp.selectedSlot ?? 0;
    if (this.optimisticSlot !== null && serverSelected === this.optimisticSlot) {
      this.optimisticSlot = null;
    }
    const selected = this.optimisticSlot ?? serverSelected;
    const hotbarSig: string[] = [
      String(selected),
      String(lp.toolTier ?? 0),
      String(lp.waterCharges ?? 0),
      String(lp.energy ?? 100),
      String(lp.maxEnergy ?? 100),
      String(st.sleepingCount ?? 0),
      String(st.totalPlayers ?? 0),
    ];
    for (let i = 0; i < 10; i++) {
      const s = lp.inventory?.[i];
      hotbarSig.push(`${s?.itemId || ""}:${s?.qty || 0}`);
    }
    const bottomKey = hotbarSig.join("|");
    if (bottomKey === this.lastBottomHudKey) return;
    this.lastBottomHudKey = bottomKey;

    const heldSlot = lp.inventory?.[selected];
    const heldDef = heldSlot?.itemId ? getItemDef(heldSlot.itemId) : undefined;
    const tierNames = ["", "Copper ", "Iron ", "Gold "];
    const heldLabel = heldDef
      ? `${heldDef.category === "tool" ? tierNames[lp.toolTier || 0] : ""}${heldDef.name}${
          heldDef.toolKind === "watering_can"
            ? ` (${lp.waterCharges}/${MAX_WATER_CAN})`
            : heldDef.edibleEnergy
            ? ` (+${heldDef.edibleEnergy} EN · Click/F to Eat)`
            : ""
        }`
      : "Empty Hands";

    const slotsHtml: string[] = [];
    for (let i = 0; i < 10; i++) {
      const s = lp.inventory?.[i];
      const itemId = s?.itemId || "";
      const qty = s?.qty || 0;
      const def = itemId ? getItemDef(itemId) : undefined;
      const isWaterCan = def?.toolKind === "watering_can";
      const waterPct = Math.round(((lp.waterCharges ?? 0) / MAX_WATER_CAN) * 100);
      slotsHtml.push(`
        <div class="inv-slot ${i === selected ? "selected" : ""}" data-hotbar="${i}" title="${def ? this.esc(def.name) : "Empty"}">
          <span class="slot-num">${i === 9 ? 0 : i + 1}</span>
          ${itemId ? renderItemIconHtml(itemId, 32) : ""}
          ${qty > 1 ? `<span class="slot-qty">${qty}</span>` : ""}
          ${isWaterCan ? `<div class="water-bar"><div class="water-bar-fill" style="width:${waterPct}%"></div></div>` : ""}
        </div>
      `);
    }

    const energyPct = Math.max(0, Math.min(100, Math.round(((lp.energy ?? 100) / (lp.maxEnergy || 100)) * 100)));
    const lowEnergy = (lp.energy ?? 100) <= 20;
    const sleepBannerHtml =
      st.sleepingCount > 0
        ? `<div class="sleep-banner">Zzz ${st.sleepingCount}/${st.totalPlayers} sleeping in bed...</div>`
        : "";
    const heldPillHtml = heldDef
      ? `<div class="held-item-name">${this.esc(heldLabel)}</div>`
      : "";

    this.bottomHud.innerHTML = `
      ${sleepBannerHtml}
      ${heldPillHtml}
      <div class="hotbar-wrap">
        <div class="pixel-panel hotbar-slots">${slotsHtml.join("")}</div>
        <div class="pixel-panel energy-box ${lowEnergy ? "low-energy" : ""}" title="Energy: ${lp.energy}/${lp.maxEnergy}${lowEnergy ? " (Eat food to refill!)" : ""}">
          <div class="energy-track"><div class="energy-fill" style="height:${energyPct}%"></div></div>
          <span>EN ${lp.energy}</span>
        </div>
      </div>
    `;
  }

  // ==================== MODALS ====================

  private renderModal(): void {
    const m = this.activeModal;
    if (m.type === "none") {
      this.modalHost.innerHTML = "";
      return;
    }

    if (m.type === "inventory") {
      this.renderInventoryModal(m.tab);
    } else if (m.type === "dialog") {
      this.renderNpcDialog(m);
    } else if (m.type === "shop") {
      this.renderShopModal(m);
    } else if (m.type === "shipping_bin") {
      this.renderShippingBinModal(m.payload);
    } else if (m.type === "mailbox") {
      this.renderMailboxModal(m);
    } else if (m.type === "note") {
      this.renderNoteModal(m);
    } else if (m.type === "directory") {
      this.renderDirectoryModal();
    } else if (m.type === "chest") {
      this.renderChestModal(m.chestId);
    } else if (m.type === "day_summary") {
      this.renderDaySummaryModal(m.payload);
    } else if (m.type === "settings") {
      this.renderSettingsModal(m.tab);
    }
  }

  private renderInventoryModal(tab: "bag" | "craft"): void {
    const lp = this.net.localPlayer;
    if (!lp) return;

    const countOf = (id: string): number => {
      let total = 0;
      for (let i = 0; i < 36; i++) {
        if (lp.inventory?.[i]?.itemId === id) total += lp.inventory[i].qty;
      }
      return total;
    };

    let bodyHtml = "";
    if (tab === "bag") {
      const cells: string[] = [];
      for (let i = 0; i < 36; i++) {
        const s = lp.inventory?.[i];
        const itemId = s?.itemId || "";
        const qty = s?.qty || 0;
        const def = itemId ? getItemDef(itemId) : undefined;
        cells.push(`
          <div class="inv-slot ${this.selectedInvSlot === i ? "selected" : ""}" data-inv="${i}" title="${
            def ? this.esc(`${def.name}: ${def.description}`) : "Empty Slot"
          }">
            ${i < 10 ? `<span class="slot-num">${i === 9 ? 0 : i + 1}</span>` : ""}
            ${itemId ? renderItemIconHtml(itemId, 32) : ""}
            ${qty > 1 ? `<span class="slot-qty">${qty}</span>` : ""}
          </div>
        `);
      }
      const selSlot = this.selectedInvSlot !== null ? lp.inventory?.[this.selectedInvSlot] : null;
      const selDef = selSlot?.itemId ? getItemDef(selSlot.itemId) : undefined;
      const selBar = selDef
        ? `
          <div class="list-row" style="margin-bottom:10px;background:#fbf0d6;">
            <div class="list-row-left">
              ${renderItemIconHtml(selDef.id, 28)}
              <div>
                <div class="list-row-title">${this.esc(selDef.name)} ${selSlot.qty > 1 ? `x${selSlot.qty}` : ""}</div>
                <div class="list-row-sub">${this.esc(selDef.description)}${selDef.sellPrice > 0 ? ` · ${selDef.sellPrice}g` : ""}</div>
              </div>
            </div>
            ${
              selDef.edibleEnergy && selDef.edibleEnergy > 0
                ? `<button class="pixel-btn small green" id="btn-inv-eat">Eat (+${selDef.edibleEnergy} EN)</button>`
                : ""
            }
          </div>
        `
        : "";

      bodyHtml = `
        <p style="font-size:11px;color:#5c3e26;margin:0 0 8px;">
          Click two slots to move/stack · Right-click to split · Select food to Eat (+EN). Top row = Hotbar.
        </p>
        ${selBar}
        <div class="inv-grid">${cells.join("")}</div>
      `;
    } else {
      const rows = CRAFTING_RECIPES.map((r) => {
        const canCraft = r.ingredients.every((ing) => countOf(ing.itemId) >= ing.qty);
        const ingText = r.ingredients
          .map((ing) => {
            const name = getItemDef(ing.itemId)?.name || ing.itemId;
            const have = countOf(ing.itemId);
            return `<span style="color:${have >= ing.qty ? "#2b6b21" : "#a82d20"}">${name} ${have}/${ing.qty}</span>`;
          })
          .join(" · ");
        return `
          <div class="list-row">
            <div class="list-row-left">
              ${renderItemIconHtml(r.outputItemId, 32)}
              <div>
                <div class="list-row-title">${this.esc(r.name)}</div>
                <div class="list-row-sub">${this.esc(r.description)}</div>
                <div class="list-row-sub">${ingText}</div>
              </div>
            </div>
            <button class="pixel-btn small green" data-craft="${r.id}" ${canCraft ? "" : "disabled"}>Craft</button>
          </div>
        `;
      }).join("");
      bodyHtml = `<div class="recipe-list">${rows}</div>`;
    }

    this.modalHost.innerHTML = `
      <div class="modal-backdrop" id="modal-bg">
        <div class="pixel-panel modal-box">
          <div class="modal-header">
            <h2 class="hud-inline">${renderUiSpriteHtml("chest", 20)} <span>Backpack &amp; Crafting</span></h2>
            <button class="pixel-btn small secondary" id="modal-close">X</button>
          </div>
          <div class="modal-tabs">
            <button class="pixel-btn small ${tab === "bag" ? "green" : "secondary"}" id="tab-bag">Inventory (36)</button>
            <button class="pixel-btn small ${tab === "craft" ? "green" : "secondary"}" id="tab-craft">Crafting (${CRAFTING_RECIPES.length})</button>
          </div>
          <div class="modal-body">${bodyHtml}</div>
        </div>
      </div>
    `;

    this.bindModalClose();
    this.modalHost.querySelector("#tab-bag")?.addEventListener("click", () =>
      this.setModal({ type: "inventory", tab: "bag" })
    );
    this.modalHost.querySelector("#tab-craft")?.addEventListener("click", () =>
      this.setModal({ type: "inventory", tab: "craft" })
    );

    this.modalHost.querySelectorAll<HTMLElement>("[data-inv]").forEach((el) => {
      const idx = Number(el.dataset.inv);
      el.addEventListener("click", () => {
        if (this.selectedInvSlot === null) {
          if (lp.inventory?.[idx]?.itemId) {
            this.selectedInvSlot = idx;
            audioManager.playSfx("ui_hover", 0.5);
            this.renderModal();
          }
        } else if (this.selectedInvSlot === idx) {
          this.selectedInvSlot = null;
          this.renderModal();
        } else {
          this.net.sendInvMove(this.selectedInvSlot, idx);
          audioManager.playSfx("equip", 0.5);
          this.selectedInvSlot = null;
        }
      });
      el.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        this.net.sendInvSplit(idx);
        audioManager.playSfx("equip", 0.45);
      });
    });

    this.modalHost.querySelectorAll<HTMLButtonElement>("[data-craft]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.net.sendCraft(btn.dataset.craft!);
      });
    });

    this.modalHost.querySelector("#btn-inv-eat")?.addEventListener("click", () => {
      if (this.selectedInvSlot !== null) {
        this.net.sendEatItem(this.selectedInvSlot);
      }
    });
  }

  private renderShippingBinModal(payload: ShippingBinPayload): void {
    const lp = this.net.localPlayer;
    if (!lp) return;

    const queuedHtml =
      payload.lines.length > 0
        ? payload.lines
            .map(
              (l) => `
            <div class="list-row">
              <div class="list-row-left">
                ${renderItemIconHtml(l.itemId, 28)}
                <div>
                  <div class="list-row-title">${this.esc(l.name)} x${l.qty}</div>
                  <div class="list-row-sub">${l.unitPrice}g each · Subtotal ${l.totalGold}g</div>
                </div>
              </div>
              <div style="display:flex;gap:4px;">
                <button class="pixel-btn small secondary" data-unship="${l.itemId}:1">Take 1</button>
                ${l.qty > 1 ? `<button class="pixel-btn small secondary" data-unship="${l.itemId}:${l.qty}">All</button>` : ""}
              </div>
            </div>
          `
            )
            .join("")
        : `<p style="font-size:11px;color:#5c3e26;margin:4px 0 8px;">Bin is empty. Drop crops, forageables, fish, or farm goods below to sell overnight!</p>`;

    const bagRows: string[] = [];
    for (let i = 0; i < 36; i++) {
      const s = lp.inventory?.[i];
      if (!s?.itemId || s.qty <= 0) continue;
      const def = getItemDef(s.itemId);
      if (!def || def.sellPrice <= 0 || def.category === "tool") continue;
      bagRows.push(`
        <div class="list-row">
          <div class="list-row-left">
            ${renderItemIconHtml(s.itemId, 28)}
            <div>
              <div class="list-row-title">${this.esc(def.name)} x${s.qty}</div>
              <div class="list-row-sub">${def.sellPrice}g each${def.edibleEnergy ? ` · +${def.edibleEnergy} EN` : ""}</div>
            </div>
          </div>
          <div style="display:flex;gap:4px;">
            <button class="pixel-btn small" data-ship="${i}:1">Ship 1</button>
            ${s.qty > 1 ? `<button class="pixel-btn small green" data-ship="${i}:${s.qty}">All (${def.sellPrice * s.qty}g)</button>` : ""}
          </div>
        </div>
      `);
    }

    this.modalHost.innerHTML = `
      <div class="modal-backdrop" id="modal-bg">
        <div class="pixel-panel modal-box">
          <div class="modal-header">
            <h2 class="hud-inline">${renderUiSpriteHtml("gold_chest", 20)} <span>Shipping Bin</span> · ${renderUiSpriteHtml("gold", 16)} <span>+${payload.totalGold}g tonight</span></h2>
            <button class="pixel-btn small secondary" id="modal-close">X</button>
          </div>
          <div class="modal-body">
            <h3 style="margin:0 0 6px;font-size:12px;">Queued for Overnight Sale</h3>
            <div class="shop-list" style="margin-bottom:14px;">${queuedHtml}</div>
            <h3 style="margin:0 0 6px;font-size:12px;">Drop from Backpack</h3>
            <div class="shop-list">${bagRows.length > 0 ? bagRows.join("") : `<p style="font-size:11px;color:#5c3e26;">No sellable items in your backpack.</p>`}</div>
          </div>
        </div>
      </div>
    `;

    this.bindModalClose();
    this.modalHost.querySelectorAll<HTMLButtonElement>("[data-ship]").forEach((b) => {
      b.addEventListener("click", () => {
        const [idx, qty] = b.dataset.ship!.split(":");
        audioManager.playSfx("equip", 0.55);
        this.net.sendShipItem(Number(idx), Number(qty));
      });
    });
    this.modalHost.querySelectorAll<HTMLButtonElement>("[data-unship]").forEach((b) => {
      b.addEventListener("click", () => {
        const [itemId, qty] = b.dataset.unship!.split(":");
        audioManager.playSfx("ui_hover", 0.55);
        this.net.sendUnshipItem(itemId, Number(qty));
      });
    });
  }

  private renderMailboxModal(m: Extract<ActiveModal, { type: "mailbox" }>): void {
    const letter = m.letters[m.idx] || m.letters[0];
    if (!letter) {
      this.setModal({ type: "none" });
      return;
    }

    this.modalHost.innerHTML = `
      <div class="modal-backdrop" id="modal-bg">
        <div class="pixel-panel modal-box" style="max-width:480px;">
          <div class="modal-header">
            <h2 class="hud-inline">${renderUiSpriteHtml(letter.icon, 18)} <span>${this.esc(letter.subject)}</span></h2>
            <button class="pixel-btn small secondary" id="modal-close">X</button>
          </div>
          <div class="modal-body">
            <div class="mail-paper">
              <p style="margin:0 0 12px;font-size:12px;line-height:1.75;color:#2c1a0e;">${this.esc(letter.body)}</p>
              <div style="text-align:right;font-size:11px;color:#5c3e26;font-weight:bold;">${this.esc(letter.signOff)}</div>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;margin-top:12px;">
              <span style="font-size:10px;color:#5c3e26;">Letter ${m.idx + 1} of ${m.letters.length}</span>
              <div style="display:flex;gap:6px;">
                ${m.letters.length > 1 ? `<button class="pixel-btn small secondary" id="btn-mail-prev">&lt; Prev</button>` : ""}
                ${m.letters.length > 1 ? `<button class="pixel-btn small secondary" id="btn-mail-next">Next &gt;</button>` : ""}
                <button class="pixel-btn small green" id="btn-mail-done">Close</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    this.bindModalClose();
    this.modalHost.querySelector("#btn-mail-done")?.addEventListener("click", () => {
      audioManager.playSfx("menu_close", 0.5);
      this.setModal({ type: "none" });
    });
    this.modalHost.querySelector("#btn-mail-prev")?.addEventListener("click", () => {
      audioManager.playSfx("ui_hover", 0.45);
      this.setModal({ ...m, idx: (m.idx - 1 + m.letters.length) % m.letters.length });
    });
    this.modalHost.querySelector("#btn-mail-next")?.addEventListener("click", () => {
      audioManager.playSfx("ui_hover", 0.45);
      this.setModal({ ...m, idx: (m.idx + 1) % m.letters.length });
    });
  }

  private renderNoteModal(m: Extract<ActiveModal, { type: "note" }>): void {
    this.modalHost.innerHTML = `
      <div class="dialog-backdrop" id="modal-bg">
        <div class="pixel-panel note-card" id="note-card-box">
          <div class="note-card-header">
            <span class="hud-inline">${renderUiSpriteHtml(m.icon, 18)} <strong>${this.esc(m.title)}</strong></span>
            <span class="note-card-hint">Space / Click</span>
          </div>
          <p class="note-card-text">${this.esc(m.text)}</p>
        </div>
      </div>
    `;
    const close = () => {
      audioManager.playSfx("menu_close", 0.45);
      this.setModal({ type: "none" });
    };
    this.modalHost.querySelector("#modal-bg")?.addEventListener("click", close);
    this.modalHost.querySelector("#note-card-box")?.addEventListener("click", close);
  }

  private renderDirectoryModal(): void {
    const st = this.net.state;
    const lp = this.net.localPlayer;
    if (!st || !lp) return;

    const playersByZone = new Map<string, string[]>();
    st.players?.forEach((p: any) => {
      const list = playersByZone.get(p.zone) || [];
      list.push(p.name);
      playersByZone.set(p.zone, list);
    });

    const entries: Array<{ zone: ZoneId; title: string; where: string; desc: string; icon: UiSpriteKind }> = [
      { zone: "farm", title: "Meadowbrook Farm", where: "Home Valley", desc: "Crop fields, Coop/Barn pasture, Shipping Bin, Mailbox, Farm Bell & Pondside Beehive.", icon: "carrot" },
      { zone: "farmhouse", title: "Farmhouse Interior", where: "Farm North", desc: "Spacious Kitchen, Hearth & Starter Chest + partitioned East Co-op Bedroom Wing (4 beds).", icon: "chest" },
      { zone: "town", title: "Blossom Town", where: "East of Farm", desc: "Multi-level Fountain Square, river stone bridge & 4 enterable shops and cottages.", icon: "apple" },
      { zone: "bob_shop", title: "Bob's General Store", where: "Town Upper Terrace", desc: "Farmer Bob's Seed & Supply Shop + connected East Family Parlor (playable Piano).", icon: "seed" },
      { zone: "jack_forge", title: "Jack's Forge & Ranch", where: "West Blossom Town", desc: "Blacksmith Jack's Tool Upgrades & Farm Animals + Carpenter Study & Bedroom.", icon: "pickaxe" },
      { zone: "chloe_cottage", title: "Chloe's Bakery", where: "Town East Bridge", desc: "Chef Chloe's homemade energy meals (+45 to +90 EN) & cozy cafe parlor.", icon: "apple" },
      { zone: "village_study", title: "Blossom Library", where: "SW Blossom Town", desc: "Reading Hall with Valley Guides, Grandfather Clock & Music Conservatory.", icon: "sign" },
      { zone: "beach", title: "Sunny Cove Beach", where: "South of Farm", desc: "Wooden ocean fishing pier, washed-up Sea Crystals & coastal cove.", icon: "fish" },
      { zone: "fin_cabin", title: "Fin's Tackle Cabin", where: "East Beach Shore", desc: "Fisherman Fin's Fish Market (+10% bonus on all fish!) & Captain's Quarters.", icon: "fish" },
    ];

    const rowsHtml = entries
      .map((e) => {
        const isHere = lp.zone === e.zone;
        const people = playersByZone.get(e.zone) || [];
        const peopleHtml =
          people.length > 0
            ? `<div class="dir-players">${people.map((n) => `<span class="dir-player-tag">${this.esc(n)}</span>`).join("")}</div>`
            : "";
        return `
          <div class="list-row ${isHere ? "dir-here" : ""}">
            <div class="list-row-left">
              ${renderUiSpriteHtml(e.icon, 22)}
              <div>
                <div class="list-row-title">${this.esc(e.title)} ${isHere ? `<span class="dir-here-badge">Here</span>` : ""}</div>
                <div class="list-row-sub"><strong>${this.esc(e.where)}</strong> · ${this.esc(e.desc)}</div>
                ${peopleHtml}
              </div>
            </div>
          </div>
        `;
      })
      .join("");

    this.modalHost.innerHTML = `
      <div class="modal-backdrop" id="modal-bg">
        <div class="pixel-panel modal-box" style="max-width:580px;">
          <div class="modal-header">
            <h2 class="hud-inline">${renderUiSpriteHtml("sign", 18)} <span>Meadowbrook Valley Directory</span></h2>
            <button class="pixel-btn small secondary" id="modal-close">X</button>
          </div>
          <div class="modal-body">
            <p style="margin:0 0 10px;font-size:11px;color:#5c3e26;">Walk up to any building door and press <strong>F</strong>, click the door, or walk in to visit villagers indoors.</p>
            <div class="shop-list">${rowsHtml}</div>
          </div>
        </div>
      </div>
    `;
    this.bindModalClose();
  }

  private advanceOrRevealDialog(): void {
    const m = this.activeModal;
    if (m.type !== "dialog") return;
    const textEl = this.modalHost.querySelector("#npc-dialog-text") as HTMLElement | null;
    if (!this.dialogTypingDone && textEl) {
      if (this.dialogTypeTimer !== null) {
        window.clearInterval(this.dialogTypeTimer);
        this.dialogTypeTimer = null;
      }
      textEl.textContent = this.dialogFullText;
      this.dialogTypingDone = true;
      return;
    }
    audioManager.playSfx("ui_hover", 0.45);
    const nextIdx = (m.lineIdx + 1) % m.lines.length;
    this.setModal({ ...m, lineIdx: nextIdx });
  }

  private renderNpcDialog(m: Extract<ActiveModal, { type: "dialog" }>): void {
    const profile = NPC_PROFILES[m.npcId] || NPC_PROFILES.npc_farmer_bob;
    const line = m.lines[m.lineIdx] || m.greeting;
    this.dialogFullText = line;
    this.dialogTypingDone = false;

    this.modalHost.innerHTML = `
      <div class="dialog-backdrop" id="modal-bg">
        <div class="pixel-panel stardew-dialog">
          <div class="dialog-portrait-col">
            <div class="dialog-portrait-frame" style="background:${profile.portraitBg};">
              <canvas class="dialog-portrait-canvas" id="npc-portrait-canvas" width="64" height="64"></canvas>
            </div>
            <div class="dialog-npc-name">${this.esc(m.name)}</div>
            <div class="dialog-npc-role">${this.esc(profile.roleTitle)}</div>
          </div>
          <div class="dialog-content-col">
            <div class="dialog-speech-box" id="dialog-speech-box" title="Click or press Space to continue">
              <p class="dialog-speech-text" id="npc-dialog-text"></p>
              <span class="dialog-page-hint">${m.lineIdx + 1}/${m.lines.length}</span>
            </div>
            <div class="dialog-actions">
              <button class="pixel-btn small secondary" id="btn-dialog-chat">Chat</button>
              <button class="pixel-btn small green hud-btn-inline" id="btn-dialog-shop">${renderUiSpriteHtml(profile.shopIcon, 15)} <span>${this.esc(profile.shopButtonLabel)}</span></button>
              <button class="pixel-btn small secondary" id="modal-close">Bye</button>
            </div>
          </div>
        </div>
      </div>
    `;

    // Animate villager pixel portrait cleanly (row 0 idle-down frames 0..5)
    const canvas = this.modalHost.querySelector("#npc-portrait-canvas") as HTMLCanvasElement | null;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) {
      const img = new Image();
      img.src = profile.spritePath;
      let frame = 0;
      const draw = () => {
        if (!img.complete || img.naturalWidth <= 0) return;
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, 64, 64);
        // Crop cleanly around head & upper shoulders of 64x64 sprite frame
        ctx.drawImage(img, frame * 64 + 18, 14, 28, 28, 0, 0, 64, 64);
      };
      img.onload = draw;
      draw();
      this.dialogPortraitTimer = window.setInterval(() => {
        frame = (frame + 1) % 6;
        draw();
      }, 210);
    }

    // Smooth Stardew-style typewriter reveal
    const textEl = this.modalHost.querySelector("#npc-dialog-text") as HTMLElement | null;
    let shown = 0;
    this.dialogTypeTimer = window.setInterval(() => {
      if (!textEl) return;
      shown += 2;
      if (shown >= line.length) {
        textEl.textContent = line;
        this.dialogTypingDone = true;
        if (this.dialogTypeTimer !== null) {
          window.clearInterval(this.dialogTypeTimer);
          this.dialogTypeTimer = null;
        }
      } else {
        textEl.textContent = line.slice(0, shown);
      }
    }, 22);

    this.bindModalClose();
    this.modalHost.querySelector("#dialog-speech-box")?.addEventListener("click", () => {
      this.advanceOrRevealDialog();
    });
    this.modalHost.querySelector("#btn-dialog-chat")?.addEventListener("click", () => {
      this.advanceOrRevealDialog();
    });
    this.modalHost.querySelector("#btn-dialog-shop")?.addEventListener("click", () => {
      this.openShopDirectly({ npcId: m.npcId, role: m.role, name: m.name, greeting: m.greeting });
    });
  }

  private renderShopModal(m: Extract<ActiveModal, { type: "shop" }>): void {
    const st = this.net.state;
    const lp = this.net.localPlayer;
    if (!st || !lp) return;

    const bonusFish = m.role === "fisherman";
    let bodyHtml = "";

    if (m.tab === "buy") {
      const stock = m.role === "bakery" ? getBakeryStock() : getGeneralStoreStock(st.season as Season);
      bodyHtml = `<div class="shop-list">${stock
        .map((offer) => {
          const def = getItemDef(offer.itemId);
          if (!def) return "";
          const can1 = st.gold >= offer.price;
          const can5 = st.gold >= offer.price * 5;
          return `
            <div class="list-row">
              <div class="list-row-left">
                ${renderItemIconHtml(offer.itemId, 32)}
                <div>
                  <div class="list-row-title">${this.esc(def.name)} — <strong>${offer.price}g</strong></div>
                  <div class="list-row-sub">${this.esc(offer.tag)} · ${this.esc(def.description)}</div>
                </div>
              </div>
              <div style="display:flex;gap:4px;">
                <button class="pixel-btn small green" data-buy="${offer.itemId}:1" ${can1 ? "" : "disabled"}>Buy 1</button>
                <button class="pixel-btn small" data-buy="${offer.itemId}:5" ${can5 ? "" : "disabled"}>×5</button>
              </div>
            </div>
          `;
        })
        .join("")}</div>`;
    } else if (m.tab === "sell") {
      const sellables: string[] = [];
      for (let i = 0; i < 36; i++) {
        const s = lp.inventory?.[i];
        if (!s?.itemId || s.qty <= 0) continue;
        const def = getItemDef(s.itemId);
        if (!def || def.sellPrice <= 0 || def.category === "tool") continue;
        const unit = bonusFish && def.category === "fish" ? Math.round(def.sellPrice * 1.1) : def.sellPrice;
        sellables.push(`
          <div class="list-row">
            <div class="list-row-left">
              ${renderItemIconHtml(s.itemId, 32)}
              <div>
                <div class="list-row-title">${this.esc(def.name)} ×${s.qty}</div>
                <div class="list-row-sub">${unit}g each${bonusFish && def.category === "fish" ? " (+10% Fin Bonus!)" : ""}</div>
              </div>
            </div>
            <div style="display:flex;gap:4px;">
              <button class="pixel-btn small" data-sell="${i}:1">Sell 1 (${unit}g)</button>
              ${s.qty > 1 ? `<button class="pixel-btn small green" data-sell="${i}:${s.qty}">All (${unit * s.qty}g)</button>` : ""}
            </div>
          </div>
        `);
      }
      bodyHtml =
        sellables.length > 0
          ? `<div class="shop-list">${sellables.join("")}</div>`
          : `<p style="font-size:12px;color:#5c3e26;">No sellable crops, fish, or farm products in your backpack yet.</p>`;
    } else {
      // Tool Upgrades & Farm Animals (Blacksmith Jack)
      const nextUp = TOOL_UPGRADES.find((u) => u.tier === (lp.toolTier || 0) + 1);
      const countOre = (id: string) => {
        let total = 0;
        for (let i = 0; i < 36; i++) if (lp.inventory?.[i]?.itemId === id) total += lp.inventory[i].qty;
        return total;
      };

      const upgradeHtml = nextUp
        ? (() => {
            const haveOre = countOre(nextUp.oreItemId);
            const oreName = getItemDef(nextUp.oreItemId)?.name || nextUp.oreItemId;
            const can = st.gold >= nextUp.goldCost && haveOre >= nextUp.oreQty;
            return `
              <div class="list-row">
                <div class="list-row-left">
                  ${renderItemIconHtml("tool_hoe", 32)}
                  <div>
                    <div class="list-row-title">Upgrade All Tools -> ${nextUp.name}</div>
                    <div class="list-row-sub">${nextUp.areaLabel}</div>
                    <div class="list-row-sub">Cost: ${nextUp.goldCost}g + ${nextUp.oreQty}× ${oreName} (you have ${haveOre})</div>
                  </div>
                </div>
                <button class="pixel-btn small green" id="btn-upgrade-tool" ${can ? "" : "disabled"}>Upgrade</button>
              </div>
            `;
          })()
        : `<div class="list-row"><strong>Your tools are maxed at Gold Tier!</strong></div>`;

      const animalRows = (["chicken", "cow", "sheep"] as const)
        .map((kind) => {
          const def = ANIMALS_CATALOG[kind];
          const can = st.gold >= def.cost;
          return `
            <div class="list-row">
              <div class="list-row-left">
                ${renderItemIconHtml(def.produceItemId, 32)}
                <div>
                  <div class="list-row-title">Adopt ${def.name} — ${def.cost}g</div>
                  <div class="list-row-sub">Produces ${def.produceName} daily when fed · Lives in ${def.housing} pasture</div>
                </div>
              </div>
              <button class="pixel-btn small green" data-buy-ani="${kind}" ${can ? "" : "disabled"}>Adopt</button>
            </div>
          `;
        })
        .join("");

      bodyHtml = `
        <h3 class="hud-inline" style="margin:0 0 8px;font-size:14px;">${renderUiSpriteHtml("pickaxe", 16)} <span>Tool Upgrades</span></h3>
        <div class="shop-list" style="margin-bottom:14px;">${upgradeHtml}</div>
        <h3 class="hud-inline" style="margin:0 0 8px;font-size:14px;">${renderUiSpriteHtml("egg", 16)} <span>Adopt Farm Animals</span></h3>
        <div class="shop-list">${animalRows}</div>
      `;
    }

    const npcIcon: UiSpriteKind =
      m.role === "carpenter"
        ? "pickaxe"
        : m.role === "fisherman"
        ? "fish"
        : m.role === "bakery"
        ? "apple"
        : "seed";
    const buyTabLabel = m.role === "bakery" ? "Bakery Menu" : "Buy Seeds & Goods";

    this.modalHost.innerHTML = `
      <div class="modal-backdrop" id="modal-bg">
        <div class="pixel-panel modal-box">
          <div class="modal-header">
            <h2 class="hud-inline">${renderUiSpriteHtml(npcIcon, 20)} <span>${this.esc(m.name)}</span> · ${renderUiSpriteHtml("gold", 18)} <span>${st.gold}g</span></h2>
            <div style="display:flex;gap:6px;align-items:center;">
              <button class="pixel-btn small secondary" id="btn-shop-talk">Talk</button>
              <button class="pixel-btn small secondary" id="modal-close">X</button>
            </div>
          </div>
          <div class="modal-tabs">
            ${m.role !== "carpenter" ? `<button class="pixel-btn small ${m.tab === "buy" ? "green" : "secondary"}" data-stab="buy">${buyTabLabel}</button>` : ""}
            <button class="pixel-btn small ${m.tab === "sell" ? "green" : "secondary"}" data-stab="sell">Sell Items${bonusFish ? " (+10% Fish)" : ""}</button>
            ${m.role === "carpenter" ? `<button class="pixel-btn small ${m.tab === "upgrades" ? "green" : "secondary"}" data-stab="upgrades">Upgrades & Animals</button>` : ""}
          </div>
          <div class="modal-body">${bodyHtml}</div>
        </div>
      </div>
    `;

    this.bindModalClose();
    this.modalHost.querySelector("#btn-shop-talk")?.addEventListener("click", () => {
      this.openShop({ npcId: m.npcId, role: m.role, name: m.name, greeting: m.greeting });
    });
    this.modalHost.querySelectorAll<HTMLButtonElement>("[data-stab]").forEach((b) => {
      b.addEventListener("click", () => {
        audioManager.playSfx("ui_hover", 0.5);
        this.setModal({ ...m, tab: b.dataset.stab as "buy" | "sell" | "upgrades" });
      });
    });
    this.modalHost.querySelectorAll<HTMLButtonElement>("[data-buy]").forEach((b) => {
      b.addEventListener("click", () => {
        const [itemId, qty] = b.dataset.buy!.split(":");
        audioManager.playSfx("buy_sell", 0.65);
        this.net.sendShopBuy(itemId, Number(qty));
      });
    });
    this.modalHost.querySelectorAll<HTMLButtonElement>("[data-sell]").forEach((b) => {
      b.addEventListener("click", () => {
        const [slotIdx, qty] = b.dataset.sell!.split(":");
        audioManager.playSfx("buy_sell", 0.65);
        this.net.sendShopSell(Number(slotIdx), Number(qty), bonusFish);
      });
    });
    this.modalHost.querySelector("#btn-upgrade-tool")?.addEventListener("click", () => {
      audioManager.playSfx("levelup", 0.75, 0);
      this.net.sendUpgradeTool();
    });
    this.modalHost.querySelectorAll<HTMLButtonElement>("[data-buy-ani]").forEach((b) => {
      b.addEventListener("click", () => {
        audioManager.playSfx("cozy_pet", 0.7);
        this.net.sendBuyAnimal(b.dataset.buyAni as "chicken" | "cow" | "sheep");
      });
    });
  }

  private renderChestModal(chestId: string): void {
    const chest = this.net.state?.chests?.get(chestId);
    const lp = this.net.localPlayer;
    if (!chest || !lp) {
      this.setModal({ type: "none" });
      return;
    }

    const renderGrid = (slots: any, side: "chest" | "player", count: number) => {
      const out: string[] = [];
      for (let i = 0; i < count; i++) {
        const s = slots?.[i];
        const itemId = s?.itemId || "";
        const qty = s?.qty || 0;
        const sel = this.selectedChestSource?.side === side && this.selectedChestSource.idx === i;
        out.push(`
          <div class="inv-slot ${sel ? "selected" : ""}" data-cs="${side}:${i}" title="${
            itemId ? this.esc(getItemDef(itemId)?.name || itemId) : "Empty"
          }">
            ${itemId ? renderItemIconHtml(itemId, 32) : ""}
            ${qty > 1 ? `<span class="slot-qty">${qty}</span>` : ""}
          </div>
        `);
      }
      return out.join("");
    };

    this.modalHost.innerHTML = `
      <div class="modal-backdrop" id="modal-bg">
        <div class="pixel-panel modal-box">
          <div class="modal-header">
            <h2 class="hud-inline">${renderUiSpriteHtml("chest", 20)} <span>Shared Co-op Chest</span></h2>
            <button class="pixel-btn small secondary" id="modal-close">X</button>
          </div>
          <div class="modal-body">
            <p style="font-size:11px;color:#5c3e26;margin:0 0 8px;">
              Click two slots to move or stack. Shift-click quick-transfers.
            </p>
            <h3 style="margin:0 0 6px;font-size:12px;">Chest Storage (Shared Live)</h3>
            <div class="inv-grid" style="grid-template-columns:repeat(8,46px);margin-bottom:14px;">
              ${renderGrid(chest.slots, "chest", 24)}
            </div>
            <h3 style="margin:0 0 6px;font-size:12px;">Your Backpack</h3>
            <div class="inv-grid">${renderGrid(lp.inventory, "player", 36)}</div>
          </div>
        </div>
      </div>
    `;

    this.bindModalClose();
    this.modalHost.querySelectorAll<HTMLElement>("[data-cs]").forEach((el) => {
      el.addEventListener("click", (ev) => {
        const [side, idxStr] = el.dataset.cs!.split(":") as ["player" | "chest", string];
        const idx = Number(idxStr);
        const srcArr = side === "player" ? lp.inventory : chest.slots;
        const dstSide = side === "player" ? "chest" : "player";
        const dstArr = dstSide === "player" ? lp.inventory : chest.slots;

        if ((ev as MouseEvent).shiftKey && srcArr?.[idx]?.itemId) {
          const dstLen = dstSide === "player" ? 36 : 24;
          // Find matching stack or first empty
          let targetIdx = -1;
          for (let i = 0; i < dstLen; i++) {
            if (dstArr?.[i]?.itemId === srcArr[idx].itemId && dstArr[i].qty < 99) {
              targetIdx = i;
              break;
            }
          }
          if (targetIdx === -1) {
            for (let i = 0; i < dstLen; i++) {
              if (!dstArr?.[i]?.itemId) {
                targetIdx = i;
                break;
              }
            }
          }
          if (targetIdx !== -1) {
            this.net.sendChestTransfer(chestId, side, idx, dstSide, targetIdx);
            audioManager.playSfx("equip", 0.5);
          }
          return;
        }

        if (!this.selectedChestSource) {
          if (srcArr?.[idx]?.itemId) {
            this.selectedChestSource = { side, idx };
            audioManager.playSfx("ui_hover", 0.45);
            this.renderModal();
          }
        } else if (this.selectedChestSource.side === side && this.selectedChestSource.idx === idx) {
          this.selectedChestSource = null;
          this.renderModal();
        } else {
          this.net.sendChestTransfer(chestId, this.selectedChestSource.side, this.selectedChestSource.idx, side, idx);
          audioManager.playSfx("equip", 0.5);
          this.selectedChestSource = null;
        }
      });
    });
  }

  private renderDaySummaryModal(p: DaySummaryPayload): void {
    const linesHtml =
      p.lines.length > 0
        ? p.lines
            .map(
              (l) => `
            <div class="list-row">
              <div class="list-row-left">
                ${renderItemIconHtml(l.itemId, 28)}
                <span>${this.esc(l.name)} ×${l.qty} (${l.unitPrice}g)</span>
              </div>
              <strong>+${l.totalGold}g</strong>
            </div>
          `
            )
            .join("")
        : `<p style="font-size:12px;color:#5c3e26;text-align:center;">No items were placed in the Shipping Bin today.</p>`;

    const nextSeasonInfo = SEASON_META[p.nextSeason] || SEASON_META.spring;
    const nextWeatherInfo = WEATHER_META[p.nextWeather] || WEATHER_META.sunny;

    const eatenDetail =
      p.crowsEatenNames && p.crowsEatenNames.length > 0
        ? ` (${p.crowsEatenNames.join(", ")})`
        : "";

    this.modalHost.innerHTML = `
      <div class="modal-backdrop day-summary-backdrop">
        <div class="pixel-panel modal-box day-summary-box" style="max-width:520px;">
          <div class="modal-header">
            <h2 class="hud-inline">${renderUiSpriteHtml("gold_chest", 20)} <span>End of ${p.completedSeason.toUpperCase()} Day ${p.completedDay}, Y${p.completedYear}</span></h2>
          </div>
          <div class="modal-body">
            ${
              p.passedOut
                ? `<p style="color:#a82d20;font-size:11px;margin:0 0 10px;">Past 2:00 AM! Everyone drifted home tired (65% energy tomorrow).</p>`
                : ""
            }
            ${
              (p.crowsEaten ?? 0) > 0
                ? `<p style="color:#9e3819;background:#fff0e3;border:2px solid #d48957;border-radius:6px;padding:6px 10px;font-size:11px;margin:0 0 10px;">A hungry crow ate <strong>${p.crowsEaten}</strong> unprotected crop${p.crowsEaten === 1 ? "" : "s"}${this.esc(eatenDetail)} overnight! Cut wild weeds for Fiber and craft a Scarecrow to protect an 8-tile radius.</p>`
                : (p.crowsScared ?? 0) > 0
                ? `<p style="color:#2b6630;background:#ecfae8;border:2px solid #7ab86c;border-radius:6px;padding:6px 10px;font-size:11px;margin:0 0 10px;">Your Scarecrow scared away <strong>${p.crowsScared}</strong> hungry crow${p.crowsScared === 1 ? "" : "s"} overnight — all nearby crops stayed safe!</p>`
                : ""
            }
            <div class="shop-list" style="margin-bottom:12px;">${linesHtml}</div>
            <div class="list-row" style="background:#fff3cf;border-color:#d49724;">
              <strong>Total Shipped Earnings</strong>
              <strong style="font-size:16px;color:#7a4b00;" id="tally-earned">+0g</strong>
            </div>
            <p style="font-size:12px;margin:10px 0 14px;text-align:center;line-height:1.8;">
              Tomorrow: <strong class="hud-inline">${renderUiSpriteHtml(nextSeasonInfo.icon, 14)} ${nextSeasonInfo.label} Day ${p.nextDay}</strong> · Forecast: <strong class="hud-inline">${renderUiSpriteHtml(nextWeatherInfo.icon, 14)} ${nextWeatherInfo.label}</strong><br/>
              Shared Treasury: <strong class="hud-inline">${renderUiSpriteHtml("gold", 14)} ${p.newTreasuryGold}g</strong> · <em>Farm Saved!</em>
            </p>
            <button class="pixel-btn green" id="btn-summary-ok" style="width:100%;">Start Next Morning</button>
          </div>
        </div>
      </div>
    `;

    // Animated Stardew-style rolling gold counter!
    const counterEl = this.modalHost.querySelector("#tally-earned") as HTMLElement;
    if (p.totalEarned > 0) {
      let cur = 0;
      const step = Math.max(1, Math.ceil(p.totalEarned / 24));
      const timer = window.setInterval(() => {
        cur = Math.min(p.totalEarned, cur + step);
        counterEl.textContent = `+${cur}g`;
        if (cur >= p.totalEarned) {
          clearInterval(timer);
          audioManager.playSfx("cozy_coin", 0.7);
        }
      }, 32);
    }

    this.modalHost.querySelector("#btn-summary-ok")?.addEventListener("click", (e) => {
      audioManager.playSfx("ui_confirm", 0.7);
      const btn = e.currentTarget as HTMLButtonElement;
      btn.disabled = true;
      btn.textContent = "Waiting for friends...";
      this.net.sendDaySummaryReady();
    });
  }

  private renderSettingsModal(tab: "audio" | "controls" | "save" | "credits"): void {
    const s = audioManager.settings;
    let bodyHtml = "";

    if (tab === "audio") {
      bodyHtml = `
        <div class="shop-list">
          <div class="list-row">
            <span>Master Volume</span>
            <input type="range" id="vol-master" min="0" max="100" value="${Math.round(s.master * 100)}" />
          </div>
          <div class="list-row">
            <span>Music Volume</span>
            <input type="range" id="vol-music" min="0" max="100" value="${Math.round(s.music * 100)}" />
          </div>
          <div class="list-row">
            <span>SFX & Rain Ambience</span>
            <input type="range" id="vol-sfx" min="0" max="100" value="${Math.round(s.sfx * 100)}" />
          </div>
          <div class="list-row">
            <span>Mute All Audio</span>
            <button class="pixel-btn small ${s.muted ? "danger" : "green"}" id="btn-mute-all">${s.muted ? "Muted" : "Sound On"}</button>
          </div>
        </div>
      `;
    } else if (tab === "controls") {
      bodyHtml = `
        <div style="font-size:12px;line-height:1.8;">
          <div><strong>WASD / Arrow Keys</strong> — Walk (hold <strong>Shift</strong> to sprint)</div>
          <div><strong>Left Click / Space</strong> — Use selected Tool, plant Seed, eat Crop, or place Craftable</div>
          <div><strong>Right Click / F</strong> — Open Doors, Talk to Villagers, Harvest, Pet Animals, Ship, Sleep, or Inspect Books &amp; Furniture</div>
          <div><strong>1–9, 0 / Mouse Wheel</strong> — Switch Hotbar slot</div>
          <div><strong>E</strong> — Backpack &amp; Inventory · <strong>C</strong> — Crafting · <strong>M</strong> — Valley Directory</div>
          <div><strong>Enter</strong> — Chat · <strong>Esc</strong> — Close menu</div>
          <hr style="border:1px dashed #9e6238;margin:10px 0;" />
          <div style="color:#5c3e26;">
            <strong>Quick Start Tips:</strong><br/>
            1. Till grass with the <strong>Hoe</strong>, plant <strong>Seeds</strong>, and water with the <strong>Watering Can</strong> (refill at the pond or well).<br/>
            2. Walk <strong>East</strong> to Blossom Town and enter doors for Bob's General Store, Jack's Forge &amp; Ranch, Chloe's Bakery, and Blossom Library.<br/>
            3. Walk <strong>South</strong> to Sunny Cove Beach for Pier Fishing &amp; Fin's Tackle Cabin (+10% fish prices!).<br/>
            4. Press <strong>M</strong> (or click the location name at top) anytime to open the Valley Directory and see where everyone is!
          </div>
        </div>
      `;
    } else if (tab === "save") {
      bodyHtml = `
        <p style="font-size:11px;color:#5c3e26;margin:0 0 12px;">
          Your farm ID is saved permanently on disk (auto-saved every minute and every night). You can switch to another saved farm or export a local <code>.json</code> backup anytime!
        </p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
          <button class="pixel-btn green" id="btn-export-save">Export Farm Save (.json)</button>
          <label class="pixel-btn secondary" style="display:inline-flex;align-items:center;cursor:pointer;">
            Import Farm Save (.json)
            <input type="file" id="inp-import-save" accept=".json" style="display:none;" />
          </label>
        </div>
        <div style="border-top:1px dashed #9e6238;padding-top:10px;">
          <button class="pixel-btn secondary" id="btn-switch-farm">Return to Lobby &amp; Saved Farms</button>
        </div>
      `;
    } else {
      bodyHtml = `
        <div style="font-size:11px;line-height:1.7;">
          <p style="margin-top:0;">All art, music, and sound effects are crafted by human artists:</p>
          <div><strong>Art:</strong> Cute Fantasy RPG (Premium) by <strong>Kenmi</strong> (kenmi-art.itch.io)</div>
          <div><strong>UI & Pixel Font:</strong> Ninja Adventure by <strong>Pixel-Boy & AAA</strong> (CC0)</div>
          <div><strong>Music:</strong> Cozy Tunes by <strong>Pizza Doggy</strong> · cute/cozy music pack 2 &amp; cozy winter music by <strong>1144ghost on itch.io</strong> · Bloom by <strong>Purrple Cat</strong></div>
          <div><strong>Sound Effects:</strong> RPG Essentials SFX by <strong>Leohpaz</strong> · Cozy SFX by <strong>Pizza Doggy</strong></div>
          <div><strong>Rain Ambience:</strong> Ylmir &amp; alxl on OpenGameArt (CC0)</div>
          <div><strong>Engine & Networking:</strong> Phaser 4 &amp; Colyseus (MIT)</div>
        </div>
      `;
    }

    this.modalHost.innerHTML = `
      <div class="modal-backdrop" id="modal-bg">
        <div class="pixel-panel modal-box" style="max-width:560px;">
          <div class="modal-header">
            <h2>Menu &amp; Settings</h2>
            <button class="pixel-btn small secondary" id="modal-close">X</button>
          </div>
          <div class="modal-tabs">
            <button class="pixel-btn small ${tab === "audio" ? "green" : "secondary"}" data-mtab="audio">Audio</button>
            <button class="pixel-btn small ${tab === "controls" ? "green" : "secondary"}" data-mtab="controls">Controls</button>
            ${this.inGame ? `<button class="pixel-btn small ${tab === "save" ? "green" : "secondary"}" data-mtab="save">Save Backup</button>` : ""}
            <button class="pixel-btn small ${tab === "credits" ? "green" : "secondary"}" data-mtab="credits">Credits</button>
          </div>
          <div class="modal-body">${bodyHtml}</div>
        </div>
      </div>
    `;

    this.bindModalClose();
    this.modalHost.querySelectorAll<HTMLButtonElement>("[data-mtab]").forEach((b) => {
      b.addEventListener("click", () => {
        audioManager.playSfx("ui_hover", 0.5);
        this.setModal({ type: "settings", tab: b.dataset.mtab as "audio" | "controls" | "save" | "credits" });
      });
    });

    this.modalHost.querySelector<HTMLInputElement>("#vol-master")?.addEventListener("input", (e) => {
      audioManager.setSettings({ master: Number((e.target as HTMLInputElement).value) / 100 });
    });
    this.modalHost.querySelector<HTMLInputElement>("#vol-music")?.addEventListener("input", (e) => {
      audioManager.setSettings({ music: Number((e.target as HTMLInputElement).value) / 100 });
    });
    this.modalHost.querySelector<HTMLInputElement>("#vol-sfx")?.addEventListener("input", (e) => {
      audioManager.setSettings({ sfx: Number((e.target as HTMLInputElement).value) / 100 });
    });
    this.modalHost.querySelector("#btn-mute-all")?.addEventListener("click", () => {
      audioManager.setSettings({ muted: !audioManager.settings.muted });
      this.renderModal();
    });
    this.modalHost.querySelector("#btn-export-save")?.addEventListener("click", () => {
      this.net.sendExportSave();
    });
    this.modalHost.querySelector("#btn-switch-farm")?.addEventListener("click", async (e) => {
      const btn = e.currentTarget as HTMLButtonElement;
      btn.disabled = true;
      btn.textContent = "Saving & Returning...";
      await this.net.leaveFarm();
      const url = new URL(window.location.href);
      url.searchParams.delete("farm");
      window.location.href = url.toString();
    });
    this.modalHost.querySelector<HTMLInputElement>("#inp-import-save")?.addEventListener("change", async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        this.net.sendImportSave(parsed);
        this.setModal({ type: "none" });
      } catch {
        this.showToast("Could not read save file!", "error");
      }
    });
  }

  private bindModalClose(): void {
    this.modalHost.querySelector("#modal-close")?.addEventListener("click", () => {
      audioManager.playSfx("menu_close", 0.55);
      this.setModal({ type: "none" });
    });
    this.modalHost.querySelector("#modal-bg")?.addEventListener("click", (e) => {
      if (e.target === e.currentTarget) {
        audioManager.playSfx("menu_close", 0.55);
        this.setModal({ type: "none" });
      }
    });
  }

  private esc(s: string): string {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
}
