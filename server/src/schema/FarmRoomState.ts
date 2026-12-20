import { Schema, type, MapSchema, ArraySchema } from "@colyseus/schema";
import {
  DAY_START_MIN,
  DEFAULT_APPEARANCE,
  MAX_ENERGY,
  MAX_WATER_CAN,
  STARTING_GOLD,
} from "@farm/shared";

export class InventorySlot extends Schema {
  @type("string") itemId: string = "";
  @type("number") qty: number = 0;
}

export class PlayerAppearanceState extends Schema {
  @type("number") hairStyle: number = DEFAULT_APPEARANCE.hairStyle;
  @type("string") hairColor: string = DEFAULT_APPEARANCE.hairColor;
  @type("string") shirtStyle: string = DEFAULT_APPEARANCE.shirtStyle;
  @type("string") shirtColor: string = DEFAULT_APPEARANCE.shirtColor;
  @type("string") pantsColor: string = DEFAULT_APPEARANCE.pantsColor;
  @type("string") shoeColor: string = DEFAULT_APPEARANCE.shoeColor;
  @type("boolean") hasHat: boolean = DEFAULT_APPEARANCE.hasHat;
}

export class PlayerState extends Schema {
  @type("string") sessionId: string = "";
  @type("string") playerId: string = "";
  @type("string") name: string = "Farmer";
  @type("string") zone: string = "farm";
  @type("number") x: number = 8 * 16 + 8;
  @type("number") y: number = 11 * 16 + 8;
  @type("string") facing: string = "down";
  @type("string") anim: string = "idle";
  @type("number") actionSeq: number = 0;
  @type("number") toolTier: number = 0;
  @type("number") waterCharges: number = MAX_WATER_CAN;
  @type("number") energy: number = MAX_ENERGY;
  @type("number") maxEnergy: number = MAX_ENERGY;
  @type("boolean") inBed: boolean = false;
  @type("string") emote: string = "";
  @type("number") emoteSeq: number = 0;
  @type("number") selectedSlot: number = 0;
  @type(PlayerAppearanceState) appearance = new PlayerAppearanceState();
  @type([InventorySlot]) inventory = new ArraySchema<InventorySlot>();
}

export class TileFarmState extends Schema {
  @type("number") tx: number = 0;
  @type("number") ty: number = 0;
  @type("boolean") watered: boolean = false;
  @type("string") cropId: string = "";
  @type("number") stage: number = 0; // 0..3
  @type("number") daysGrown: number = 0;
  @type("boolean") regrowing: boolean = false;
}

export class WorldObjectState extends Schema {
  @type("string") id: string = "";
  @type("string") zone: string = "farm";
  @type("string") kind: string = "tree_oak";
  @type("number") tx: number = 0;
  @type("number") ty: number = 0;
  @type("number") hp: number = 4;
  @type("number") maxHp: number = 4;
  @type("number") variant: number = 0;
  @type("number") crowsScared: number = 0;
  @type("string") chestId: string = "";
  @type("string") itemId: string = "";
}

export class ChestState extends Schema {
  @type("string") id: string = "";
  @type("string") zone: string = "farm";
  @type("number") tx: number = 0;
  @type("number") ty: number = 0;
  @type([InventorySlot]) slots = new ArraySchema<InventorySlot>();
}

export class AnimalState extends Schema {
  @type("string") id: string = "";
  @type("string") kind: string = "chicken";
  @type("string") name: string = "Clucky";
  @type("number") variant: number = 1;
  @type("number") x: number = 0;
  @type("number") y: number = 0;
  @type("string") facing: string = "left";
  @type("string") anim: string = "idle";
  @type("boolean") pettedToday: boolean = false;
  @type("boolean") fedToday: boolean = false;
  @type("boolean") hasProduce: boolean = false;
  @type("number") friendship: number = 0;
}

export class DroppedItemState extends Schema {
  @type("string") id: string = "";
  @type("string") zone: string = "farm";
  @type("number") x: number = 0;
  @type("number") y: number = 0;
  @type("string") itemId: string = "";
  @type("number") qty: number = 1;
  @type("number") spawnedAt: number = 0;
}

export class CrowState extends Schema {
  @type("string") id: string = "";
  @type("number") x: number = 0;
  @type("number") y: number = 0;
  @type("number") targetTx: number = 0;
  @type("number") targetTy: number = 0;
  /** "swoop" | "pecking" | "scared" | "flee" */
  @type("string") phase: string = "swoop";
  @type("string") facing: string = "left";
  /** 0..1 progress while actively eating an unprotected seed/plant */
  @type("number") eatProgress: number = 0;
}

export class FarmRoomState extends Schema {
  @type("string") roomCode: string = "";
  @type("string") farmName: string = "Meadowbrook Farm";
  @type("number") day: number = 1;
  @type("string") season: string = "spring";
  @type("number") year: number = 1;
  @type("number") minutesOfDay: number = DAY_START_MIN;
  @type("string") weather: string = "sunny";
  @type("number") gold: number = STARTING_GOLD;
  @type("number") hayStock: number = 6;
  @type("number") sleepingCount: number = 0;
  @type("number") totalPlayers: number = 0;
  @type("number") shippingCount: number = 0;

  @type({ map: PlayerState }) players = new MapSchema<PlayerState>();
  @type({ map: TileFarmState }) tilledTiles = new MapSchema<TileFarmState>();
  @type({ map: WorldObjectState }) worldObjects = new MapSchema<WorldObjectState>();
  @type({ map: ChestState }) chests = new MapSchema<ChestState>();
  @type({ map: AnimalState }) animals = new MapSchema<AnimalState>();
  @type({ map: DroppedItemState }) droppedItems = new MapSchema<DroppedItemState>();
  @type({ map: CrowState }) crows = new MapSchema<CrowState>();
}
