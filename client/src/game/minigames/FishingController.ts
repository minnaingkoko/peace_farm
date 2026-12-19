import type { FishingBiteOffer } from "@farm/shared";
import { audioManager } from "../../audio/AudioManager.ts";
import { renderUiSpriteHtml } from "../../ui/itemIcon.ts";

export type FishingPhase = "idle" | "waiting" | "bite" | "reeling";

/**
 * Interactive Stardew-inspired fishing mini-game overlay + state controller.
 */
export class FishingController {
  public phase: FishingPhase = "idle";
  private offer: FishingBiteOffer | null = null;
  private waitTimer: number | null = null;
  private biteTimer: number | null = null;

  // Mini-game physics (0 = bottom, 1 = top)
  private barPos = 0.25;
  private barVel = 0;
  private barSize = 0.3;
  private fishPos = 0.4;
  private fishTarget = 0.5;
  private fishMoveTimer = 0;
  private progress = 0.32;
  private holding = false;

  // DOM overlay element
  private el: HTMLDivElement;
  private barEl: HTMLDivElement;
  private fishEl: HTMLDivElement;
  private progFillEl: HTMLDivElement;
  private titleEl: HTMLDivElement;
  private hintEl: HTMLDivElement;

  private onResolve: (success: boolean) => void;
  private onPhaseChange: (phase: FishingPhase) => void;

  constructor(
    hudRoot: HTMLElement,
    onResolve: (success: boolean) => void,
    onPhaseChange: (phase: FishingPhase) => void
  ) {
    this.onResolve = onResolve;
    this.onPhaseChange = onPhaseChange;

    this.el = document.createElement("div");
    this.el.className = "fishing-overlay hidden";
    this.el.innerHTML = `
      <div class="fishing-card pixel-panel">
        <div class="fishing-title">${renderUiSpriteHtml("rod", 16)} <span>Casting...</span></div>
        <div class="fishing-game-body">
          <div class="fishing-track">
            <div class="fishing-bar"></div>
            <div class="fishing-fish">${renderUiSpriteHtml("fish", 22)}</div>
          </div>
          <div class="fishing-prog-track">
            <div class="fishing-prog-fill"></div>
          </div>
        </div>
        <div class="fishing-hint">Hold CLICK or SPACE to reel</div>
      </div>
    `;
    hudRoot.appendChild(this.el);

    this.titleEl = this.el.querySelector(".fishing-title") as HTMLDivElement;
    this.barEl = this.el.querySelector(".fishing-bar") as HTMLDivElement;
    this.fishEl = this.el.querySelector(".fishing-fish") as HTMLDivElement;
    this.progFillEl = this.el.querySelector(".fishing-prog-fill") as HTMLDivElement;
    this.hintEl = this.el.querySelector(".fishing-hint") as HTMLDivElement;

    window.addEventListener("pointerdown", () => {
      if (this.phase === "bite") {
        this.beginReeling();
      } else if (this.phase === "reeling") {
        this.holding = true;
      }
    });
    window.addEventListener("pointerup", () => {
      this.holding = false;
    });
    window.addEventListener("keydown", (e) => {
      if (e.code === "Space" && this.phase !== "idle") {
        e.preventDefault();
        if (this.phase === "bite") this.beginReeling();
        else if (this.phase === "reeling") this.holding = true;
      } else if (e.code === "Escape" && this.phase !== "idle") {
        this.cancel();
      }
    });
    window.addEventListener("keyup", (e) => {
      if (e.code === "Space") this.holding = false;
    });
  }

  public startWithOffer(offer: FishingBiteOffer): void {
    this.clearTimers();
    this.offer = offer;
    this.phase = "waiting";
    this.onPhaseChange("waiting");
    audioManager.playSfx("swing", 0.7);
    window.setTimeout(() => audioManager.playSfx("splash_big", 0.55), 320);

    this.el.classList.remove("hidden");
    this.el.classList.add("waiting-mode");
    this.titleEl.innerHTML = `${renderUiSpriteHtml("rod", 16)} <span>Waiting...</span>`;
    this.hintEl.textContent = "Wait for bite (ESC cancels)";

    const delay = 1500 + Math.random() * 2400;
    this.waitTimer = window.setTimeout(() => {
      if (this.phase !== "waiting") return;
      this.phase = "bite";
      this.onPhaseChange("bite");
      audioManager.playSfx("hop", 0.9, 0);
      audioManager.playSfx("splash_big", 0.75);
      this.titleEl.innerHTML = `${renderUiSpriteHtml("fish", 16)} <span style="color:#b83324;">HIT! CLICK!</span>`;
      this.hintEl.textContent = "Hook it fast!";

      this.biteTimer = window.setTimeout(() => {
        if (this.phase === "bite") {
          audioManager.playSfx("ui_decline", 0.7);
          this.finish(false);
        }
      }, 1450);
    }, delay);
  }

