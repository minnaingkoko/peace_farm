import type { Appearance, Season, ToolUpgradeDef, AnimalDef } from "./types.ts";

export const TILE_SIZE = 16;
export const DAYS_PER_SEASON = 14;
export const SEASONS: Season[] = ["spring", "summer", "autumn", "winter"];

export const DAY_START_MIN = 6 * 60; // 06:00 (360)
export const DAY_END_MIN = 26 * 60; // 02:00 next night (1560)
export const MS_PER_TEN_MINUTES = 7000; // 7s = 10 in-game min (~14 min/day)

export const INVENTORY_SIZE = 36;
export const HOTBAR_SIZE = 10;
export const CHEST_SIZE = 24;

export const MAX_ENERGY = 100;
export const MAX_WATER_CAN = 24;
export const STARTING_GOLD = 200;

/** Classic Stardew Valley circular crop-protection radius for Scarecrows (in tiles) */
export const SCARECROW_RADIUS_TILES = 8;
/** Minimum planted crops on the farm before overnight Crow raids begin */
export const CROW_MIN_CROPS = 3;

export const PLAYER_SPEED = 78;
export const PLAYER_SPRINT_SPEED = 114;

export const ENERGY_COSTS = {
  hoe: 2,
  water: 1,
  axe: 3,
  pickaxe: 3,
  fish: 4,
} as const;

export const HAIR_STYLES = [1, 2, 3, 4, 5, 6] as const;
export const HAIR_STYLE_NAMES: Record<number, string> = {
  1: "Short",
  2: "Swept",
  3: "Tuft",
  4: "Bob",
  5: "Long",
  6: "Fluffy",
};
export const HAIR_COLORS = ["Brown", "Black", "Blonde", "Ginger", "Grey"] as const;
export const SHIRT_STYLES = ["farmer", "lumberjack", "og", "royal"] as const;
export const SHIRT_COLORS = ["Blue", "Red", "Green", "Orange", "Pink", "Purple", "Black"] as const;
export const PANTS_COLORS = ["Blue", "Black", "Green", "Red", "Orange", "Pink", "Purple"] as const;
export const SHOE_COLORS = ["Brown", "Black", "Blue", "Red", "Green", "Pink", "White"] as const;

export const DEFAULT_APPEARANCE: Appearance = {
  hairStyle: 1,
  hairColor: "Brown",
  shirtStyle: "farmer",
  shirtColor: "Blue",
  pantsColor: "Blue",
  shoeColor: "Brown",
  hasHat: true,
};

export const EMOTES = [
  { id: "love", icon: "flower", text: "Love" },
  { id: "happy", icon: "sunflower", text: "Happy" },
  { id: "farm", icon: "carrot", text: "Farm" },
  { id: "fish", icon: "fish", text: "Fish" },
  { id: "egg", icon: "egg", text: "Animals" },
  { id: "wave", badge: "Hi!", text: "Hello!" },
  { id: "sleep", badge: "Zzz", text: "Bedtime?" },
  { id: "question", badge: "?", text: "Huh?" },
] as const;

export const TOOL_UPGRADES: ToolUpgradeDef[] = [
  {
    tier: 1,
    name: "Copper Tools",
    goldCost: 500,
    oreItemId: "copper_ore",
    oreQty: 5,
    areaLabel: "1×2 tile reach · 1.5× chop & mine",
  },
  {
    tier: 2,
    name: "Iron Tools",
    goldCost: 1200,
    oreItemId: "iron_ore",
    oreQty: 8,
    areaLabel: "1×3 tile reach · 2× chop & mine",
  },
  {
    tier: 3,
    name: "Gold Tools",
    goldCost: 2500,
    oreItemId: "gold_ore",
    oreQty: 10,
    areaLabel: "3×3 tile reach · 3× chop & mine",
  },
];

export const ANIMALS_CATALOG: Record<"chicken" | "cow" | "sheep", AnimalDef> = {
  chicken: {
    kind: "chicken",
    name: "Chicken",
    cost: 400,
    produceItemId: "egg",
    produceName: "Farm Egg",
    housing: "coop",
    spritePrefix: "chicken",
  },
  cow: {
    kind: "cow",
    name: "Cow",
    cost: 1000,
    produceItemId: "milk",
    produceName: "Fresh Milk",
    housing: "barn",
    spritePrefix: "cow",
  },
  sheep: {
    kind: "sheep",
    name: "Sheep",
    cost: 800,
    produceItemId: "wool",
    produceName: "Fluffy Wool",
    housing: "barn",
    spritePrefix: "sheep",
  },
};

export function formatTime(minutesOfDay: number): string {
  const wrapped = minutesOfDay % (24 * 60);
  const hour24 = Math.floor(wrapped / 60);
  const min = Math.floor((wrapped % 60) / 10) * 10;
  const suffix = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${min.toString().padStart(2, "0")} ${suffix}`;
}

export function tileKey(tx: number, ty: number): string {
  return `${tx},${ty}`;
}

export function parseTileKey(key: string): { tx: number; ty: number } {
  const [a, b] = key.split(",");
  return { tx: Number(a), ty: Number(b) };
}
