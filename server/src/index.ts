import path from "node:path";
import fs from "node:fs";
import express from "express";
import { Server, WebSocketTransport, matchMaker } from "colyseus";
import { FarmRoom } from "./rooms/FarmRoom.ts";
import {
  deleteSavedFarm,
  hasSavedFarm,
  listSavedFarms,
  sanitizeRoomCode,
} from "./persistence/SaveManager.ts";

const PORT = Number(process.env.PORT) || 2567;
const clientDist = path.resolve(import.meta.dirname, "../../client/dist");

const gameServer = new Server({
  greet: false,
  // Generous 60s ping grace window (10s × 6 retries) prevents local/backgrounded tabs from dropping!
  transport: new WebSocketTransport({
    pingInterval: 10_000,
    pingMaxRetries: 6,
  }),
  express: (app) => {
    app.use(express.json({ limit: "2mb" }));

    // CORS for Vite dev server
    app.use((_req, res, next) => {
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,DELETE,OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
      if (_req.method === "OPTIONS") {
        res.sendStatus(204);
        return;
      }
      next();
    });

    app.get("/healthz", (_req, res) => {
      res.json({ ok: true, uptime: Math.round(process.uptime()) });
    });

    // List all active live sessions & permanently saved farms on disk so players can Resume in 1 click!
    app.get("/api/farms", async (_req, res) => {
      const saved = listSavedFarms();
      const byCode = new Map<
        string,
        {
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
      >();
      for (const s of saved) {
        byCode.set(s.roomCode, { ...s, live: false, playerCount: 0 });
      }
      try {
        const liveRooms = await matchMaker.query({ name: "farm" });
        for (const r of liveRooms) {
          const meta = (r.metadata || {}) as {
            roomCode?: string;
            farmName?: string;
            day?: number;
            season?: string;
            year?: number;
            gold?: number;
          };
          const code = sanitizeRoomCode(meta.roomCode || "");
          if (!code) continue;
          const prev = byCode.get(code);
          byCode.set(code, {
            roomCode: code,
            farmName: meta.farmName || prev?.farmName || "Meadowbrook Farm",
            day: meta.day ?? prev?.day ?? 1,
            season: meta.season || prev?.season || "spring",
            year: meta.year ?? prev?.year ?? 1,
            gold: meta.gold ?? prev?.gold ?? 200,
            savedAt: Date.now(),
            playerNames: prev?.playerNames || [],
            live: true,
            playerCount: r.clients || 0,
          });
        }
      } catch {
        // return disk saves cleanly if matchMaker query fails
      }

      const farms = Array.from(byCode.values()).sort((a, b) => {
        if (a.live !== b.live) return a.live ? -1 : 1;
        return b.savedAt - a.savedAt;
      });
      res.json({ farms });
    });

    app.delete("/api/farms/:code", async (req, res) => {
      const code = sanitizeRoomCode(req.params.code || "");
      if (!code) {
        res.status(400).json({ ok: false, error: "Invalid room code." });
        return;
      }
      try {
        const liveRooms = await matchMaker.query({ name: "farm" });
        const isLive = liveRooms.some(
          (r) => (r.metadata as { roomCode?: string } | undefined)?.roomCode === code && (r.clients || 0) > 0
        );
        if (isLive) {
          res.status(409).json({ ok: false, error: "Cannot delete a farm while players are online in it." });
          return;
        }
      } catch {
        // ignore
      }
      const deleted = deleteSavedFarm(code);
      res.json({ ok: deleted });
    });

    app.get("/api/rooms/:code", async (req, res) => {
      const code = sanitizeRoomCode(req.params.code || "");
      if (!code) {
        res.json({ exists: false, live: false, saved: false });
        return;
      }
      try {
        const rooms = await matchMaker.query({ name: "farm" });
        const live = rooms.some(
          (r) => (r.metadata as { roomCode?: string } | undefined)?.roomCode === code
        );
        const saved = hasSavedFarm(code);
        res.json({ exists: live || saved, live, saved, roomCode: code });
      } catch {
        const saved = hasSavedFarm(code);
        res.json({ exists: saved, live: false, saved, roomCode: code });
      }
    });

    if (fs.existsSync(clientDist)) {
      app.use(express.static(clientDist));
      app.get("/{*splat}", (req, res, next) => {
        if (
          req.path.startsWith("/matchmake") ||
          req.path.startsWith("/api") ||
          req.path.startsWith("/healthz")
        ) {
          next();
          return;
        }
        res.sendFile(path.join(clientDist, "index.html"));
      });
    }
  },
});

gameServer.define("farm", FarmRoom).filterBy(["roomCode"]);

gameServer.listen(PORT, "0.0.0.0").then(() => {
  console.log(`[Cozy Co-op Farm] Server listening on http://localhost:${PORT}`);
});
