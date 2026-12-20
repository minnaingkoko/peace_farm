import Phaser from "phaser";
import "./ui/styles.css";
import { BootScene } from "./game/scenes/BootScene.ts";
import { TitleScene } from "./game/scenes/TitleScene.ts";
import { WorldScene } from "./game/scenes/WorldScene.ts";
import { NetworkManager } from "./net/NetworkManager.ts";
import { LobbyModal } from "./ui/LobbyModal.ts";
import { HudManager } from "./ui/HudManager.ts";

async function bootstrap(): Promise<void> {
  try {
    await document.fonts.ready;
  } catch {
    // fallback if fonts API unavailable
  }

  const gameRoot = document.getElementById("game-root")!;
  const hudRoot = document.getElementById("hud-root")!;

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: gameRoot,
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundColor: "#1b2820",
    pixelArt: true,
    roundPixels: true,
    antialias: false,
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: [BootScene, TitleScene, WorldScene],
  });

  const net = new NetworkManager();
  let worldScene: WorldScene | null = null;

  const hud = new HudManager(hudRoot, net, (isOpen) => {
    if (worldScene) {
      worldScene.isModalOpen = isOpen;
      if (isOpen && worldScene.fishing?.phase !== "idle") {
        worldScene.fishing.cancel();
      }
    }
  });

  net.onChat = (msg) => hud.appendChat(msg);
  net.onToast = (t) => hud.showToast(t.text, t.kind);
  net.onOpenChest = (chestId) => hud.openChest(chestId);
  net.onOpenShop = (info) => hud.openShop(info);
  net.onShippingBinState = (payload) => hud.openShippingBin(payload);
  net.onOpenMailbox = (payload) => hud.openMailbox(payload);
  net.onInspectNote = (note) => hud.openNote(note);
  net.onSaveExport = (data) => hud.downloadExportedSave(data);

  let reconnectTimer: number | null = null;
  const attemptReconnect = async () => {
    const ok = await net.tryReconnect();
    if (ok && reconnectTimer !== null) {
      window.clearInterval(reconnectTimer);
      reconnectTimer = null;
    }
  };
  net.onDisconnected = () => {
    if (worldScene?.fishing?.phase !== "idle") worldScene?.fishing?.cancel();
    hud.setConnectionLost(true, () => void attemptReconnect());
    if (reconnectTimer === null) {
      reconnectTimer = window.setInterval(() => void attemptReconnect(), 2500);
    }
  };
  net.onSessionReplaced = () => {
    if (reconnectTimer !== null) {
      window.clearInterval(reconnectTimer);
      reconnectTimer = null;
    }
    if (worldScene?.fishing?.phase !== "idle") worldScene?.fishing?.cancel();
    hud.setSessionReplaced();
  };
  net.onReconnected = () => {
    if (reconnectTimer !== null) {
      window.clearInterval(reconnectTimer);
      reconnectTimer = null;
    }
    hud.setConnectionLost(false);
    worldScene?.handleReconnected();
    hud.showToast("Reconnected to farm!", "good");
    hud.scheduleRefresh();
  };

  // Send immediate consented leave on tab close, refresh, or Back navigation so farmer never lingers as "In Game"!
  window.addEventListener("pagehide", () => net.leaveImmediate());
  window.addEventListener("beforeunload", () => net.leaveImmediate());

  // Show Lobby once BootScene finishes loading Cute Fantasy assets
  window.addEventListener(
    "meadowbrook:assets-ready",
    () => {
      new LobbyModal(
        hudRoot,
        net,
        () => {
          game.scene.stop("TitleScene");
          game.scene.start("WorldScene", {
            net,
            hudRoot,
            onHudRefresh: () => hud.scheduleRefresh(),
            onContextPrompt: (prompt: { key: string; label: string } | null) => hud.setContextPrompt(prompt),
            onSleepTuckInUi: (passedOut: boolean) => hud.beginSleepTuckIn(passedOut),
            onSleepCancelUi: () => hud.cancelSleepTuckIn(),
            onDaySummaryUi: (payload: any) => hud.openDaySummary(payload),
            onDayStartedUi: (info?: { day: number; season: string; year: number; weather: string }) => {
              hud.closeDaySummary(info);
              hud.scheduleRefresh();
            },
          });
          worldScene = game.scene.getScene("WorldScene") as WorldScene;
          hud.enterGame();
        },
        () => hud.openCredits()
      );
    },
    { once: true }
  );
}

bootstrap();
