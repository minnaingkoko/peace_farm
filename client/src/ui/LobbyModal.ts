import {
  DEFAULT_APPEARANCE,
  HAIR_COLORS,
  HAIR_STYLE_NAMES,
  HAIR_STYLES,
  PANTS_COLORS,
  SHIRT_COLORS,
  SHIRT_STYLES,
  SHOE_COLORS,
  type Appearance,
} from "@farm/shared";
import { getAppearanceLayerPaths } from "../game/assets/playerAssetPaths.ts";
import {
  generatePlayerId,
  getOrCreatePlayerId,
  getRememberedPlayerIdForFarm,
  loadLocalProfile,
  type FarmFarmerSummaryDTO,
  type FarmSummaryDTO,
  type NetworkManager,
} from "../net/NetworkManager.ts";
import { audioManager } from "../audio/AudioManager.ts";
import { renderUiSpriteHtml } from "./itemIcon.ts";

export class LobbyModal {
  private root: HTMLDivElement;
  private previewCanvas!: HTMLCanvasElement;
  private previewAnimTimer: number | null = null;
  private previewFrame = 0;
  private loadedImgs = new Map<string, HTMLImageElement>();

  private appearance: Appearance;
  private playerName: string;
  private mode: "resume" | "host" | "join" = "resume";
  private farms: FarmSummaryDTO[] = [];
  private lastRoomCode = "";
  private errorEl!: HTMLDivElement;
  private farmerPickState: {
    roomCode: string;
    farmName: string;
    farmers: FarmFarmerSummaryDTO[];
    matchedOnline: boolean;
    returnTab: "resume" | "join";
  } | null = null;

  private net: NetworkManager;
  private onJoined: () => void;
  private onShowCredits: () => void;

  constructor(
    hudRoot: HTMLElement,
    net: NetworkManager,
    onJoined: () => void,
    onShowCredits: () => void
  ) {
    this.net = net;
    this.onJoined = onJoined;
    this.onShowCredits = onShowCredits;

    const saved = loadLocalProfile();
    this.appearance = { ...DEFAULT_APPEARANCE, ...(saved?.appearance || {}) };
    this.playerName = saved?.name || "Farmer";
    this.lastRoomCode = saved?.lastRoomCode?.trim().toUpperCase() || "";

    // Auto-select Join tab if invited via ?farm=CODE link; otherwise default to Resume Saved/Active Farms!
    const urlCode = new URLSearchParams(window.location.search).get("farm")?.trim().toUpperCase() || "";
    this.mode = urlCode ? "join" : "resume";

    this.root = document.createElement("div");
    this.root.className = "lobby-backdrop";
    this.render(urlCode || this.lastRoomCode || "");
    hudRoot.appendChild(this.root);

    this.startPreviewLoop();
    void this.loadSavedFarmsList(!urlCode);
  }

