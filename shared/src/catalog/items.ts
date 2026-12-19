import type { ItemDef } from "../types.ts";
import { CROPS } from "./crops.ts";
import { FISH_CATALOG } from "./fish.ts";

const STATIC_ITEMS: ItemDef[] = [
  // TOOLS (Tool_Icons_Outline.png: 10 cols x 1 row)
  {
    id: "tool_hoe",
    name: "Hoe",
    category: "tool",
    description: "Tills grass on your farm into plantable soil.",
    sellPrice: 0,
    maxStack: 1,
    icon: { sheet: "tools", col: 5, row: 0 },
    toolKind: "hoe",
  },
  {
    id: "tool_watering_can",
    name: "Watering Can",
    category: "tool",
    description: "Waters tilled soil so crops grow overnight. Refill at water.",
    sellPrice: 0,
    maxStack: 1,
    icon: { sheet: "tools", col: 6, row: 0 },
    toolKind: "watering_can",
  },
  {
    id: "tool_axe",
    name: "Axe",
    category: "tool",
    description: "Chops trees and stumps to gather wood.",
    sellPrice: 0,
    maxStack: 1,
    icon: { sheet: "tools", col: 3, row: 0 },
    toolKind: "axe",
  },
  {
    id: "tool_pickaxe",
    name: "Pickaxe",
    category: "tool",
    description: "Breaks rocks, mines ores, and clears tilled tiles or placed items.",
    sellPrice: 0,
    maxStack: 1,
    icon: { sheet: "tools", col: 2, row: 0 },
    toolKind: "pickaxe",
  },
  {
    id: "tool_fishing_rod",
    name: "Fishing Rod",
    category: "tool",
    description: "Cast into ponds, rivers, or the ocean to catch fish.",
    sellPrice: 0,
    maxStack: 1,
    icon: { sheet: "tools", col: 7, row: 0 },
    toolKind: "fishing_rod",
  },

  // RESOURCES (Resources_Icons_Outline.png: 6 cols x 6 rows)
  {
    id: "wood",
    name: "Wood",
    category: "resource",
    description: "Sturdy timber chopped from trees. Used for crafting.",
    sellPrice: 4,
    buyPrice: 15,
    maxStack: 99,
    icon: { sheet: "resources", col: 0, row: 4 },
  },
  {
    id: "stone",
    name: "Stone",
    category: "resource",
    description: "Solid quarry stone mined from boulders.",
    sellPrice: 5,
    buyPrice: 20,
    maxStack: 99,
    icon: { sheet: "resources", col: 0, row: 5 },
  },
  {
    id: "fiber",
    name: "Plant Fiber",
    category: "resource",
    description: "Tough green fiber gathered from wild grass and bushes.",
    sellPrice: 3,
    maxStack: 99,
    icon: { sheet: "resources", col: 3, row: 4 },
  },
  {
    id: "copper_ore",
    name: "Copper Ore",
    category: "resource",
    description: "Warm reddish ore used to craft sprinklers and upgrade tools.",
    sellPrice: 18,
    maxStack: 99,
    icon: { sheet: "resources", col: 1, row: 1 },
  },
  {
    id: "iron_ore",
    name: "Iron Ore",
    category: "resource",
    description: "Strong metallic ore for quality sprinklers and iron tools.",
    sellPrice: 32,
    maxStack: 99,
    icon: { sheet: "resources", col: 1, row: 0 },
  },
  {
    id: "gold_ore",
    name: "Gold Ore",
    category: "resource",
    description: "Gleaming precious ore for gold tool upgrades.",
    sellPrice: 65,
    maxStack: 99,
    icon: { sheet: "resources", col: 1, row: 2 },
  },
  {
    id: "hay",
    name: "Hay",
    category: "resource",
    description: "Nutritious feed for chickens, cows, and sheep.",
    sellPrice: 10,
    buyPrice: 25,
    maxStack: 99,
    icon: { sheet: "crops", col: 6, row: 0 },
  },

  // FORAGEABLES
  {
    id: "forage_mushroom",
    name: "Forest Mushroom",
    category: "food",
    description: "An earthy wild mushroom. Restores energy when eaten.",
    sellPrice: 35,
    maxStack: 99,
    icon: { sheet: "food", col: 4, row: 0 },
    edibleEnergy: 28,
  },
  {
    id: "forage_berry",
    name: "Wild Berries",
    category: "food",
    description: "Sweet seasonal berries found around the valley.",
    sellPrice: 25,
    maxStack: 99,
    icon: { sheet: "food", col: 5, row: 8 },
    edibleEnergy: 22,
  },
  {
    id: "forage_flower",
    name: "Valley Blossom",
    category: "resource",
    description: "A cheerful wildflower with a gentle fragrance.",
    sellPrice: 30,
    maxStack: 99,
    icon: { sheet: "other", col: 0, row: 0 },
  },
  {
    id: "forage_shell",
    name: "Sea Crystal",
    category: "resource",
    description: "A shimmering blue ocean treasure washed up on the beach.",
    sellPrice: 55,
    maxStack: 99,
    icon: { sheet: "resources", col: 4, row: 0 },
  },

  // ANIMAL PRODUCTS
  {
    id: "egg",
    name: "Farm Egg",
    category: "animal_product",
    description: "A fresh egg laid by a happy chicken.",
    sellPrice: 65,
    maxStack: 99,
    icon: { sheet: "food", col: 6, row: 1 },
    edibleEnergy: 20,
  },
  {
    id: "milk",
    name: "Fresh Milk",
    category: "animal_product",
    description: "Creamy morning milk from your barn cows.",
    sellPrice: 135,
    maxStack: 99,
    icon: { sheet: "food", col: 7, row: 0 },
    edibleEnergy: 38,
  },
  {
    id: "wool",
    name: "Fluffy Wool",
    category: "animal_product",
    description: "Soft warm wool sheared from a happy sheep.",
    sellPrice: 170,
    maxStack: 99,
    icon: { sheet: "food", col: 6, row: 0 },
  },

  // PLACEABLE CRAFTABLES
  {
    id: "wood_fence",
    name: "Wood Fence",
    category: "placeable",
    description: "Connects automatically with neighboring fences to border your farm.",
    sellPrice: 5,
    maxStack: 99,
    icon: { sheet: "resources", col: 2, row: 4 },
    placeableKind: "wood_fence",
  },
  {
    id: "stone_path",
    name: "Stone Path",
    category: "placeable",
    description: "Decorative walkway tile that keeps weeds away.",
    sellPrice: 5,
    maxStack: 99,
    icon: { sheet: "resources", col: 0, row: 0 },
    placeableKind: "stone_path",
  },
  {
    id: "chest",
    name: "Shared Chest",
    category: "placeable",
    description: "Stores up to 24 item stacks shared with all friends on the farm.",
    sellPrice: 30,
    maxStack: 10,
    icon: { sheet: "decor", col: 0, row: 0 }, // Chest_Anim frame 0
    placeableKind: "chest",
  },
  {
    id: "basic_sprinkler",
    name: "Basic Sprinkler",
    category: "placeable",
    description: "Waters the 4 adjacent tiles (N/S/E/W) automatically every morning!",
    sellPrice: 90,
    maxStack: 20,
    icon: { sheet: "resources", col: 2, row: 1 },
    placeableKind: "basic_sprinkler",
  },
  {
    id: "quality_sprinkler",
    name: "Quality Sprinkler",
    category: "placeable",
    description: "Waters all 8 surrounding tiles (3×3) automatically every morning!",
    sellPrice: 200,
    maxStack: 20,
    icon: { sheet: "resources", col: 2, row: 0 },
    placeableKind: "quality_sprinkler",
  },
  {
    id: "scarecrow",
    name: "Scarecrow",
    category: "placeable",
    description: "A cheerful guardian that watches over nearby crops.",
    sellPrice: 35,
    maxStack: 10,
    icon: { sheet: "decor", col: 1, row: 0 }, // Scarecrows frame 0
    placeableKind: "scarecrow",
  },
  {
    id: "campfire",
    name: "Campfire",
    category: "placeable",
    description: "Casts a cozy crackling glow across your farm at night.",
    sellPrice: 25,
    maxStack: 10,
    icon: { sheet: "tools", col: 9, row: 0 },
    placeableKind: "campfire",
  },
  {
    id: "lantern_post",
    name: "Lantern Post",
    category: "placeable",
    description: "Tall glowing street lamp that lights pathways after dusk.",
    sellPrice: 40,
    maxStack: 10,
    icon: { sheet: "tools", col: 8, row: 0 },
    placeableKind: "lantern_post",
  },
];

