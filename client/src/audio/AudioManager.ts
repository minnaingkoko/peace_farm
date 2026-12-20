import { MAPS, type Season, type Weather, type ZoneId } from "@farm/shared";

const SETTINGS_KEY = "meadowbrook_audio_settings";

export interface AudioSettings {
  master: number; // 0..1
  music: number; // 0..1
  sfx: number; // 0..1
  muted: boolean;
}

const DEFAULT_AUDIO: AudioSettings = {
  master: 0.75,
  music: 0.5,
  sfx: 0.7,
  muted: false,
};

export type SfxName =
  | "ui_hover"
  | "ui_confirm"
  | "ui_decline"
  | "ui_denied"
  | "equip"
  | "buy_sell"
  | "menu_open"
  | "menu_close"
  | "step_grass"
  | "step_stone"
  | "step_wood"
  | "step_water"
  | "swing"
  | "hit"
  | "rock_hit"
  | "dig_earth"
  | "water_pour"
  | "splash_big"
  | "hop"
  | "eat_heal"
  | "use_item"
  | "sleep"
  | "levelup"
  | "slash"
  | "cozy_pop"
  | "cozy_pickup"
  | "cozy_plant"
  | "cozy_pet"
  | "cozy_craft"
  | "cozy_coin"
  | "cozy_emote";

const SFX_FILES: Record<SfxName, string[]> = {
  ui_hover: ["ui_hover.mp3"],
  ui_confirm: ["ui_confirm.mp3"],
  ui_decline: ["ui_decline.mp3"],
  ui_denied: ["ui_denied.mp3"],
  equip: ["equip.mp3"],
  buy_sell: ["buy_sell.mp3"],
  menu_open: ["menu_open.mp3"],
  menu_close: ["menu_close.mp3"],
  step_grass: ["step_grass.mp3"],
  step_stone: ["step_stone.mp3"],
  step_wood: ["step_wood.mp3"],
  step_water: ["step_water.mp3"],
  swing: ["swing.mp3"],
  hit: ["hit.mp3"],
  rock_hit: ["rock_hit.mp3"],
  dig_earth: ["step_grass.mp3"],
  water_pour: ["step_water.mp3"],
  splash_big: ["splash_big.mp3"],
  hop: ["hop.mp3"],
  eat_heal: ["eat_heal.mp3"],
  use_item: ["use_item.mp3"],
  sleep: ["sleep.mp3"],
  levelup: ["levelup.mp3"],
  slash: ["slash.mp3"],
  cozy_pop: ["cozy_milkshake_1.mp3", "cozy_milkshake_2.mp3", "cozy_milkshake_3.mp3"],
  cozy_pickup: ["cozy_milkshake_4.mp3", "cozy_milkshake_5.mp3", "cozy_milkshake_6.mp3"],
  cozy_plant: ["cozy_crumbs_1.mp3", "cozy_crumbs_2.mp3", "cozy_crumbs_3.mp3"],
  cozy_pet: ["cozy_jellybean_1.mp3", "cozy_jellybean_3.mp3", "cozy_jellybean_4.mp3"],
  cozy_craft: ["cozy_jellybean_5.mp3", "cozy_crumbs_5.mp3"],
  cozy_coin: ["cozy_jellybean_2.mp3", "buy_sell.mp3"],
  cozy_emote: ["cozy_jellybean_6.mp3"],
};

export class AudioManager {
  public settings: AudioSettings;
  private ctx: AudioContext | null = null;
  private bufferCache = new Map<string, AudioBuffer>();
  private loadingBuffers = new Map<string, Promise<AudioBuffer | null>>();
  private unlocked = false;

  // Dual pooled streaming HTMLAudioElements for seamless 2s crossfading
  private musicA = new Audio();
  private musicB = new Audio();
  private activeSlot: "A" | "B" = "A";
  private currentTrack = "";
  private desiredTrack = "";
  private fadeTimer: number | null = null;

  // Rain ambience loop
  private rainAudio = new Audio();
  private currentRainMode: "none" | "outdoor" | "indoor" = "none";
  private isRaining = false;

