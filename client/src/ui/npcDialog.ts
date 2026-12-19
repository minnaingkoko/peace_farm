import type { Season, Weather } from "@farm/shared";
import type { UiSpriteKind } from "./itemIcon.ts";

export interface NpcDialogProfile {
  spritePath: string;
  roleTitle: string;
  shopButtonLabel: string;
  shopIcon: UiSpriteKind;
  portraitBg: string;
}

export const NPC_PROFILES: Record<string, NpcDialogProfile> = {
  npc_farmer_bob: {
    spritePath: "/assets/sprites/npcs/Farmer_Bob.png",
    roleTitle: "General Store",
    shopButtonLabel: "Seed Shop",
    shopIcon: "seed",
    portraitBg: "radial-gradient(circle at 50% 58%, #9ad470 0%, #528e42 100%)",
  },
  npc_lumberjack_jack: {
    spritePath: "/assets/sprites/npcs/Lumberjack_Jack.png",
    roleTitle: "Forge & Ranch",
    shopButtonLabel: "Forge & Ranch",
    shopIcon: "pickaxe",
    portraitBg: "radial-gradient(circle at 50% 58%, #d99b66 0%, #7d4525 100%)",
  },
  npc_fisherman_fin: {
    spritePath: "/assets/sprites/npcs/Fisherman_Fin.png",
    roleTitle: "Tackle Cabin",
    shopButtonLabel: "Fish Market",
    shopIcon: "fish",
    portraitBg: "radial-gradient(circle at 50% 58%, #77c6eb 0%, #2d6fa3 100%)",
  },
  npc_chef_chloe: {
    spritePath: "/assets/sprites/npcs/Chef_Chloe.png",
    roleTitle: "Village Bakery",
    shopButtonLabel: "Bakery Menu",
    shopIcon: "apple",
    portraitBg: "radial-gradient(circle at 50% 58%, #f5b3c4 0%, #a84964 100%)",
  },
};

export interface DialogContext {
  season: Season;
  weather: Weather;
  minutesOfDay: number;
  farmName: string;
}

/**
 * Generates warm, concise Stardew-style seasonal & weather-aware dialogue lines for each villager.
 */
export function buildNpcConversation(npcId: string, ctx: DialogContext): string[] {
  const { season, weather, minutesOfDay, farmName } = ctx;
  const isMorning = minutesOfDay < 9 * 60 + 30;
  const isEvening = minutesOfDay >= 18 * 60;
  const lines: string[] = [];

  if (npcId === "npc_farmer_bob") {
    if (weather === "rain") {
      lines.push("Rainy days are a farmer's best friend—no watering needed today!");
    } else if (weather === "snow") {
      lines.push("Brr! Good weather to tidy up the farmhouse and plan next Spring.");
    } else if (isMorning) {
      lines.push(`Good morning! The stalls at Blossom Market are freshly stocked for ${farmName}.`);
    } else if (isEvening) {
      lines.push("What a lovely evening in the square. Don't forget to drop crops in your Shipping Bin!");
    } else if (season === "spring") {
      lines.push("Spring petals are drifting through town! Turnips and Strawberries love this soil.");
    } else if (season === "summer") {
      lines.push("Nothing beats Summer sunshine. Melons and Blueberries fetch a fine price!");
    } else if (season === "autumn") {
      lines.push("Crisp Autumn air! Pumpkins and Cranberries are the pride of the harvest.");
    } else {
      lines.push("Winter is quiet, so it's the best time to mine ore and upgrade your tools.");
    }

    lines.push(
      "If you and your friends plant together, you can harvest a whole field before noon.",
      "Strawberries, Blueberries, and Cranberries keep regrowing after your first harvest!",
      "Always keep a bundle of Hay handy if you have hungry animals waiting in your pasture.",
      "Feel free to peek into our family parlor through the archway—my piano still sounds sweet!"
    );
  } else if (npcId === "npc_chef_chloe") {
    if (weather === "rain") {
      lines.push("Rain tapping on the roof makes the oven feel extra cozy! Want a cup of Spiced Apple Cider?");
    } else if (weather === "snow") {
      lines.push("Come warm up by the brick ovens! Nothing beats hot cider on a snowy day.");
    } else if (isMorning) {
      lines.push(`Good morning! I just pulled fresh cheese and fried eggs off the skillet for ${farmName}.`);
    } else if (isEvening) {
      lines.push("Evening baking smells wonderful across the bridge. Stock up on snacks before tomorrow's work!");
    } else {
      lines.push("Welcome to my kitchen! Homemade food fills your energy right back up in the fields.");
    }

    lines.push(
      "Try eating a Sunny Fried Egg or Wild Honey Jar right from your hotbar whenever your energy runs low!",
      "My cottage sits just over the stone bridge—I love listening to the river while kneading dough.",
      "Feel free to strum my acoustic guitar in the corner while your cider cools!",
      "Bring by any fresh produce or eggs you want to sell—I'm always baking something new."
    );
  } else if (npcId === "npc_lumberjack_jack") {
    if (weather === "rain") {
      lines.push("The forge stays nice and toasty when it rains. Perfect day to hammer copper!");
    } else if (weather === "snow") {
      lines.push("Cold iron needs a hot fire. Bring me ore anytime you want stronger gear.");
    } else if (isMorning) {
      lines.push("Up early, eh? Swing by the anvil whenever your tools need an upgrade.");
    } else if (isEvening) {
      lines.push("Putting away the hammer soon. Make sure your chickens and cows are tucked in!");
    } else {
      lines.push(`Heard good things about ${farmName}! Need sturdy tools or a new farm animal?`);
    }

    lines.push(
      "Upgrading to Copper, Iron, or Gold lets your Hoe and Watering Can reach multiple tiles at once.",
      "Keep an eye out for copper, iron, and gold rocks scattered along the edges of your farm.",
      "Pet your chickens, cows, and sheep every day—happy animals love seeing friendly farmers!",
      "A sheep's fluffy wool sells for a handsome pouch of gold at the end of the day."
    );
  } else {
    if (weather === "rain") {
      lines.push("Ahoy! Fish love surfacing in the rain—grab your rod and head down the pier!");
    } else if (weather === "windy") {
      lines.push("Salty breeze off the cove today! Keeps the gulls dancing above the waves.");
    } else if (isMorning) {
      lines.push("Nothing like the morning tide at Sunny Cove. The sea's calm and full of fish.");
    } else if (isEvening) {
      lines.push("Watch the lantern light shimmer on the pier... best fishing hour of the day!");
    } else {
      lines.push("Ahoy there! Cast off the wooden pier anytime—I pay +10% extra for fresh fish.");
    }

    lines.push(
      "Pond, river, and ocean waters each hide different fish. Try casting in Blossom Town too!",
      "Keep the fish steady inside your green reel bar—gentle taps work better than holding tight.",
      "Sea crystals wash up along the sandy shore every morning. Easy coin if you spot them!",
      "Whenever your pockets are full of fresh catches, bring them right over to me."
    );
  }

  return lines;
}
