import { isFarmableTile, isStaticSolidTile, MAPS, TILE_SIZE } from "@farm/shared";
import {
  AnimalState,
  ChestState,
  FarmRoomState,
  WorldObjectState,
} from "../schema/FarmRoomState.ts";
import { createStarterChestSlots } from "./InventorySystem.ts";

let objCounter = 1;
export function nextObjId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${(objCounter++).toString(36)}`;
}

function hasObjectAt(state: FarmRoomState, zone: string, tx: number, ty: number): boolean {
  let found = false;
  state.worldObjects.forEach((o) => {
    if (o.zone === zone && o.tx === tx && o.ty === ty) found = true;
  });
  return found;
}

export function populateNewFarmWorld(state: FarmRoomState): void {
  // 1. Starter Shared Chest inside the farmhouse (next to fireplace)
  const chestId = "chest_starter";
  const chest = new ChestState();
  chest.id = chestId;
  chest.zone = "farmhouse";
  chest.tx = 10;
  chest.ty = 3;
  chest.slots = createStarterChestSlots();
  state.chests.set(chestId, chest);

  const chestObj = new WorldObjectState();
  chestObj.id = "obj_chest_starter";
  chestObj.zone = "farmhouse";
  chestObj.kind = "chest";
  chestObj.tx = 10;
  chestObj.ty = 3;
  chestObj.hp = 3;
  chestObj.maxHp = 3;
  chestObj.chestId = chestId;
  state.worldObjects.set(chestObj.id, chestObj);

  // 2. Scenic starter trees around the farm edges & wooded corners
  const treeSpots: Array<[number, number, "tree_oak" | "tree_birch" | "tree_spruce"]> = [
    [2, 4, "tree_oak"],
    [3, 7, "tree_birch"],
    [16, 4, "tree_oak"],
    [19, 4, "tree_birch"],
    [23, 4, "tree_spruce"],
    [41, 4, "tree_oak"],
    [41, 7, "tree_birch"],
    [2, 13, "tree_oak"],
    [3, 18, "tree_birch"],
    [2, 24, "tree_spruce"],
    [5, 26, "tree_oak"],
    [7, 22, "tree_birch"],
    [15, 29, "tree_oak"],
    [20, 29, "tree_birch"],
    [24, 28, "tree_spruce"],
    [22, 15, "tree_oak"],
    [23, 21, "tree_birch"],
    [41, 14, "tree_spruce"],
    [41, 24, "tree_oak"],
    [40, 29, "tree_birch"],
    [34, 31, "tree_oak"],
    [26, 31, "tree_spruce"],
  ];

  for (const [tx, ty, kind] of treeSpots) {
    if (isStaticSolidTile("farm", tx, ty) || hasObjectAt(state, "farm", tx, ty)) continue;
    const obj = new WorldObjectState();
    obj.id = nextObjId("tree");
    obj.zone = "farm";
    obj.kind = kind;
    obj.tx = tx;
    obj.ty = ty;
    obj.hp = 5;
    obj.maxHp = 5;
    state.worldObjects.set(obj.id, obj);
  }

  // 3. Rocks & ore boulders on farm for gathering & tool upgrades
  const rockSpots: Array<[number, number, "rock" | "copper_rock" | "iron_rock" | "gold_rock"]> = [
    [4, 15, "rock"],
    [6, 17, "rock"],
    [5, 21, "copper_rock"],
    [14, 16, "rock"],
    [18, 17, "copper_rock"],
    [21, 19, "rock"],
    [16, 22, "copper_rock"],
    [19, 27, "iron_rock"],
    [22, 27, "copper_rock"],
    [24, 30, "iron_rock"],
    [3, 27, "iron_rock"],
    [15, 31, "gold_rock"],
    [39, 27, "gold_rock"],
    [17, 5, "rock"],
    [20, 6, "copper_rock"],
  ];

  for (const [tx, ty, kind] of rockSpots) {
    if (isStaticSolidTile("farm", tx, ty) || hasObjectAt(state, "farm", tx, ty)) continue;
    const obj = new WorldObjectState();
    obj.id = nextObjId("rock");
    obj.zone = "farm";
    obj.kind = kind;
    obj.tx = tx;
    obj.ty = ty;
    obj.hp = kind === "rock" ? 3 : kind === "copper_rock" ? 4 : kind === "iron_rock" ? 5 : 6;
    obj.maxHp = obj.hp;
    state.worldObjects.set(obj.id, obj);
  }

  // 4. Starter Farm Animals in the fenced pasture!
  const starterAnimals: Array<{ kind: "chicken" | "cow"; name: string; variant: number; tx: number; ty: number }> = [
    { kind: "chicken", name: "Clucky", variant: 1, tx: 27, ty: 17 },
    { kind: "chicken", name: "Sunny", variant: 4, tx: 29, ty: 16 },
    { kind: "cow", name: "Bella", variant: 1, tx: 33, ty: 17 },
  ];

  for (const a of starterAnimals) {
    const ani = new AnimalState();
    ani.id = nextObjId("ani");
    ani.kind = a.kind;
    ani.name = a.name;
    ani.variant = a.variant;
    ani.x = a.tx * TILE_SIZE + 8;
    ani.y = a.ty * TILE_SIZE + 8;
    ani.facing = "left";
    ani.anim = "idle";
    ani.fedToday = true;
    ani.hasProduce = true; // Day 1 treat so players can collect right away!
    state.animals.set(ani.id, ani);
  }

  // 5. Initial wild forageables & harvestable wild weeds (for Fiber!) across Farm, Town, and Beach
  spawnDailyForageables(state, true);
}

/**
 * Spawns harvestable wild grass / weed clumps ("weed") on Farm & Town grass tiles
 * so players can reliably gather Plant Fiber (0 energy with Hoe/Axe/Pickaxe or F!) to craft Scarecrows.
 */
export function spawnWildWeeds(state: FarmRoomState, initial = false): void {
  let farmWeeds = 0;
  let townWeeds = 0;
  state.worldObjects.forEach((o) => {
    if (o.kind === "weed") {
      if (o.zone === "farm") farmWeeds++;
      else if (o.zone === "town") townWeeds++;
    }
  });

  // Curated starter weed clumps near the farm field margins & meadow so players spot them right away!
  if (initial && farmWeeds < 8) {
    const starterWeeds: Array<[number, number, number]> = [
      [5, 13, 0],
      [6, 14, 1],
      [4, 17, 2],
      [15, 14, 0],
      [17, 15, 1],
      [19, 14, 2],
      [15, 20, 0],
      [19, 22, 1],
      [7, 24, 2],
      [13, 25, 0],
      [21, 24, 1],
      [23, 18, 2],
      [17, 6, 0],
      [22, 7, 1],
    ];
    for (const [tx, ty, variant] of starterWeeds) {
      if (isStaticSolidTile("farm", tx, ty)) continue;
      if (MAPS.farm.tiles[ty]?.[tx] !== "grass") continue;
      if (state.tilledTiles.has(`${tx},${ty}`) || hasObjectAt(state, "farm", tx, ty)) continue;
      const obj = new WorldObjectState();
      obj.id = nextObjId("weed");
      obj.zone = "farm";
      obj.kind = "weed";
      obj.tx = tx;
      obj.ty = ty;
      obj.hp = 1;
      obj.maxHp = 1;
      obj.variant = variant;
      state.worldObjects.set(obj.id, obj);
      farmWeeds++;
    }
  }

  // Random farm meadow & orchard wild weeds (up to 22 total on farm!)
  const targetFarmWeeds = initial ? 22 : Math.min(22, farmWeeds + 5);
  for (let tries = 0; tries < 90 && farmWeeds < targetFarmWeeds; tries++) {
    const tx = 2 + Math.floor(Math.random() * (MAPS.farm.width - 4));
    const ty = 4 + Math.floor(Math.random() * (MAPS.farm.height - 6));
    if (isStaticSolidTile("farm", tx, ty)) continue;
    if (MAPS.farm.tiles[ty]?.[tx] !== "grass") continue;
    if (state.tilledTiles.has(`${tx},${ty}`) || hasObjectAt(state, "farm", tx, ty)) continue;
    // Keep farmhouse front porch & animal pasture pen interior clean
    if (tx >= 5 && tx <= 15 && ty >= 8 && ty <= 13) continue;
    if (tx >= 25 && tx <= 37 && ty >= 14 && ty <= 21) continue;

    const obj = new WorldObjectState();
    obj.id = nextObjId("weed");
    obj.zone = "farm";
    obj.kind = "weed";
    obj.tx = tx;
    obj.ty = ty;
    obj.hp = 1;
    obj.maxHp = 1;
    obj.variant = Math.floor(Math.random() * 3);
    state.worldObjects.set(obj.id, obj);
    farmWeeds++;
  }

  // Town grass edges wild weeds (up to 10 total in Blossom Town!)
  const targetTownWeeds = initial ? 10 : Math.min(10, townWeeds + 3);
  for (let tries = 0; tries < 50 && townWeeds < targetTownWeeds; tries++) {
    const tx = 2 + Math.floor(Math.random() * (MAPS.town.width - 4));
    const ty = 4 + Math.floor(Math.random() * (MAPS.town.height - 6));
    if (isStaticSolidTile("town", tx, ty)) continue;
    if (MAPS.town.tiles[ty]?.[tx] !== "grass") continue;
    if (hasObjectAt(state, "town", tx, ty)) continue;

    const obj = new WorldObjectState();
    obj.id = nextObjId("tweed");
    obj.zone = "town";
    obj.kind = "weed";
    obj.tx = tx;
    obj.ty = ty;
    obj.hp = 1;
    obj.maxHp = 1;
    obj.variant = Math.floor(Math.random() * 3);
    state.worldObjects.set(obj.id, obj);
    townWeeds++;
  }
}

export function spawnDailyForageables(state: FarmRoomState, initial = false): void {
  // Always ensure lush wild weed clumps exist for gathering Plant Fiber!
  spawnWildWeeds(state, initial);
  // Count existing forageables per zone so we don't overcrowd
  const counts: Record<string, number> = { farm: 0, town: 0, beach: 0 };
  let rockCount = 0;
  let treeCount = 0;
  state.worldObjects.forEach((o) => {
    if (o.kind === "forage") counts[o.zone] = (counts[o.zone] || 0) + 1;
    if (o.zone === "farm" && o.kind.includes("rock")) rockCount++;
    if (o.zone === "farm" && o.kind.startsWith("tree_")) treeCount++;
  });

  // Farm forageables (mushrooms, berries, flowers)
  const farmForagePool = ["forage_mushroom", "forage_berry", "forage_flower"];
  const targetFarm = initial ? 6 : 4;
  for (let tries = 0; tries < 40 && counts.farm < targetFarm; tries++) {
    const tx = 2 + Math.floor(Math.random() * (MAPS.farm.width - 4));
    const ty = 4 + Math.floor(Math.random() * (MAPS.farm.height - 6));
    if (isStaticSolidTile("farm", tx, ty)) continue;
    if (MAPS.farm.tiles[ty][tx] !== "grass") continue;
    if (state.tilledTiles.has(`${tx},${ty}`)) continue;
    if (hasObjectAt(state, "farm", tx, ty)) continue;
    // Keep away from immediate farmhouse porch and directly behind tall tree canopies
    if (tx >= 5 && tx <= 15 && ty >= 8 && ty <= 13) continue;
    let behindTree = false;
    state.worldObjects.forEach((o) => {
      if (o.zone === "farm" && o.kind.startsWith("tree_") && Math.abs(o.tx - tx) <= 1 && o.ty >= ty && o.ty <= ty + 2) {
        behindTree = true;
      }
    });
    if (behindTree) continue;

    const obj = new WorldObjectState();
    obj.id = nextObjId("forage");
    obj.zone = "farm";
    obj.kind = "forage";
    obj.tx = tx;
    obj.ty = ty;
    obj.hp = 1;
    obj.maxHp = 1;
    obj.itemId = farmForagePool[Math.floor(Math.random() * farmForagePool.length)];
    state.worldObjects.set(obj.id, obj);
    counts.farm++;
  }

  // Beach sea crystals / shells on sand
  const targetBeach = initial ? 5 : 4;
  for (let tries = 0; tries < 40 && counts.beach < targetBeach; tries++) {
    const tx = 2 + Math.floor(Math.random() * (MAPS.beach.width - 4));
    const ty = 5 + Math.floor(Math.random() * 8);
    if (isStaticSolidTile("beach", tx, ty)) continue;
    if (MAPS.beach.tiles[ty][tx] !== "sand") continue;
    if (hasObjectAt(state, "beach", tx, ty)) continue;

    const obj = new WorldObjectState();
    obj.id = nextObjId("shell");
    obj.zone = "beach";
    obj.kind = "forage";
    obj.tx = tx;
    obj.ty = ty;
    obj.hp = 1;
    obj.maxHp = 1;
    obj.itemId = Math.random() < 0.7 ? "forage_shell" : "forage_flower";
    state.worldObjects.set(obj.id, obj);
    counts.beach++;
  }

  // Town wildflowers & berries on grass edges
  const targetTown = initial ? 4 : 3;
  for (let tries = 0; tries < 30 && counts.town < targetTown; tries++) {
    const tx = 2 + Math.floor(Math.random() * (MAPS.town.width - 4));
    const ty = 4 + Math.floor(Math.random() * (MAPS.town.height - 6));
    if (isStaticSolidTile("town", tx, ty)) continue;
    if (MAPS.town.tiles[ty][tx] !== "grass") continue;
    if (hasObjectAt(state, "town", tx, ty)) continue;

    const obj = new WorldObjectState();
    obj.id = nextObjId("tforage");
    obj.zone = "town";
    obj.kind = "forage";
    obj.tx = tx;
    obj.ty = ty;
    obj.hp = 1;
    obj.maxHp = 1;
    obj.itemId = Math.random() < 0.5 ? "forage_flower" : "forage_berry";
    state.worldObjects.set(obj.id, obj);
    counts.town++;
  }

  // Lightly replenish rocks/ores and saplings overnight so multiplayer never runs out
  if (!initial && rockCount < 10) {
    for (let tries = 0; tries < 25 && rockCount < 11; tries++) {
      const tx = 2 + Math.floor(Math.random() * 24);
      const ty = 13 + Math.floor(Math.random() * 18);
      if (!isFarmableTile("farm", tx, ty)) continue;
      if (state.tilledTiles.has(`${tx},${ty}`) || hasObjectAt(state, "farm", tx, ty)) continue;
      const roll = Math.random();
      const kind = roll < 0.45 ? "rock" : roll < 0.72 ? "copper_rock" : roll < 0.9 ? "iron_rock" : "gold_rock";
      const obj = new WorldObjectState();
      obj.id = nextObjId("rock");
      obj.zone = "farm";
      obj.kind = kind;
      obj.tx = tx;
      obj.ty = ty;
      obj.hp = kind === "rock" ? 3 : kind === "copper_rock" ? 4 : kind === "iron_rock" ? 5 : 6;
      obj.maxHp = obj.hp;
      state.worldObjects.set(obj.id, obj);
      rockCount++;
    }
  }

  if (!initial && treeCount < 14) {
    for (let tries = 0; tries < 25 && treeCount < 15; tries++) {
      const tx = 2 + Math.floor(Math.random() * 40);
      const ty = 4 + Math.floor(Math.random() * 27);
      if (isStaticSolidTile("farm", tx, ty)) continue;
      if (MAPS.farm.tiles[ty][tx] !== "grass") continue;
      if (isFarmableTile("farm", tx, ty)) continue; // keep farm meadow clear
      if (tx >= 24 && tx <= 37 && ty >= 13 && ty <= 20) continue; // keep pasture clear
      if (state.tilledTiles.has(`${tx},${ty}`) || hasObjectAt(state, "farm", tx, ty)) continue;
      const kinds = ["tree_oak", "tree_birch", "tree_spruce"] as const;
      const obj = new WorldObjectState();
      obj.id = nextObjId("tree");
      obj.zone = "farm";
      obj.kind = kinds[Math.floor(Math.random() * kinds.length)];
      obj.tx = tx;
      obj.ty = ty;
      obj.hp = 5;
      obj.maxHp = 5;
      state.worldObjects.set(obj.id, obj);
      treeCount++;
    }
  }
}