  private render(initialCode: string): void {
    this.root.innerHTML = `
      <div class="lobby-logo">
        <h1 class="hud-inline" style="justify-content:center;">${renderUiSpriteHtml("sunflower", 32)} <span>MEADOWBROOK</span></h1>
        <p>Cozy Online Co-op Farming · 2–8 Players</p>
      </div>
      <div class="lobby-grid">
        <div class="pixel-panel lobby-card">
          <h2>Your Farmer</h2>
          <div class="preview-stage">
            <canvas class="preview-canvas" width="64" height="64"></canvas>
          </div>
          <div class="field-group">
            <label>Farmer Name</label>
            <input class="pixel-input" id="lb-name" maxlength="18" value="${this.escapeAttr(this.playerName)}" />
          </div>
          <div class="preset-row">
            <button class="pixel-btn small secondary" id="btn-preset-boy">Boy Style</button>
            <button class="pixel-btn small secondary" id="btn-preset-girl">Girl Style</button>
          </div>
          <div class="custom-row">
            <span class="lbl">Hair Style</span>
            <div class="cycle-ctrl">
              <button class="pixel-btn small secondary" data-cycle="hairStyle:-1">&lt;</button>
              <span class="val" id="val-hairStyle">${HAIR_STYLE_NAMES[this.appearance.hairStyle] || `Style ${this.appearance.hairStyle}`}</span>
              <button class="pixel-btn small secondary" data-cycle="hairStyle:1">&gt;</button>
            </div>
          </div>
          <div class="custom-row">
            <span class="lbl">Hair Color</span>
            <div class="cycle-ctrl">
              <button class="pixel-btn small secondary" data-cycle="hairColor:-1">&lt;</button>
              <span class="val" id="val-hairColor">${this.appearance.hairColor}</span>
              <button class="pixel-btn small secondary" data-cycle="hairColor:1">&gt;</button>
            </div>
          </div>
          <div class="custom-row">
            <span class="lbl">Shirt Style</span>
            <div class="cycle-ctrl">
              <button class="pixel-btn small secondary" data-cycle="shirtStyle:-1">&lt;</button>
              <span class="val" id="val-shirtStyle">${this.appearance.shirtStyle}</span>
              <button class="pixel-btn small secondary" data-cycle="shirtStyle:1">&gt;</button>
            </div>
          </div>
          <div class="custom-row">
            <span class="lbl">Shirt Color</span>
            <div class="cycle-ctrl">
              <button class="pixel-btn small secondary" data-cycle="shirtColor:-1">&lt;</button>
              <span class="val" id="val-shirtColor">${this.appearance.shirtColor}</span>
              <button class="pixel-btn small secondary" data-cycle="shirtColor:1">&gt;</button>
            </div>
          </div>
          <div class="custom-row">
            <span class="lbl">Pants</span>
            <div class="cycle-ctrl">
              <button class="pixel-btn small secondary" data-cycle="pantsColor:-1">&lt;</button>
              <span class="val" id="val-pantsColor">${this.appearance.pantsColor}</span>
              <button class="pixel-btn small secondary" data-cycle="pantsColor:1">&gt;</button>
            </div>
          </div>
          <div class="custom-row">
            <span class="lbl">Straw Hat</span>
            <div class="cycle-ctrl">
              <button class="pixel-btn small secondary" id="btn-toggle-hat">${this.appearance.hasHat ? "On" : "Off"}</button>
            </div>
          </div>
        </div>

        <div class="pixel-panel lobby-card" style="display:flex;flex-direction:column;justify-content:space-between;">
          <div>
            <h2>Play Online Co-op</h2>
            <div class="lobby-tabs">
              <button class="pixel-btn ${this.mode === "resume" ? "active" : "secondary"}" id="tab-resume">Resume</button>
              <button class="pixel-btn ${this.mode === "host" ? "active" : "secondary"}" id="tab-host">Host New</button>
              <button class="pixel-btn ${this.mode === "join" ? "active" : "secondary"}" id="tab-join">Join Code</button>
            </div>

            <div id="pane-resume" class="${this.mode === "resume" ? "" : "hidden"}">
              <div class="saved-farms-head">
                <span>Saved &amp; Active Farms</span>
                <button class="pixel-btn small secondary" id="btn-refresh-farms" style="padding:2px 7px;font-size:9px;">Refresh</button>
              </div>
              <div class="saved-farms-list" id="saved-farms-list">
                <div class="saved-farms-empty">Loading saved farms...</div>
              </div>
              <p style="font-size:9.5px;color:#5c3e26;margin:8px 0 0;line-height:1.45;">
                Every farm ID is saved permanently on disk until you delete it. Click <strong>Resume</strong> to continue right where you left off!
              </p>
            </div>

            <div id="pane-host" class="${this.mode === "host" ? "" : "hidden"}">
              <div class="field-group">
                <label>Farm Name</label>
                <input class="pixel-input" id="lb-farm-name" maxlength="26" value="Meadowbrook Farm" />
              </div>
              <div class="field-group">
                <label>Custom Room Code (optional)</label>
                <input class="pixel-input" id="lb-host-code" maxlength="8" placeholder="Auto-generated (e.g. SUN42K)" />
              </div>
              <button class="pixel-btn green hud-btn-inline" id="btn-host-go" style="width:100%;margin-top:6px;justify-content:center;">
                ${renderUiSpriteHtml("flower", 16)} <span>Create &amp; Host Farm</span>
              </button>
              <p style="font-size:10px;color:#5c3e26;margin:10px 0 0;line-height:1.5;">
                You'll get a 6-letter Room Code &amp; invite link to share with friends. Farm progress saves permanently!
              </p>
            </div>

            <div id="pane-join" class="${this.mode === "join" ? "" : "hidden"}">
              <div class="field-group">
                <label>Farm Room Code</label>
                <input class="pixel-input" id="lb-join-code" maxlength="8" placeholder="e.g. SUN42K" value="${this.escapeAttr(initialCode)}" style="text-transform:uppercase;letter-spacing:2px;" />
              </div>
              <button class="pixel-btn green hud-btn-inline" id="btn-join-go" style="width:100%;margin-top:6px;justify-content:center;">
                ${renderUiSpriteHtml("carrot", 16)} <span>Join Friends' Farm</span>
              </button>
              <p style="font-size:10px;color:#5c3e26;margin:10px 0 0;line-height:1.5;">
                Enter a friend's live room code or a previously saved farm code to jump right in.
              </p>
            </div>

            <div id="pane-farmer-pick" class="hidden"></div>

            <div class="lobby-error hidden" id="lb-error"></div>
          </div>

          <div class="lobby-footer">
            <button class="pixel-btn small secondary" id="btn-credits" style="flex:1;">Credits</button>
            <button class="pixel-btn small secondary" id="btn-mute" style="flex:1;">${audioManager.settings.muted ? "Muted" : "Music On"}</button>
          </div>
        </div>
      </div>
    `;

    this.previewCanvas = this.root.querySelector(".preview-canvas") as HTMLCanvasElement;
    this.errorEl = this.root.querySelector("#lb-error") as HTMLDivElement;

    this.bindEvents();
    this.drawPreview();
  }