  constructor() {
    this.settings = this.loadSettings();
    this.musicA.loop = true;
    this.musicB.loop = true;
    this.musicA.preload = "auto";
    this.musicB.preload = "auto";
    this.rainAudio.loop = true;
    this.rainAudio.preload = "auto";

    const unlockHandler = () => {
      this.unlock();
    };
    window.addEventListener("pointerdown", unlockHandler, { passive: true });
    window.addEventListener("keydown", unlockHandler, { passive: true });
  }

  private loadSettings(): AudioSettings {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) return { ...DEFAULT_AUDIO, ...JSON.parse(raw) };
    } catch {
      // ignore
    }
    return { ...DEFAULT_AUDIO };
  }

  public saveSettings(): void {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      // ignore
    }
    this.applyVolumes();
  }

  public setSettings(partial: Partial<AudioSettings>): void {
    this.settings = { ...this.settings, ...partial };
    this.saveSettings();
  }

  public unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    if (!this.unlocked) {
      this.unlocked = true;
      if (this.desiredTrack && this.desiredTrack !== this.currentTrack) {
        this.crossfadeTo(this.desiredTrack);
      } else if (this.currentTrack) {
        const active = this.activeSlot === "A" ? this.musicA : this.musicB;
        if (active.paused) active.play().catch(() => {});
      }
      if (this.currentRainMode !== "none" && this.rainAudio.paused) {
        this.rainAudio.play().catch(() => {});
      }
    }
  }

  private getTargetMusicVolume(): number {
    if (this.settings.muted) return 0;
    const duck = this.isRaining ? 0.7 : 1.0;
    return Math.max(0, Math.min(1, this.settings.master * this.settings.music * duck));
  }

  private getTargetRainVolume(): number {
    if (this.settings.muted || this.currentRainMode === "none") return 0;
    const base = this.currentRainMode === "indoor" ? 0.32 : 0.42;
    return Math.max(0, Math.min(1, this.settings.master * this.settings.sfx * base));
  }

  private applyVolumes(): void {
    const active = this.activeSlot === "A" ? this.musicA : this.musicB;
    if (!this.fadeTimer) {
      active.volume = this.getTargetMusicVolume();
    }
    this.rainAudio.volume = this.getTargetRainVolume();
  }

  /** Smoothly lowers music volume toward silence (e.g., peaceful bedtime tuck-in) */
  public fadeOutMusic(durationMs = 1200): void {
    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
    const active = this.activeSlot === "A" ? this.musicA : this.musicB;
    const startVol = active.volume;
    if (startVol <= 0.005) return;
    const steps = Math.max(8, Math.round(durationMs / 60));
    let step = 0;
    this.fadeTimer = window.setInterval(() => {
      step++;
      const t = Math.min(1, step / steps);
      active.volume = Math.max(0, startVol * (1 - t));
      if (t >= 1) {
        if (this.fadeTimer !== null) {
          window.clearInterval(this.fadeTimer);
          this.fadeTimer = null;
        }
      }
    }, 60);
  }

  /** Gently swells active music track back up to target volume (e.g., morning sunrise wake-up) */
  public restoreMusicVolume(durationMs = 1200): void {
    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
    const active = this.activeSlot === "A" ? this.musicA : this.musicB;
    const startVol = active.volume;
    const targetVol = this.getTargetMusicVolume();
    if (Math.abs(targetVol - startVol) <= 0.01) {
      active.volume = targetVol;
      return;
    }
    const steps = Math.max(8, Math.round(durationMs / 60));
    let step = 0;
    this.fadeTimer = window.setInterval(() => {
      step++;
      const t = Math.min(1, step / steps);
      active.volume = Math.max(0, Math.min(1, startVol + (targetVol - startVol) * t));
      if (t >= 1) {
        if (this.fadeTimer !== null) {
          window.clearInterval(this.fadeTimer);
          this.fadeTimer = null;
        }
      }
    }, 60);
  }

  public pickTrackForContext(
    mode: "title" | "world",
    zone: ZoneId = "farm",
    season: Season = "spring",
    minutesOfDay = 480,
    weather: Weather = "sunny"
  ): string {
    const isIndoor = !!MAPS[zone]?.isIndoor;
    if (mode === "title") return "cozy_gentle_breeze.m4a";
    if (weather === "rain" && !isIndoor) return "bloom_wishing_well.m4a";
    if (minutesOfDay >= 21 * 60) return "bloom_lullaby.m4a";
    if (minutesOfDay >= 18 * 60 && !isIndoor) return "cozy_evening_harmony.m4a";

    if (isIndoor) {
      if (zone === "farmhouse") {
        return season === "winter" ? "winter_cabin_comfort.m4a" : "bloom_flourish.m4a";
      }
      if (zone === "fin_cabin") return "cozy_beach_sea.m4a";
      return "bloom_bloom.m4a";
    }
    if (zone === "beach") {
      return "cozy_beach_sea.m4a";
    }
    const isAfternoon = minutesOfDay >= 13 * 60;
    if (zone === "town") {
      if (season === "spring") return "cozy_wildflowers_river.m4a";
      if (season === "summer") return "cozy_ducks_pond.m4a";
      if (season === "autumn") return "ghost_track_7.m4a";
      return "winter_into_the_snow.m4a";
    }
    // Farm outdoor
    if (season === "spring") return isAfternoon ? "ghost_track_1.m4a" : "cozy_chickens_meadow.m4a";
    if (season === "summer") return isAfternoon ? "ghost_track_4.m4a" : "cozy_sunlight_leaves.m4a";
    if (season === "autumn") return isAfternoon ? "cozy_wind_trees.m4a" : "cozy_golden_gleam.m4a";
    return isAfternoon ? "winter_frozen_lakes.m4a" : "winter_snow_song.m4a";
  }

  public updateAmbience(
    mode: "title" | "world",
    zone: ZoneId = "farm",
    season: Season = "spring",
    minutesOfDay = 480,
    weather: Weather = "sunny"
  ): void {
    const track = this.pickTrackForContext(mode, zone, season, minutesOfDay, weather);
    this.desiredTrack = track;

    const isIndoor = !!MAPS[zone]?.isIndoor;
    const rainMode: "none" | "outdoor" | "indoor" =
      mode === "world" && weather === "rain" ? (isIndoor ? "indoor" : "outdoor") : "none";
    this.isRaining = rainMode !== "none";
    this.setRainMode(rainMode);

    if (this.unlocked && track !== this.currentTrack) {
      this.crossfadeTo(track);
    } else {
      this.applyVolumes();
    }
  }

  private setRainMode(mode: "none" | "outdoor" | "indoor"): void {
    if (mode === this.currentRainMode) {
      this.rainAudio.volume = this.getTargetRainVolume();
      return;
    }
    this.currentRainMode = mode;
    if (mode === "none") {
      this.rainAudio.pause();
      this.rainAudio.currentTime = 0;
      return;
    }
    const file = mode === "indoor" ? "rain_indoor_loop.mp3" : "rain_outdoor_loop.mp3";
    this.rainAudio.src = `/assets/sfx/${file}`;
    this.rainAudio.volume = this.getTargetRainVolume();
    if (this.unlocked) {
      this.rainAudio.play().catch(() => {});
    }
  }

  private crossfadeTo(filename: string): void {
    this.currentTrack = filename;
    const outgoing = this.activeSlot === "A" ? this.musicA : this.musicB;
    const incoming = this.activeSlot === "A" ? this.musicB : this.musicA;
    this.activeSlot = this.activeSlot === "A" ? "B" : "A";

    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }

    incoming.src = `/assets/music/${filename}`;
    incoming.volume = 0;
    incoming.play().catch(() => {});

    const startOutVol = outgoing.volume;
    const steps = 25;
    let step = 0;
    this.fadeTimer = window.setInterval(() => {
      step++;
      const t = Math.min(1, step / steps);
      const targetVol = this.getTargetMusicVolume();
      incoming.volume = targetVol * t;
      outgoing.volume = Math.max(0, startOutVol * (1 - t));
      if (t >= 1) {
        outgoing.pause();
        outgoing.currentTime = 0;
        if (this.fadeTimer !== null) {
          window.clearInterval(this.fadeTimer);
          this.fadeTimer = null;
        }
      }
    }, 80); // 25 * 80ms = 2000ms crossfade!
  }

  private async loadBuffer(file: string): Promise<AudioBuffer | null> {
    if (this.bufferCache.has(file)) return this.bufferCache.get(file)!;
    if (this.loadingBuffers.has(file)) return this.loadingBuffers.get(file)!;
    if (!this.ctx) return null;

    const promise = fetch(`/assets/sfx/${file}`)
      .then((res) => res.arrayBuffer())
      .then((arr) => this.ctx!.decodeAudioData(arr))
      .then((buf) => {
        this.bufferCache.set(file, buf);
        return buf;
      })
      .catch(() => null);

    this.loadingBuffers.set(file, promise);
    return promise;
  }

  public playSfx(
    name: SfxName,
    volumeScale = 1,
    jitter = 0.06,
    basePitch = 1,
    maxDuration?: number
  ): void {
    if (this.settings.muted || !this.unlocked || !this.ctx) return;
    const files = SFX_FILES[name];
    if (!files || files.length === 0) return;
    const file = files[Math.floor(Math.random() * files.length)];

    const playBuf = (buf: AudioBuffer | null) => {
      if (!buf || !this.ctx) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const rate = basePitch * (jitter > 0 ? 1 + (Math.random() * 2 - 1) * jitter : 1);
      src.playbackRate.value = Math.max(0.4, Math.min(2.2, rate));
      const gain = this.ctx.createGain();
      const targetVol = Math.max(0.0001, Math.min(1, this.settings.master * this.settings.sfx * volumeScale));
      gain.gain.setValueAtTime(targetVol, now);
      src.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now);
      if (maxDuration && maxDuration > 0.04) {
        const fadeStart = now + Math.max(0.02, maxDuration * 0.55);
        gain.gain.setValueAtTime(targetVol, fadeStart);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + maxDuration);
        src.stop(now + maxDuration + 0.02);
      }
    };

    const cached = this.bufferCache.get(file);
    if (cached) {
      playBuf(cached);
    } else {
      this.loadBuffer(file).then(playBuf);
    }
  }

  /** Soft, tactile earthy turf-turn sound for hoeing soil (replaces heavy RPG thud!) */
  public playTillSoil(): void {
    this.playSfx("dig_earth", 0.52, 0.08, 0.9, 0.24);
    window.setTimeout(() => {
      this.playSfx("cozy_plant", 0.22, 0.1, 1.18, 0.18);
    }, 28);
  }

  /** Crisp wooden door latch + warm swing sound when entering a house or shop! */
  public playDoorOpen(): void {
    this.playSfx("equip", 0.42, 0.04, 0.85, 0.14);
    window.setTimeout(() => {
      this.playSfx("step_wood", 0.55, 0.05, 0.92, 0.22);
    }, 55);
  }

  /** Soft wooden door shut sound when stepping back outside */
  public playDoorClose(): void {
    this.playSfx("step_wood", 0.48, 0.05, 0.78, 0.18);
  }

  /** Pleasant warm musical chime for indoor Piano or Guitar interactions! */
  public playInstrumentNote(kind: "piano" | "guitar"): void {
    const scale = [0.89, 1.0, 1.12, 1.26, 1.34, 1.5];
    const p1 = scale[Math.floor(Math.random() * scale.length)];
    const p2 = scale[Math.min(scale.length - 1, Math.floor(Math.random() * scale.length))];
    if (kind === "piano") {
      this.playSfx("cozy_pet", 0.48, 0.02, p1, 0.32);
      window.setTimeout(() => this.playSfx("cozy_pet", 0.36, 0.02, p2, 0.36), 110);
    } else {
      this.playSfx("cozy_pop", 0.45, 0.03, p1 * 0.95, 0.26);
      window.setTimeout(() => this.playSfx("cozy_emote", 0.32, 0.03, p2 * 0.95, 0.28), 90);
    }
  }
}

export const audioManager = new AudioManager();
