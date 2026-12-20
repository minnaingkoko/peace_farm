import { getItemDef } from "@farm/shared";

interface SheetMeta {
  url: string;
  w: number;
  h: number;
  cw: number;
  ch: number;
}

const SHEETS: Record<string, SheetMeta> = {
  tools: { url: "/assets/sprites/icons/outline/Tool_Icons_Outline.png", w: 160, h: 16, cw: 16, ch: 16 },
  resources: { url: "/assets/sprites/icons/outline/Resources_Icons_Outline.png", w: 96, h: 96, cw: 16, ch: 16 },
  food: { url: "/assets/sprites/icons/outline/Food_Icons_Outline.png", w: 128, h: 192, cw: 16, ch: 16 },
  other: { url: "/assets/sprites/icons/outline/Other_Icons_Outline.png", w: 80, h: 48, cw: 16, ch: 16 },
  crops: { url: "/assets/sprites/crops/Crops.png", w: 112, h: 704, cw: 16, ch: 32 },
  decor: { url: "/assets/sprites/buildings/house_decor/Chest_Anim.png", w: 96, h: 16, cw: 16, ch: 16 },
  gold_chest: { url: "/assets/sprites/buildings/house_decor/Golden_Chest_Anim.png", w: 96, h: 16, cw: 16, ch: 16 },
  sign: { url: "/assets/sprites/outdoor_decor/Signs.png", w: 96, h: 528, cw: 16, ch: 16 },
};

export type UiSpriteKind =
  | "spring"
  | "summer"
  | "autumn"
  | "winter"
  | "sunny"
  | "rain"
  | "windy"
  | "snow"
  | "gold"
  | "sign"
  | "chest"
  | "gold_chest"
  | "rod"
  | "fish"
  | "pickaxe"
  | "egg"
  | "milk"
  | "carrot"
  | "flower"
  | "sunflower"
  | "apple"
  | "seed"
  | "water";

const UI_SPRITE_MAP: Record<UiSpriteKind, { sheet: keyof typeof SHEETS; col: number; row: number }> = {
  spring: { sheet: "other", col: 2, row: 0 }, // Pink blossom
  summer: { sheet: "food", col: 0, row: 8 }, // Bright sunflower
  autumn: { sheet: "resources", col: 3, row: 4 }, // Golden autumn leaf
  winter: { sheet: "resources", col: 4, row: 0 }, // Ice crystal
  sunny: { sheet: "food", col: 0, row: 8 }, // Warm golden sunflower
  rain: { sheet: "resources", col: 3, row: 0 }, // Blue water droplets
  windy: { sheet: "resources", col: 3, row: 4 }, // Drifting leaf
  snow: { sheet: "resources", col: 4, row: 0 }, // Snow crystal
  gold: { sheet: "resources", col: 2, row: 2 }, // Gold ingot
  sign: { sheet: "sign", col: 0, row: 0 }, // Wooden signpost
  chest: { sheet: "decor", col: 0, row: 0 }, // Wooden chest
  gold_chest: { sheet: "gold_chest", col: 0, row: 0 }, // Golden shipping chest
  rod: { sheet: "tools", col: 7, row: 0 }, // Fishing rod
  fish: { sheet: "food", col: 0, row: 2 }, // Blue fish
  pickaxe: { sheet: "tools", col: 2, row: 0 }, // Pickaxe
  egg: { sheet: "food", col: 6, row: 1 }, // Farm egg
  milk: { sheet: "food", col: 7, row: 0 }, // Milk bottle
  carrot: { sheet: "food", col: 2, row: 4 }, // Fresh carrot
  flower: { sheet: "other", col: 0, row: 0 }, // Red blossom
  sunflower: { sheet: "food", col: 0, row: 8 }, // Sunflower
  apple: { sheet: "food", col: 6, row: 3 }, // Red apple
  seed: { sheet: "food", col: 1, row: 3 }, // Seed pouch
  water: { sheet: "tools", col: 6, row: 0 }, // Watering can
};

/**
 * Renders an authentic crisp pixel-art UI icon cropped directly from Cute Fantasy sheets (zero OS emojis!).
 */
export function renderUiSpriteHtml(kind: UiSpriteKind, sizePx = 16): string {
  const spec = UI_SPRITE_MAP[kind];
  if (!spec) return "";
  const meta = SHEETS[spec.sheet];
  const scale = sizePx / meta.cw;
  const bgW = meta.w * scale;
  const bgH = meta.h * scale;
  const posX = -(spec.col * meta.cw * scale);
  const posY = -(spec.row * meta.ch * scale);
  return `<span class="px-icon" style="width:${sizePx}px;height:${sizePx}px;background-image:url('${meta.url}');background-size:${bgW}px ${bgH}px;background-position:${posX}px ${posY}px;"></span>`;
}

/**
 * Renders an authentic crisp pixel-art item icon cropped directly from the Cute Fantasy spritesheets.
 */
export function renderItemIconHtml(itemId: string, sizePx = 32): string {
  const def = getItemDef(itemId);
  if (!def) return "";

  // Special case: Scarecrow icon uses Scarecrows.png
  if (def.icon.sheet === "decor" && def.icon.col === 1) {
    const scale = sizePx / 32;
    return `<span class="px-icon" style="width:${sizePx}px;height:${sizePx}px;background-image:url('/assets/sprites/outdoor_decor/Scarecrows.png');background-size:${160 * scale}px ${32 * scale}px;background-position:0 0;"></span>`;
  }

  // Real Kenmi bubbling stone water-fountain sprinkler icons (256x48 sheet = 8 frames of 32x48; replaces plain Copper/Iron bars!)
  if (itemId === "basic_sprinkler" || itemId === "quality_sprinkler") {
    const scale = sizePx / 32;
    const toneFilter =
      itemId === "basic_sprinkler"
        ? "filter:sepia(0.42) saturate(1.3) hue-rotate(-14deg);"
        : "filter:brightness(1.08) saturate(1.25);";
    return `<span class="px-icon" style="width:${sizePx}px;height:${sizePx}px;background-image:url('/assets/sprites/outdoor_decor/outdoor_decor_animations/other_animations/Fountain_Anim.png');background-size:${256 * scale}px ${48 * scale}px;background-position:0 ${-11 * scale}px;${toneFilter}"></span>`;
  }

  const meta = SHEETS[def.icon.sheet] || SHEETS.resources;
  const scale = sizePx / meta.cw;
  const bgW = meta.w * scale;
  const bgH = meta.h * scale;
  const posX = -(def.icon.col * meta.cw * scale);
  // For 16x32 Crops.png cells, show bottom 16x16 crop/packet neatly centered
  const yOffset = meta.ch === 32 ? 12 : 0;
  const posY = -((def.icon.row * meta.ch + yOffset) * scale);

  return `<span class="px-icon" style="width:${sizePx}px;height:${sizePx}px;background-image:url('${meta.url}');background-size:${bgW}px ${bgH}px;background-position:${posX}px ${posY}px;"></span>`;
}
