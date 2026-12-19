import type { Appearance } from "@farm/shared";

export function getHairKey(style: number, color: string): string {
  const s = Math.max(1, Math.min(6, Math.floor(style) || 1));
  return `pl_hair_${s}_${color}`;
}

export function getHairPath(style: number, color: string): string {
  const s = Math.max(1, Math.min(6, Math.floor(style) || 1));
  return `/assets/sprites/player/head/hair_${s}/Hair_${s}_${color}.png`;
}

export function getShirtKey(style: string, color: string): string {
  return `pl_shirt_${style}_${color}`;
}

export function getShirtPath(style: string, color: string): string {
  switch (style) {
    case "lumberjack":
      return `/assets/sprites/player/chest/lumberjack_shirt/Lumberjack_Shirt_1_${color}.png`;
    case "og":
      return `/assets/sprites/player/chest/og_shirt/Shirt_1_${color}.png`;
    case "royal": {
      // Royal_Shirt does not have a Pink variant in pack; map gracefully to Purple
      const safeColor = color === "Pink" ? "Purple" : color;
      return `/assets/sprites/player/chest/royal_shirt/Royal_Shirt_1_${safeColor}.png`;
    }
    case "farmer":
    default:
      return `/assets/sprites/player/chest/farmer_shirt/Farmer_Shirt_1_${color}.png`;
  }
}

export function getPantsKey(color: string): string {
  return `pl_pants_${color}`;
}

export function getPantsPath(color: string): string {
  return `/assets/sprites/player/legs/farmer_pants/Farmer_Pants_1_${color}.png`;
}

export function getShoesKey(color: string): string {
  return `pl_shoes_${color}`;
}

export function getShoesPath(color: string): string {
  return `/assets/sprites/player/feet/Shoes_1_${color}.png`;
}

export function getAppearanceLayerPaths(a: Appearance): string[] {
  const list = [
    "/assets/sprites/player/player_base/Player_Base_animations.png",
    getShoesPath(a.shoeColor),
    getPantsPath(a.pantsColor),
    getShirtPath(a.shirtStyle, a.shirtColor),
    getHairPath(a.hairStyle, a.hairColor),
  ];
  if (a.hasHat) {
    list.push("/assets/sprites/player/accessories/Farmer_Hat_1.png");
  }
  return list;
}
