import type { CraftingRecipe, Season } from "../types.ts";
import { getCropsForSeason } from "./crops.ts";
import { ITEMS_BY_ID } from "./items.ts";

export const CRAFTING_RECIPES: CraftingRecipe[] = [
  {
    id: "craft_wood_fence",
    outputItemId: "wood_fence",
    outputQty: 2,
    name: "Wood Fence (×2)",
    description: "Tidy wooden fencing that auto-connects.",
    ingredients: [{ itemId: "wood", qty: 2 }],
  },
  {
    id: "craft_stone_path",
    outputItemId: "stone_path",
    outputQty: 2,
    name: "Stone Path (×2)",
    description: "Cobble walkway tile for your farm.",
    ingredients: [{ itemId: "stone", qty: 2 }],
  },
  {
    id: "craft_chest",
    outputItemId: "chest",
    outputQty: 1,
    name: "Shared Chest",
    description: "24-slot co-op storage chest.",
    ingredients: [{ itemId: "wood", qty: 20 }],
  },
  {
    id: "craft_scarecrow",
    outputItemId: "scarecrow",
    outputQty: 1,
    name: "Scarecrow",
    description: "Protects crops in an 8-tile radius from crows.",
    ingredients: [
      { itemId: "wood", qty: 15 },
      { itemId: "fiber", qty: 10 },
    ],
  },
  {
    id: "craft_campfire",
    outputItemId: "campfire",
    outputQty: 1,
    name: "Campfire",
    description: "Warm flickering light for cozy nights.",
    ingredients: [
      { itemId: "wood", qty: 8 },
      { itemId: "stone", qty: 6 },
    ],
  },
  {
    id: "craft_lantern_post",
    outputItemId: "lantern_post",
    outputQty: 1,
    name: "Lantern Post",
    description: "Illuminates farm paths after sunset.",
    ingredients: [
      { itemId: "wood", qty: 8 },
      { itemId: "copper_ore", qty: 2 },
    ],
  },
  {
    id: "craft_basic_sprinkler",
    outputItemId: "basic_sprinkler",
    outputQty: 1,
    name: "Basic Sprinkler",
    description: "Auto-waters 4 adjacent tiles (N/S/E/W) each morning.",
    ingredients: [
      { itemId: "copper_ore", qty: 3 },
      { itemId: "stone", qty: 5 },
    ],
  },
  {
    id: "craft_quality_sprinkler",
    outputItemId: "quality_sprinkler",
    outputQty: 1,
    name: "Quality Sprinkler",
    description: "Auto-waters all 8 surrounding tiles (3×3) each morning.",
    ingredients: [
      { itemId: "iron_ore", qty: 4 },
      { itemId: "gold_ore", qty: 1 },
      { itemId: "copper_ore", qty: 2 },
    ],
  },
];

export interface ShopStockItem {
  itemId: string;
  price: number;
  tag: string;
}

export function getGeneralStoreStock(season: Season): ShopStockItem[] {
  const seasonalSeeds: ShopStockItem[] = getCropsForSeason(season).map((crop) => ({
    itemId: crop.seedId,
    price: crop.seedPrice,
    tag: `${crop.daysToGrow}d${crop.regrowDays ? ` · regrows ${crop.regrowDays}d` : ""}`,
  }));

  const supplies: ShopStockItem[] = [
    { itemId: "hay", price: ITEMS_BY_ID.hay.buyPrice ?? 25, tag: "Animal Feed" },
    { itemId: "wood", price: ITEMS_BY_ID.wood.buyPrice ?? 15, tag: "Material" },
    { itemId: "stone", price: ITEMS_BY_ID.stone.buyPrice ?? 20, tag: "Material" },
  ];

  return [...seasonalSeeds, ...supplies];
}

export function getBakeryStock(): ShopStockItem[] {
  return [
    { itemId: "fried_egg", price: ITEMS_BY_ID.fried_egg.buyPrice ?? 65, tag: "+45 EN" },
    { itemId: "farm_cheese", price: ITEMS_BY_ID.farm_cheese.buyPrice ?? 95, tag: "+58 EN" },
    { itemId: "wild_honey", price: ITEMS_BY_ID.wild_honey.buyPrice ?? 120, tag: "+72 EN" },
    { itemId: "apple_cider", price: ITEMS_BY_ID.apple_cider.buyPrice ?? 145, tag: "+90 EN" },
  ];
}
