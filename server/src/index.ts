import path from "node:path";
import fs from "node:fs";
import express from "express";
import { Server, matchMaker } from "colyseus";
import { FarmRoom } from "./rooms/FarmRoom.ts";
import { hasSavedFarm, sanitizeRoomCode } from "./persistence/SaveManager.ts";

const PORT = Number(process.env.PORT) || 2567;
const clientDist = path.resolve(import.meta.dirname, "../../client/dist");

const gameServer = new Server({
  greet: false,
  express: (app) => {
    app.use(express.json({ limit: "2mb" }));

    // CORS for Vite dev server
    app.use((_req, res, next) => {
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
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