  private beginReeling(): void {
    if (!this.offer) return;
    this.clearTimers();
    this.phase = "reeling";
    this.onPhaseChange("reeling");
    audioManager.playSfx("ui_confirm", 0.7);

    const diff = Math.max(1, Math.min(5, this.offer.difficulty));
    this.barSize = Math.max(0.22, 0.34 - diff * 0.024);
    this.barPos = 0.25;
    this.barVel = 0;
    this.fishPos = 0.35;
    this.fishTarget = 0.55;
    this.fishMoveTimer = 0.5;
    this.progress = 0.32;
    this.holding = true;

    this.el.classList.remove("waiting-mode");
    this.titleEl.innerHTML = `${renderUiSpriteHtml("fish", 16)} <span>Keep inside bar!</span>`;
    this.hintEl.textContent = "Hold CLICK / SPACE to lift";
  }

  public update(deltaMs: number): void {
    if (this.phase !== "reeling" || !this.offer) return;
    const dt = Math.min(0.05, deltaMs / 1000);
    const diff = this.offer.difficulty;

    // Bar physics
    const accel = this.holding ? 2.8 : -2.35;
    this.barVel += accel * dt;
    this.barVel *= 0.92;
    this.barPos += this.barVel * dt;
    if (this.barPos < 0) {
      this.barPos = 0;
      this.barVel = Math.max(0, -this.barVel * 0.35);
    } else if (this.barPos > 1 - this.barSize) {
      this.barPos = 1 - this.barSize;
      this.barVel = Math.min(0, -this.barVel * 0.25);
    }

    // Fish AI
    this.fishMoveTimer -= dt;
    if (this.fishMoveTimer <= 0) {
      this.fishMoveTimer = Math.max(0.35, 1.35 - diff * 0.2) + Math.random() * 0.65;
      this.fishTarget = 0.08 + Math.random() * 0.84;
    }
    const fishSpeed = 0.45 + diff * 0.22;
    const diffY = this.fishTarget - this.fishPos;
    this.fishPos += Math.sign(diffY) * Math.min(Math.abs(diffY), fishSpeed * dt);

    // Check overlap
    const inside = this.fishPos >= this.barPos - 0.03 && this.fishPos <= this.barPos + this.barSize + 0.03;
    if (inside) {
      this.progress = Math.min(1, this.progress + 0.32 * dt);
      this.barEl.classList.add("catching");
    } else {
      this.progress = Math.max(0, this.progress - 0.2 * dt);
      this.barEl.classList.remove("catching");
    }

    // Update visuals (CSS bottom %)
    this.barEl.style.height = `${this.barSize * 100}%`;
    this.barEl.style.bottom = `${this.barPos * 100}%`;
    this.fishEl.style.bottom = `${this.fishPos * 90}%`;
    this.progFillEl.style.height = `${this.progress * 100}%`;

    if (this.progress >= 1) {
      this.finish(true);
    } else if (this.progress <= 0) {
      audioManager.playSfx("ui_decline", 0.7);
      this.finish(false);
    }
  }

  public cancel(): void {
    if (this.phase === "idle") return;
    this.finish(false);
  }

  private finish(success: boolean): void {
    this.clearTimers();
    this.phase = "idle";
    this.holding = false;
    this.offer = null;
    this.el.classList.add("hidden");
    this.el.classList.remove("waiting-mode");
    this.onPhaseChange("idle");
    this.onResolve(success);
  }

  private clearTimers(): void {
    if (this.waitTimer !== null) clearTimeout(this.waitTimer);
    if (this.biteTimer !== null) clearTimeout(this.biteTimer);
    this.waitTimer = null;
    this.biteTimer = null;
  }
}
