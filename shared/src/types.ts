export type ZoneId =
  | "farm"
  | "farmhouse"
  | "town"
  | "beach"
  | "bob_shop"
  | "jack_forge"
  | "fin_cabin"
  | "chloe_cottage"
  | "village_study";
export type Season = "spring" | "summer" | "autumn" | "winter";
export type Weather = "sunny" | "rain" | "windy" | "snow";
export type Facing = "down" | "up" | "left" | "right";
export type PlayerAnim =
  | "idle"
  | "walk"
  | "axe"
  | "pickaxe"
  | "hoe"
  | "water"
  | "fish_cast"
  | "fish_wait"
  | "fish_reel"
  | "sleep";

export type ToolKind = "hoe" | "watering_can" | "axe" | "pickaxe" | "fishing_rod";
export type ToolTier = 0 | 1 | 2 | 3; // Starter, Copper, Iron, Gold

export interface Appearance {
  hairStyle: number; // 1..6
  hairColor: string; // Black | Blonde | Brown | Ginger | Grey
  shirtStyle: string; // farmer | lumberjack | og | royal
  shirtColor: string;
  pantsColor: string;
  shoeColor: string;
  hasHat: boolean;
}

export type ItemCategory =
  | "tool"
  | "seed"
  | "crop"
  | "fish"
  | "resource"
  | "animal_product"
  | "food"
  | "placeable";

export type IconSheet = "tools" | "resources" | "food" | "other" | "crops" | "decor";

export interface IconRef {
  sheet: IconSheet;
  /** Column (0-based) in icon sheet */
  col: number;
  /** Row (0-based) in icon sheet */
  row: number;
}

export interface ItemDef {
  id: string;
  name: string;
  category: ItemCategory;
  description: string;
  sellPrice: number;
  buyPrice?: number;
  maxStack: number;
  icon: IconRef;
  toolKind?: ToolKind;
  cropId?: string;
  edibleEnergy?: number;
  placeableKind?: PlaceableKind;
  seasons?: Season[];
}

export type PlaceableKind =
  | "wood_fence"
  | "stone_path"
  | "chest"
  | "basic_sprinkler"
  | "quality_sprinkler"
  | "scarecrow"
  | "campfire"
  | "lantern_post";

export interface CropDef {
  id: string;
  name: string;
  seedId: string;
  harvestItemId: string;
  /** Exact row in Crops.png (0..21) */
  sheetRow: number;
  seasons: Season[];
  daysToGrow: number;
  regrowDays?: number;
  seedPrice: number;
  sellPrice: number;
  edibleEnergy: number;
  bonusDropChance?: number;
}

export interface FishDef {
  id: string;
  name: string;
  description: string;
  iconCol: number; // 0..7 in Food_Icons_Outline row 2
  zones: ZoneId[];
  seasons: Season[];
  rainOnly?: boolean;
  difficulty: number; // 1 (easy) .. 5 (tricky)
  sellPrice: number;
  edibleEnergy: number;
  minInches: number;
  maxInches: number;
}

export interface CraftingRecipe {
  id: string;
  outputItemId: string;
  outputQty: number;
  name: string;
  description: string;
  ingredients: Array<{ itemId: string; qty: number }>;
}

export interface ToolUpgradeDef {
  tier: ToolTier;
  name: string;
  goldCost: number;
  oreItemId: string;
  oreQty: number;
  areaLabel: string;
}

export type AnimalKind = "chicken" | "cow" | "sheep";

export interface AnimalDef {
  kind: AnimalKind;
  name: string;
  cost: number;
  produceItemId: string;
  produceName: string;
  housing: "coop" | "barn";
  spritePrefix: string;
}

export interface InventoryItemDTO {
  itemId: string;
  qty: number;
}

export interface DaySummaryLine {
  itemId: string;
  name: string;
  qty: number;
  unitPrice: number;
  totalGold: number;
}

export interface DaySummaryPayload {
  completedDay: number;
  completedSeason: Season;
  completedYear: number;
  nextDay: number;
  nextSeason: Season;
  nextYear: number;
  nextWeather: Weather;
  passedOut: boolean;
  lines: DaySummaryLine[];
  totalEarned: number;
  newTreasuryGold: number;
  crowsEaten?: number;
  crowsEatenNames?: string[];
  crowsScared?: number;
}

export interface ShippingBinPayload {
  lines: DaySummaryLine[];
  totalGold: number;
}

export interface MailboxPayload {
  day: number;
  season: Season;
  year: number;
  weather: Weather;
  farmName: string;
  gold: number;
  animalsCount: number;
}

export interface EffectBroadcast {
  zone: ZoneId;
  kind:
    | "till"
    | "water"
    | "water_refill"
    | "plant"
    | "harvest"
    | "chop_hit"
    | "tree_fall"
    | "mine_hit"
    | "rock_break"
    | "pet"
    | "bell"
    | "pickup"
    | "craft"
    | "ship"
    | "fish_catch"
    | "eat"
    | "place"
    | "anvil"
    | "music"
    | "hearth"
    | "weed_cut"
    | "crow_scare"
    | "crow_eat";
  tx: number;
  ty: number;
  x?: number;
  y?: number;
  itemId?: string;
  qty?: number;
  text?: string;
  playerId?: string;
  variant?: string;
}

export interface ChatBroadcast {
  id: string;
  sender: string;
  text: string;
  system?: boolean;
  ts: number;
}

export interface FishingBiteOffer {
  fishId: string;
  name: string;
  difficulty: number;
  inches: number;
}