  private bindEvents(): void {
    const nameInput = this.root.querySelector("#lb-name") as HTMLInputElement;
    nameInput.addEventListener("input", () => {
      this.playerName = nameInput.value;
    });

    this.root.querySelector("#btn-preset-boy")?.addEventListener("click", () => {
      audioManager.playSfx("ui_confirm", 0.55);
      this.applyPreset({
        hairStyle: 1,
        hairColor: "Brown",
        shirtStyle: "farmer",
        shirtColor: "Blue",
        pantsColor: "Blue",
        shoeColor: "Brown",
        hasHat: true,
      });
    });

    this.root.querySelector("#btn-preset-girl")?.addEventListener("click", () => {
      audioManager.playSfx("ui_confirm", 0.55);
      this.applyPreset({
        hairStyle: 5,
        hairColor: "Ginger",
        shirtStyle: "farmer",
        shirtColor: "Pink",
        pantsColor: "Blue",
        shoeColor: "Brown",
        hasHat: false,
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>("[data-cycle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        audioManager.playSfx("ui_hover", 0.6);
        const [field, dirStr] = btn.dataset.cycle!.split(":");
        const dir = Number(dirStr);
        this.cycleAppearance(field as keyof Appearance, dir);
      });
    });

    this.root.querySelector("#btn-toggle-hat")?.addEventListener("click", (e) => {
      audioManager.playSfx("ui_hover", 0.6);
      this.appearance.hasHat = !this.appearance.hasHat;
      (e.currentTarget as HTMLButtonElement).textContent = this.appearance.hasHat ? "On" : "Off";
      this.drawPreview();
    });

    const tabResume = this.root.querySelector("#tab-resume") as HTMLButtonElement;
    const tabHost = this.root.querySelector("#tab-host") as HTMLButtonElement;
    const tabJoin = this.root.querySelector("#tab-join") as HTMLButtonElement;
    const paneResume = this.root.querySelector("#pane-resume") as HTMLDivElement;
    const paneHost = this.root.querySelector("#pane-host") as HTMLDivElement;
    const paneJoin = this.root.querySelector("#pane-join") as HTMLDivElement;

    const switchTab = (next: "resume" | "host" | "join") => {
      this.mode = next;
      this.farmerPickState = null;
      tabResume.className = `pixel-btn ${next === "resume" ? "active" : "secondary"}`;
      tabHost.className = `pixel-btn ${next === "host" ? "active" : "secondary"}`;
      tabJoin.className = `pixel-btn ${next === "join" ? "active" : "secondary"}`;
      paneResume.classList.toggle("hidden", next !== "resume");
      paneHost.classList.toggle("hidden", next !== "host");
      paneJoin.classList.toggle("hidden", next !== "join");
      this.root.querySelector("#pane-farmer-pick")?.classList.add("hidden");
      this.setError("");
    };

    tabResume.addEventListener("click", () => {
      audioManager.playSfx("ui_confirm", 0.5);
      switchTab("resume");
      void this.loadSavedFarmsList(false);
    });
    tabHost.addEventListener("click", () => {
      audioManager.playSfx("ui_confirm", 0.5);
      switchTab("host");
    });
    tabJoin.addEventListener("click", () => {
      audioManager.playSfx("ui_confirm", 0.5);
      switchTab("join");
    });

    this.root.querySelector("#btn-refresh-farms")?.addEventListener("click", () => {
      audioManager.playSfx("ui_hover", 0.5);
      void this.loadSavedFarmsList(false);
    });

    this.root.querySelector("#btn-host-go")?.addEventListener("click", async () => {
      audioManager.unlock();
      audioManager.playSfx("ui_confirm", 0.7);
      const farmName = (this.root.querySelector("#lb-farm-name") as HTMLInputElement).value.trim() || "Meadowbrook Farm";
      const customCode = (this.root.querySelector("#lb-host-code") as HTMLInputElement).value.trim();
      const name = this.playerName.trim() || "Farmer";
      this.setBusy(true);
      try {
        await this.net.hostFarm({ farmName, name, appearance: this.appearance, roomCode: customCode || undefined });
        this.destroy();
        this.onJoined();
      } catch (err) {
        this.setError(err instanceof Error ? err.message : "Could not connect to server.");
        this.setBusy(false);
      }
    });

    this.root.querySelector("#btn-join-go")?.addEventListener("click", async () => {
      audioManager.unlock();
      audioManager.playSfx("ui_confirm", 0.7);
      const code = (this.root.querySelector("#lb-join-code") as HTMLInputElement).value.trim();
      if (!code) {
        this.setError("Please enter a 6-character Farm Room Code.");
        return;
      }
      await this.beginResumeOrJoin(code, false, "join");
    });

    this.root.querySelector("#btn-credits")?.addEventListener("click", () => {
      audioManager.playSfx("menu_open", 0.6);
      this.onShowCredits();
    });

    this.root.querySelector("#btn-mute")?.addEventListener("click", (e) => {
      audioManager.unlock();
      audioManager.setSettings({ muted: !audioManager.settings.muted });
      (e.currentTarget as HTMLButtonElement).textContent = audioManager.settings.muted ? "Muted" : "Music On";
    });
  }

  private applyPreset(preset: Appearance): void {
    this.appearance = { ...preset };
    (this.root.querySelector("#val-hairStyle") as HTMLElement).textContent =
      HAIR_STYLE_NAMES[this.appearance.hairStyle] || `Style ${this.appearance.hairStyle}`;
    (this.root.querySelector("#val-hairColor") as HTMLElement).textContent = this.appearance.hairColor;
    (this.root.querySelector("#val-shirtStyle") as HTMLElement).textContent = this.appearance.shirtStyle;
    (this.root.querySelector("#val-shirtColor") as HTMLElement).textContent = this.appearance.shirtColor;
    (this.root.querySelector("#val-pantsColor") as HTMLElement).textContent = this.appearance.pantsColor;
    (this.root.querySelector("#btn-toggle-hat") as HTMLElement).textContent = this.appearance.hasHat ? "On" : "Off";
    this.drawPreview();
  }

  private cycleAppearance(field: keyof Appearance, dir: number): void {
    const step = <T>(arr: readonly T[], current: T): T => {
      const idx = arr.indexOf(current);
      return arr[(idx + dir + arr.length) % arr.length];
    };
    if (field === "hairStyle") {
      this.appearance.hairStyle = step(HAIR_STYLES, this.appearance.hairStyle as 1);
      (this.root.querySelector("#val-hairStyle") as HTMLElement).textContent =
        HAIR_STYLE_NAMES[this.appearance.hairStyle] || `Style ${this.appearance.hairStyle}`;
    } else if (field === "hairColor") {
      this.appearance.hairColor = step(HAIR_COLORS, this.appearance.hairColor as "Brown");
      (this.root.querySelector("#val-hairColor") as HTMLElement).textContent = this.appearance.hairColor;
    } else if (field === "shirtStyle") {
      this.appearance.shirtStyle = step(SHIRT_STYLES, this.appearance.shirtStyle as "farmer");
      (this.root.querySelector("#val-shirtStyle") as HTMLElement).textContent = this.appearance.shirtStyle;
    } else if (field === "shirtColor") {
      this.appearance.shirtColor = step(SHIRT_COLORS, this.appearance.shirtColor as "Blue");
      (this.root.querySelector("#val-shirtColor") as HTMLElement).textContent = this.appearance.shirtColor;
    } else if (field === "pantsColor") {
      this.appearance.pantsColor = step(PANTS_COLORS, this.appearance.pantsColor as "Blue");
      (this.root.querySelector("#val-pantsColor") as HTMLElement).textContent = this.appearance.pantsColor;
      this.appearance.shoeColor = step(SHOE_COLORS, this.appearance.shoeColor as "Brown");
    }
    this.drawPreview();
  }

  private async loadSavedFarmsList(fallbackToHostIfEmpty: boolean): Promise<void> {
    const listEl = this.root.querySelector("#saved-farms-list") as HTMLDivElement | null;
    if (!listEl) return;
    this.farms = await this.net.listFarms();

    if (this.farms.length === 0) {
      listEl.innerHTML = `<div class="saved-farms-empty">No saved farms yet. Switch to <strong>Host New</strong> to start your first valley!</div>`;
      if (fallbackToHostIfEmpty && this.mode === "resume") {
        (this.root.querySelector("#tab-host") as HTMLButtonElement | null)?.click();
      }
      return;
    }

    const formatAge = (ts: number) => {
      const mins = Math.max(0, Math.round((Date.now() - ts) / 60000));
      if (mins < 1) return "just now";
      if (mins < 60) return `${mins}m ago`;
      const hrs = Math.round(mins / 60);
      if (hrs < 24) return `${hrs}h ago`;
      return `${Math.round(hrs / 24)}d ago`;
    };

    listEl.innerHTML = this.farms
      .map((f) => {
        const isLast = this.lastRoomCode && f.roomCode === this.lastRoomCode;
        const seasonCap = f.season.charAt(0).toUpperCase() + f.season.slice(1);
        const badge = f.live
          ? `<span class="farm-badge live">LIVE${f.playerCount > 0 ? ` · ${f.playerCount}` : ""}</span>`
          : isLast
          ? `<span class="farm-badge recent">Last Played</span>`
          : `<span class="farm-badge saved">${formatAge(f.savedAt)}</span>`;
        const uniqueNames = Array.from(new Set(f.playerNames)).slice(0, 3);
        const farmersLine =
          uniqueNames.length > 0
            ? `<div class="saved-farm-farmers">
                <span>Farmers: ${this.escapeAttr(uniqueNames.join(", "))}${f.playerNames.length > 3 ? "…" : ""}</span>
                <button type="button" class="link-pick-farmer" data-pick-code="${this.escapeAttr(f.roomCode)}">Pick Farmer</button>
              </div>`
            : "";
        return `
          <div class="saved-farm-row ${isLast ? "is-last" : ""}">
            <div class="saved-farm-info">
              <div class="saved-farm-title">
                <strong>${this.escapeAttr(f.farmName)}</strong>
                <span class="saved-farm-code">${this.escapeAttr(f.roomCode)}</span>
                ${badge}
              </div>
              <div class="saved-farm-meta">
                ${seasonCap} · Day ${f.day}, Y${f.year} · ${f.gold}g
              </div>
              ${farmersLine}
            </div>
            <div class="saved-farm-actions">
              <button class="pixel-btn small green" data-resume-code="${this.escapeAttr(f.roomCode)}">Resume</button>
              ${
                !f.live
                  ? `<button class="pixel-btn small secondary saved-farm-del" data-del-code="${this.escapeAttr(f.roomCode)}" title="Delete saved farm">×</button>`
                  : ""
              }
            </div>
          </div>
        `;
      })
      .join("");

    listEl.querySelectorAll<HTMLButtonElement>("[data-resume-code]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const code = btn.dataset.resumeCode || "";
        if (!code) return;
        audioManager.unlock();
        audioManager.playSfx("ui_confirm", 0.7);
        await this.beginResumeOrJoin(code, false, "resume");
      });
    });

    listEl.querySelectorAll<HTMLButtonElement>("[data-pick-code]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const code = btn.dataset.pickCode || "";
        if (!code) return;
        audioManager.unlock();
        audioManager.playSfx("ui_hover", 0.6);
        await this.beginResumeOrJoin(code, true, "resume");
      });
    });

    listEl.querySelectorAll<HTMLButtonElement>("[data-del-code]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const code = btn.dataset.delCode || "";
        if (!code) return;
        if (btn.dataset.armed !== "1") {
          btn.dataset.armed = "1";
          btn.textContent = "Del?";
          btn.style.background = "#b83b2a";
          btn.style.color = "#fff";
          window.setTimeout(() => {
            if (btn.isConnected && btn.dataset.armed === "1") {
              btn.dataset.armed = "";
              btn.textContent = "×";
              btn.style.background = "";
              btn.style.color = "";
            }
          }, 2800);
          return;
        }
        audioManager.playSfx("ui_decline", 0.55);
        const res = await this.net.deleteFarm(code);
        if (!res.ok && res.error) {
          this.setError(res.error);
        } else {
          void this.loadSavedFarmsList(false);
        }
      });
    });
  }

  private async beginResumeOrJoin(
    rawCode: string,
    forcePicker: boolean,
    returnTab: "resume" | "join"
  ): Promise<void> {
    const code = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!code) return;
    this.setBusy(true);
    try {
      const info = await this.net.getFarmFarmers(code);
      if (!info.exists) {
        this.setError(`No farm found with code "${code}". Double-check the code or Host a new farm!`);
        this.setBusy(false);
        return;
      }

      const preferredId = getRememberedPlayerIdForFarm(code) || getOrCreatePlayerId();
      const matched = info.farmers.find((f) => f.playerId === preferredId);

      // Fast 1-click auto-resume when this browser already matches a saved farmer on this farm!
      // Passing takeOver: true cleanly reclaims your own farmer even if an old tab/socket hasn't finished closing yet.
      if (!forcePicker && matched) {
        await this.net.joinFarm({
          roomCode: code,
          playerId: matched.playerId,
          name: matched.name,
          appearance: matched.appearance,
          useSavedProfile: true,
          takeOver: true,
        });
        this.destroy();
        this.onJoined();
        return;
      }

      // Empty farm with no saved farmers yet -> join directly with left-panel character & persistent ID!
      if (info.farmers.length === 0) {
        const name = this.playerName.trim() || "Farmer";
        await this.net.joinFarm({
          roomCode: code,
          playerId: preferredId,
          name,
          appearance: this.appearance,
        });
        this.destroy();
        this.onJoined();
        return;
      }

      // Otherwise show Stardew-style Saved Farmer Picker so players can reclaim their exact farmer (or create a new one)!
      this.farmerPickState = {
        roomCode: info.roomCode,
        farmName: info.farmName,
        farmers: info.farmers,
        matchedOnline: !!(matched && matched.online),
        returnTab,
      };
      this.setBusy(false);
      this.renderFarmerPicker();
    } catch (err) {
      this.setError(err instanceof Error ? err.message : "Could not connect to farm.");
      this.setBusy(false);
    }
  }

  private renderFarmerPicker(): void {
    const st = this.farmerPickState;
    const pane = this.root.querySelector("#pane-farmer-pick") as HTMLDivElement | null;
    if (!st || !pane) return;

    this.root.querySelector("#pane-resume")?.classList.add("hidden");
    this.root.querySelector("#pane-host")?.classList.add("hidden");
    this.root.querySelector("#pane-join")?.classList.add("hidden");
    pane.classList.remove("hidden");

    const tierNames = ["Basic Tools", "Copper Tools", "Iron Tools", "Gold Tools"];
    const myPreferredId = getRememberedPlayerIdForFarm(st.roomCode) || getOrCreatePlayerId();
    const hint = st.matchedOnline
      ? "Your farmer is open in another tab — click Rejoin to take over here, or join as a New Farmer!"
      : "Pick your saved farmer to keep your backpack, tools, and energy — or join as a New Farmer.";

    pane.innerHTML = `
      <div class="farmer-pick-head">
        <div>
          <div class="farmer-pick-title">Choose Your Farmer</div>
          <div class="farmer-pick-sub">
            ${this.escapeAttr(st.farmName)} <span class="saved-farm-code">${this.escapeAttr(st.roomCode)}</span>
          </div>
        </div>
        <button class="pixel-btn small secondary" id="btn-pick-back" style="padding:3px 8px;font-size:10px;">Back</button>
      </div>
      <p class="farmer-pick-hint">${hint}</p>
      <div class="farmer-pick-list">
        ${st.farmers
          .map((f, idx) => {
            const isMine = f.playerId === myPreferredId;
            return `
          <div class="farmer-pick-row ${f.online && !isMine ? "is-online" : ""}">
            <canvas class="farmer-pick-avatar" data-farmer-idx="${idx}" width="32" height="32"></canvas>
            <div class="farmer-pick-info">
              <div class="farmer-pick-name">${this.escapeAttr(f.name)}</div>
              <div class="farmer-pick-meta">${tierNames[f.toolTier] || "Basic Tools"} · ${f.itemCount} slots</div>
            </div>
            <div class="saved-farm-actions">
              ${
                f.online && !isMine
                  ? `<span class="farm-badge live">In Game</span>`
                  : `<button class="pixel-btn small green" data-claim-idx="${idx}" data-takeover="${f.online ? "1" : "0"}">${f.online ? "Rejoin" : "Continue"}</button>`
              }
            </div>
          </div>
        `;
          })
          .join("")}
      </div>
      <button class="pixel-btn secondary hud-btn-inline" id="btn-join-new-farmer" style="width:100%;margin-top:8px;justify-content:center;font-size:11px;padding:7px 10px;">
        ${renderUiSpriteHtml("flower", 14)} <span>+ Join as New Farmer (${this.escapeAttr(this.playerName.trim() || "Farmer")})</span>
      </button>
    `;

    // Render crisp pixel portraits for each saved farmer on the farm!
    pane.querySelectorAll<HTMLCanvasElement>(".farmer-pick-avatar").forEach((cv) => {
      const idx = Number(cv.dataset.farmerIdx);
      const farmer = st.farmers[idx];
      if (farmer) this.drawFarmerAvatar(cv, farmer.appearance);
    });

    pane.querySelector("#btn-pick-back")?.addEventListener("click", () => {
      audioManager.playSfx("ui_hover", 0.5);
      const ret = st.returnTab;
      this.farmerPickState = null;
      pane.classList.add("hidden");
      this.root.querySelector(`#pane-${ret}`)?.classList.remove("hidden");
      this.setError("");
    });

    pane.querySelectorAll<HTMLButtonElement>("[data-claim-idx]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const idx = Number(btn.dataset.claimIdx);
        const farmer = st.farmers[idx];
        if (!farmer) return;
        audioManager.unlock();
        audioManager.playSfx("ui_confirm", 0.7);
        this.setBusy(true);
        try {
          await this.net.joinFarm({
            roomCode: st.roomCode,
            playerId: farmer.playerId,
            name: farmer.name,
            appearance: farmer.appearance,
            useSavedProfile: true,
            takeOver: btn.dataset.takeover === "1",
          });
          this.destroy();
          this.onJoined();
        } catch (err) {
          this.setError(err instanceof Error ? err.message : "Could not resume farmer.");
          this.setBusy(false);
        }
      });
    });

    pane.querySelector("#btn-join-new-farmer")?.addEventListener("click", async () => {
      audioManager.unlock();
      audioManager.playSfx("ui_confirm", 0.7);
      const name = this.playerName.trim() || "Farmer";
      const freshId = generatePlayerId();
      this.setBusy(true);
      try {
        await this.net.joinFarm({
          roomCode: st.roomCode,
          playerId: freshId,
          name,
          appearance: this.appearance,
          useSavedProfile: false,
        });
        this.destroy();
        this.onJoined();
      } catch (err) {
        this.setError(err instanceof Error ? err.message : "Could not join as new farmer.");
        this.setBusy(false);
      }
    });
  }

  private drawFarmerAvatar(canvas: HTMLCanvasElement, appearance: Appearance): void {
    const draw = () => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, 32, 32);
      const paths = getAppearanceLayerPaths({ ...DEFAULT_APPEARANCE, ...appearance });
      for (const p of paths) {
        const cached = this.loadedImgs.get(p);
        if (cached && cached.complete && cached.naturalWidth > 0) {
          ctx.drawImage(cached, 0, 3 * 64, 64, 64, -16, -13, 64, 64);
        } else if (cached) {
          cached.addEventListener("load", () => draw(), { once: true });
        } else {
          const img = new Image();
          img.src = p;
          img.addEventListener("load", () => draw(), { once: true });
          this.loadedImgs.set(p, img);
        }
      }
    };
    draw();
  }

  private setBusy(busy: boolean): void {
    this.root
      .querySelectorAll<HTMLButtonElement>(
        "#btn-host-go, #btn-join-go, [data-resume-code], [data-pick-code], [data-claim-idx], #btn-join-new-farmer"
      )
      .forEach((b) => {
        b.disabled = busy;
      });
    if (busy) this.setError("");
  }

  private setError(msg: string): void {
    if (!msg) {
      this.errorEl.classList.add("hidden");
      this.errorEl.textContent = "";
    } else {
      this.errorEl.classList.remove("hidden");
      this.errorEl.textContent = msg;
    }
  }

  private startPreviewLoop(): void {
    this.previewAnimTimer = window.setInterval(() => {
      this.previewFrame = (this.previewFrame + 1) % 6;
      this.drawPreview();
    }, 170);
  }

  private loadImageCached(src: string): HTMLImageElement | null {
    const cached = this.loadedImgs.get(src);
    if (cached && cached.complete && cached.naturalWidth > 0) return cached;
    if (!cached) {
      const img = new Image();
      img.src = src;
      img.onload = () => this.drawPreview();
      this.loadedImgs.set(src, img);
    }
    return null;
  }

  private drawPreview(): void {
    const ctx = this.previewCanvas?.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 64, 64);

    // Draw row 3 (Walk Down, 6 frames) at 2x scale inside 64x64 canvas
    const sx = this.previewFrame * 64;
    const sy = 3 * 64;
    const paths = getAppearanceLayerPaths(this.appearance);
    for (const p of paths) {
      const img = this.loadImageCached(p);
      if (img) {
        ctx.drawImage(img, sx, sy, 64, 64, -32, -26, 128, 128);
      }
    }
  }

  private escapeAttr(s: string): string {
    return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  }

  public destroy(): void {
    if (this.previewAnimTimer !== null) clearInterval(this.previewAnimTimer);
    this.root.remove();
  }
}