// Dynamically build seed & harvest crop items from CROPS catalog
const CROP_ITEMS: ItemDef[] = CROPS.flatMap((crop) => [
  {
    id: crop.seedId,
    name: `${crop.name} Seeds`,
    category: "seed",
    description: `Plant in ${crop.seasons.join("/")}. Grows in ${crop.daysToGrow}d${
      crop.regrowDays ? ` (regrows every ${crop.regrowDays}d)` : ""
    }.`,
    sellPrice: Math.floor(crop.seedPrice / 2),
    buyPrice: crop.seedPrice,
    maxStack: 99,
    icon: { sheet: "crops", col: 1, row: crop.sheetRow },
    cropId: crop.id,
    seasons: crop.seasons,
  },
  {
    id: crop.harvestItemId,
    name: crop.name,
    category: "crop",
    description: `Freshly harvested ${crop.name.toLowerCase()}. Ship, sell, or eat (+${crop.edibleEnergy} energy).`,
    sellPrice: crop.sellPrice,
    maxStack: 99,
    icon: { sheet: "crops", col: 6, row: crop.sheetRow },
    cropId: crop.id,
    edibleEnergy: crop.edibleEnergy,
  },
]);

// Dynamically build fish items from FISH_CATALOG
const FISH_ITEMS: ItemDef[] = FISH_CATALOG.map((fish) => ({
  id: fish.id,
  name: fish.name,
  category: "fish",
  description: fish.description,
  sellPrice: fish.sellPrice,
  maxStack: 99,
  icon: { sheet: "food", col: fish.iconCol, row: 2 },
  edibleEnergy: fish.edibleEnergy,
}));

export const ALL_ITEMS: ItemDef[] = [...STATIC_ITEMS, ...CROP_ITEMS, ...FISH_ITEMS];

export const ITEMS_BY_ID: Record<string, ItemDef> = Object.fromEntries(
  ALL_ITEMS.map((item) => [item.id, item])
);

export function getItemDef(itemId: string): ItemDef | undefined {
  return ITEMS_BY_ID[itemId];
}
