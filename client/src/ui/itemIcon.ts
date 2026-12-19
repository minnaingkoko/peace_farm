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
};

/**
 * Renders an authentic crisp pixel-art icon element cropped directly from the Cute Fantasy spritesheets.
 */
export function renderItemIconHtml(itemId: string, sizePx = 32): string {
  const def = getItemDef(itemId);
  if (!def) return "";

  // Special case: Scarecrow icon uses Scarecrows.png
  if (def.icon.sheet === "decor" && def.icon.col === 1) {
    const scale = sizePx / 32;
    return `<span class="px-icon" style="width:${sizePx}px;height:${sizePx}px;background-image:url('/assets/sprites/outdoor_decor/Scarecrows.png');background-size:${160 * scale}px ${32 * scale}px;background-position:0 0;"></span>`;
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
