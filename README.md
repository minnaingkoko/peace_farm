# 🌱 Meadowbrook — Cozy Co-op Farm

A Stardew Valley-inspired online multiplayer farming game for 2–8 players, built with **Phaser 4**, **Colyseus 0.18**, **TypeScript**, and **Vite**.

> **Important License Note:** This repository contains purchased **Cute Fantasy RPG (Premium)** pixel-art assets in `client/public/assets/sprites/`. Keep your Git repository **PRIVATE** — do not publish raw sprite files publicly. See [CREDITS.md](./CREDITS.md) for all artist attributions.

## Play Locally

```bash
# Development (hot-reload client on :5173 + Colyseus server on :2567)
npm run dev

# Or Production Single-Server Mode (serves both client + WebSockets on :2567)
npm run build
npm start
```

Open `http://localhost:2567` (or `http://localhost:5173` in dev), customize your farmer, click **Create & Host Farm**, copy the invite link / 6-letter Room Code, and open it in a second tab or send it to friends!

## Deploy Always-Online (Cloud Host)

### Option A: Fly.io (Recommended — includes persistent disk volume for farm saves)
```bash
# 1. Install flyctl and sign in
brew install flyctl && fly auth login

# 2. Pick a unique app name in fly.toml, create the volume, and deploy
fly launch --no-deploy
fly volumes create farm_saves --size 1 --region sin
fly deploy
```

### Option B: Render (Free Web Service via GitHub)
1. Push this repo to a **private** GitHub repository.
2. In Render Dashboard → **New +** → **Blueprint** → select your private repo (uses `render.yaml` & `Dockerfile`).
3. Click **Apply**. *(On Render's Free plan the disk resets on redeploy — use in-game **⚙️ Settings → Save Backup → Export / Import (.json)** to keep permanent backups!)*

## Controls
- **WASD / Arrows**: Move (`Shift` to sprint)
- **Left Click / Space**: Use Tool, Plant Seed, Eat Crop, Place Craftable
- **Right Click / F**: Interact (Harvest, Pet/Collect Animals, Open Chest, Ship Item, Sleep in Bed, Talk to NPCs)
- **1–9, 0 / Mouse Wheel**: Select Hotbar slot
- **E**: Backpack & Inventory · **C**: Crafting · **Enter**: Chat · **H / ?**: Controls
