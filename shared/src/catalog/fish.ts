import type { FishDef, Season, Weather, ZoneId } from "../types.ts";

/**
 * 8 Fish species corresponding to Food_Icons_Outline.png Row 2 (cols 0..7)
 */
export const FISH_CATALOG: FishDef[] = [
  {
    id: "fish_blue_trout",
    name: "Blue Trout",
    description: "A lively freshwater trout common in farm ponds and rivers.",
    iconCol: 0,
    zones: ["farm", "town"],
    seasons: ["spring", "summer", "autumn", "winter"],
    difficulty: 1,
    sellPrice: 55,
    edibleEnergy: 22,
    minInches: 8,
    maxInches: 18,
  },
  {
    id: "fish_cyan_minnow",
    name: "Sparkling Minnow",
    description: "Small, quick, and fond of sunny shallows.",
    iconCol: 1,
    zones: ["farm", "town", "beach"],
    seasons: ["spring", "summer"],
    difficulty: 1,
    sellPrice: 40,
    edibleEnergy: 15,
    minInches: 4,
    maxInches: 10,
  },
  {
    id: "fish_deep_bass",
    name: "Ocean Bass",
    description: "A strong saltwater swimmer caught off the beach pier.",
    iconCol: 2,
    zones: ["beach"],
    seasons: ["spring", "summer", "autumn", "winter"],
    difficulty: 2,
    sellPrice: 85,
    edibleEnergy: 28,
    minInches: 12,
    maxInches: 26,
  },
  {
    id: "fish_green_carp",
    name: "Mossy Carp",
    description: "A relaxed bottom-feeder that loves lilypad ponds.",
    iconCol: 3,
    zones: ["farm", "town"],
    seasons: ["spring", "autumn", "winter"],
    difficulty: 1,
    sellPrice: 48,
    edibleEnergy: 20,
    minInches: 10,
    maxInches: 22,
  },
  {
    id: "fish_river_perch",
    name: "River Perch",
    description: "Striped river fish prized by town chefs.",
    iconCol: 4,
    zones: ["town"],
    seasons: ["spring", "summer", "autumn"],
    difficulty: 2,
    sellPrice: 75,
    edibleEnergy: 25,
    minInches: 9,
    maxInches: 20,
  },
  {
    id: "fish_red_snapper",
    name: "Red Snapper",
    description: "A vibrant coastal fish that bites best in rain.",
    iconCol: 5,
    zones: ["beach"],
    seasons: ["summer", "autumn", "spring"],
    difficulty: 3,
    sellPrice: 120,
    edibleEnergy: 32,
    minInches: 14,
    maxInches: 28,
  },
  {
    id: "fish_golden_koi",
    name: "Golden Koi",
    description: "A rare, shimmering beauty found in peaceful waters.",
    iconCol: 6,
    zones: ["farm", "town", "beach"],
    seasons: ["spring", "summer", "autumn", "winter"],
    difficulty: 4,
    sellPrice: 220,
    edibleEnergy: 45,
    minInches: 16,
    maxInches: 32,
  },
  {
    id: "fish_midnight_catfish",
    name: "Rain Catfish",
    description: "A whiskered river giant that surfaces during rainy days.",
    iconCol: 7,
    zones: ["farm", "town"],
    seasons: ["spring", "summer", "autumn"],
    rainOnly: true,
    difficulty: 4,
    sellPrice: 195,
    edibleEnergy: 40,
    minInches: 18,
    maxInches: 38,
  },
];

export const FISH_BY_ID: Record<string, FishDef> = Object.fromEntries(
  FISH_CATALOG.map((f) => [f.id, f])
);

export function rollFishForLocation(zone: ZoneId, season: Season, weather: Weather): FishDef {
  const candidates = FISH_CATALOG.filter((f) => {
    if (!f.zones.includes(zone)) return false;
    if (!f.seasons.includes(season)) return false;
    if (f.rainOnly && weather !== "rain") return false;
    return true;
  });
  const pool = candidates.length > 0 ? candidates : [FISH_CATALOG[0]];
  // Weight rarer (higher difficulty) fish slightly lower
  const weights = pool.map((f) => (f.difficulty >= 4 ? 1 : f.difficulty === 3 ? 2 : 4));
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[0];
}
