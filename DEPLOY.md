# Meadowbrook — v1 Production Deployment Guide

Meadowbrook runs as a **single Node.js service**: the Colyseus/Express server (`server/src/index.ts`) serves both the compiled Phaser web client (`client/dist`) and WebSocket game rooms on the same port.

- When hosted over HTTPS (e.g. `https://meadowbrook.example.com`), the client automatically connects to `wss://meadowbrook.example.com` — no separate frontend host or CORS setup needed.
- **Important (Single Instance):** Because Colyseus keeps active rooms in memory and writes saves to disk (`SAVE_DIR`), always run **1 instance / 1 replica** (do not horizontally autoscale to multiple instances).

---

## Key Settings & Environment Variables

| Setting | Value | Notes |
| --- | --- | --- |
| **Build command** | `npm ci && npm run build` | Builds `client/dist` and typechecks `server` |
| **Start command** | `npm start` | Runs `npm run start -w server` |
| **Port** | `PORT` (default `2567`) | Server binds to `0.0.0.0:${PORT}` |
| **Persistent saves path** | `SAVE_DIR=/data/saves` | Mount a **Persistent Volume** at `/data` so redeploys never wipe farms |
| **Health check** | `GET /healthz` | Returns `{"ok": true, "uptime": ...}` |
| **Dockerfile** | `./Dockerfile` | Multi-stage Node 22 Alpine image ready for Railway, Fly.io, Render, or any VPS |

> Note: `server/saves/` and `assets_raw/` are gitignored, so pushing your repo will not upload local test saves or raw source zips.

---

## Option 1: Railway (Easiest — ~3 Minutes, Native WebSockets + Volumes)

1. Push your local git repo to a **private or public GitHub repository**:
   ```bash
   git remote add origin https://github.com/<your-user>/<your-repo>.git
   git push -u origin main
   ```
2. In [Railway](https://railway.com), click **New Project → Deploy from GitHub Repo** and select your repo.
   - Railway automatically detects `./Dockerfile` (or you can use Nixpacks with build `npm run build` and start `npm start`).
3. **Add a Persistent Volume** (critical so farms survive redeploys!):
   - Open your service → **Volumes** → **Add Volume** → Mount Path: `/data`.
4. **Set Environment Variables** (Service → **Variables**):
   - `SAVE_DIR=/data/saves`
   - *(Railway automatically provides `PORT`.)*
5. **Expose Public Domain** (Service → **Settings → Networking → Generate Domain**).
   - Set **Healthcheck Path** to `/healthz`.
6. Open your generated `https://...up.railway.app` URL, host a farm, and share the `?farm=CODE` invite link with friends!

---

## Option 2: Fly.io (Great Low-Latency WebSockets + Free/Low-Cost Persistent Volumes)

1. Install `flyctl` and sign in (`fly auth login`).
2. Inside the project folder, launch without deploying yet:
   ```bash
   fly launch --no-deploy --dockerfile Dockerfile
   ```
3. Create a 1 GB persistent volume in your preferred region (e.g. `sin` for Singapore, `nrt` for Tokyo, `sjc` for US West):
   ```bash
   fly volumes create meadowbrook_data --size 1 --region sin
   ```
4. In the generated `fly.toml`, ensure:
   ```toml
   [env]
     PORT = "2567"
     SAVE_DIR = "/data/saves"

   [mounts]
     source = "meadowbrook_data"
     destination = "/data"

   [http_service]
     internal_port = 2567
     force_https = true
     auto_stop_machines = "off"   # Keep off so active rooms don't sleep mid-game
     min_machines_running = 1
   ```
5. Deploy:
   ```bash
   fly deploy --ha=false
   ```
   *(Using `--ha=false` guarantees exactly 1 machine so all friends join the same live rooms and disk saves.)*

---

## Option 3: Render (Web Service + Persistent Disk)

1. Push your repo to GitHub.
2. In [Render](https://render.com), create a **New Web Service** from your repo:
   - **Runtime:** Docker (uses `./Dockerfile`) — or Node (`npm ci && npm run build`, start `npm start`).
   - **Plan:** Starter ($7/mo) or higher *(required for Persistent Disks and always-on WebSockets; Free tier spins down and has no persistent disk)*.
   - **Health Check Path:** `/healthz`
3. Under **Disks**, add a disk mounted at `/data` (1 GB is plenty for thousands of farms).
4. Under **Environment**, add `SAVE_DIR=/data/saves`.
5. Click **Create Web Service** — Render provides automatic HTTPS + WSS.

---

## Option 4: Self-Hosted VPS (Hetzner / DigitalOcean / Lightsail) with Docker + Caddy

If you already have a Linux VPS and a domain (e.g. `farm.yourdomain.com`):

1. Install Docker + Docker Compose on the VPS and clone your repo.
2. Create `docker-compose.yml`:
   ```yaml
   services:
     meadowbrook:
       build: .
       restart: unless-stopped
       environment:
         PORT: 2567
         SAVE_DIR: /data/saves
       volumes:
         - ./farm_saves:/data/saves
       ports:
         - "127.0.0.1:2567:2567"
   ```
3. Run:
   ```bash
   docker compose up -d --build
   ```
4. Put **Caddy** in front for automatic Let's Encrypt HTTPS + WebSocket proxying (`/etc/caddy/Caddyfile`):
   ```caddyfile
   farm.yourdomain.com {
     reverse_proxy 127.0.0.1:2567
   }
   ```
   Reload Caddy (`sudo systemctl reload caddy`). Caddy proxies WebSockets (`wss://`) automatically with zero extra config.

---

## Pre-Release Verification Checklist

1. **Health Check:** Visit `https://<your-domain>/healthz` → confirm `{"ok": true}`.
2. **Host & Invite:** Create a farm, copy the invite link (`?farm=CODE`), and join from a second device or browser.
3. **Character Persistence:** Pick up items or harvest crops, close the browser tab completely, reopen the URL, click **Resume**, and verify your exact farmer, backpack, tools, and energy return automatically.
4. **Volume Persistence Test:** Restart/redeploy your service once and confirm the farm still appears on the **Resume** tab.
5. **Backups:** Players can also click **Menu → Save Backup → Export Farm Save (.json)** anytime to download a local backup of their farm.
