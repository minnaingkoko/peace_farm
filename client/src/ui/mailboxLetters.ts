import type { MailboxPayload } from "@farm/shared";
import type { UiSpriteKind } from "./itemIcon.ts";

export interface MailLetter {
  id: string;
  sender: string;
  icon: UiSpriteKind;
  subject: string;
  body: string;
  signOff: string;
}

const READ_KEY = "meadowbrook_read_mail_v1";

export function loadReadMailIds(): Set<string> {
  try {
    const raw = localStorage.getItem(READ_KEY);
    if (raw) return new Set(JSON.parse(raw) as string[]);
  } catch {
    // ignore
  }
  return new Set();
}

export function markMailRead(ids: string[]): void {
  try {
    const set = loadReadMailIds();
    for (const id of ids) set.add(id);
    localStorage.setItem(READ_KEY, JSON.stringify(Array.from(set)));
  } catch {
    // ignore
  }
}

export function getLettersForFarm(ctx: MailboxPayload): MailLetter[] {
  const letters: MailLetter[] = [
    {
      id: "welcome_day1",
      sender: "Farmer Bob",
      icon: "seed",
      subject: `Welcome to ${ctx.farmName}!`,
      body: `Glad to see folks fixing up the valley! Your starter chest inside the Farmhouse has extra seeds and snacks. Till grass with your Hoe, plant seeds, and water daily. Drop harvests in the Shipping Bin—or come visit Blossom Town to the East!`,
      signOff: "— Bob, Blossom Market",
    },
  ];

  if (ctx.weather === "rain") {
    letters.push({
      id: `rain_${ctx.year}_${ctx.season}_${ctx.day}`,
      sender: "Fisherman Fin",
      icon: "fish",
      subject: "Rainy Day Bite!",
      body: `Ahoy! Rain's keeping your crops watered today, so grab your Fishing Rod and walk South to Sunny Cove Pier. Fish love biting in the rain—and I pay +10% extra for every catch!`,
      signOff: "— Fin, Sunny Cove",
    });
  }

  if (ctx.day >= 2 || ctx.year > 1) {
    letters.push({
      id: "jack_pasture",
      sender: "Blacksmith Jack",
      icon: "pickaxe",
      subject: "Ring the Bell & Upgrade Tools",
      body: `Ring the wooden Farm Bell by your pasture gate anytime to call your chickens, cows, and sheep right over for petting and morning eggs or milk. Bring me Copper, Iron, or Gold Ore in Blossom Town whenever you want multi-tile tools!`,
      signOff: "— Jack, Forge & Ranch",
    });
  }

  if (ctx.season === "summer") {
    letters.push({
      id: `summer_${ctx.year}`,
      sender: "Farmer Bob",
      icon: "sunflower",
      subject: "Summer Seeds Are In!",
      body: `Summer's arrived in the valley! Melons, Blueberries, Corn, and Sunflowers are freshly stocked at Blossom Market. Remember: Blueberries and Corn keep producing all season long!`,
      signOff: "— Bob",
    });
  } else if (ctx.season === "autumn") {
    letters.push({
      id: `autumn_${ctx.year}`,
      sender: "Farmer Bob",
      icon: "autumn",
      subject: "Autumn Harvest Season",
      body: `Crisp golden leaves mean Pumpkin and Cranberry season! Pumpkins fetch a huge price in the Shipping Bin, and Cranberries regrow every few days.`,
      signOff: "— Bob",
    });
  } else if (ctx.season === "winter") {
    letters.push({
      id: `winter_${ctx.year}`,
      sender: "Blacksmith Jack",
      icon: "winter",
      subject: "Cozy Winter Chores",
      body: `Snow's too frosty for field crops, so it's the best season to gather ore, craft Quality Sprinklers, tend your animals, and fish down at Sunny Cove!`,
      signOff: "— Jack",
    });
  }

  return letters;
}

export function hasUnreadMail(ctx: MailboxPayload): boolean {
  const read = loadReadMailIds();
  return getLettersForFarm(ctx).some((l) => !read.has(l.id));
}
