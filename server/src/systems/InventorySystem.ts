import { ArraySchema } from "@colyseus/schema";
import { CHEST_SIZE, getItemDef, INVENTORY_SIZE } from "@farm/shared";
import { InventorySlot } from "../schema/FarmRoomState.ts";

export function createEmptySlots(size: number): ArraySchema<InventorySlot> {
  const arr = new ArraySchema<InventorySlot>();
  for (let i = 0; i < size; i++) {
    arr.push(new InventorySlot());
  }
  return arr;
}

export function createStarterInventory(): ArraySchema<InventorySlot> {
  const slots = createEmptySlots(INVENTORY_SIZE);
  const starter: Array<[string, number]> = [
    ["tool_hoe", 1],
    ["tool_watering_can", 1],
    ["tool_axe", 1],
    ["tool_pickaxe", 1],
    ["tool_fishing_rod", 1],
    ["seed_parsnip", 8],
    ["seed_carrot", 4],
  ];
  starter.forEach(([itemId, qty], idx) => {
    slots[idx].itemId = itemId;
    slots[idx].qty = qty;
  });
  return slots;
}

export function createStarterChestSlots(): ArraySchema<InventorySlot> {
  const slots = createEmptySlots(CHEST_SIZE);
  const starter: Array<[string, number]> = [
    ["wood", 15],
    ["stone", 10],
    ["hay", 6],
    ["seed_wheat", 6],
  ];
  starter.forEach(([itemId, qty], idx) => {
    slots[idx].itemId = itemId;
    slots[idx].qty = qty;
  });
  return slots;
}

export function countItem(slots: ArraySchema<InventorySlot>, itemId: string): number {
  let total = 0;
  for (let i = 0; i < slots.length; i++) {
    if (slots[i].itemId === itemId) total += slots[i].qty;
  }
  return total;
}

/** Returns quantity NOT added (0 = all added cleanly) */
export function addItem(
  slots: ArraySchema<InventorySlot>,
  itemId: string,
  qty: number
): number {
  if (qty <= 0) return 0;
  const def = getItemDef(itemId);
  const maxStack = def?.maxStack ?? 99;
  let remaining = qty;

  // Stack onto existing matching slots first
  if (maxStack > 1) {
    for (let i = 0; i < slots.length && remaining > 0; i++) {
      const s = slots[i];
      if (s.itemId === itemId && s.qty < maxStack) {
        const take = Math.min(remaining, maxStack - s.qty);
        s.qty += take;
        remaining -= take;
      }
    }
  }

  // Fill empty slots
  for (let i = 0; i < slots.length && remaining > 0; i++) {
    const s = slots[i];
    if (!s.itemId || s.qty <= 0) {
      const take = Math.min(remaining, maxStack);
      s.itemId = itemId;
      s.qty = take;
      remaining -= take;
    }
  }
  return remaining;
}

export function removeItem(
  slots: ArraySchema<InventorySlot>,
  itemId: string,
  qty: number
): boolean {
  if (qty <= 0) return true;
  if (countItem(slots, itemId) < qty) return false;
  let remaining = qty;
  for (let i = slots.length - 1; i >= 0 && remaining > 0; i--) {
    const s = slots[i];
    if (s.itemId === itemId) {
      const take = Math.min(remaining, s.qty);
      s.qty -= take;
      remaining -= take;
      if (s.qty <= 0) {
        s.itemId = "";
        s.qty = 0;
      }
    }
  }
  return true;
}

export function consumeFromSlot(
  slots: ArraySchema<InventorySlot>,
  slotIndex: number,
  qty: number = 1
): boolean {
  if (slotIndex < 0 || slotIndex >= slots.length) return false;
  const s = slots[slotIndex];
  if (!s.itemId || s.qty < qty) return false;
  s.qty -= qty;
  if (s.qty <= 0) {
    s.itemId = "";
    s.qty = 0;
  }
  return true;
}

export function swapOrMergeSlots(
  fromSlots: ArraySchema<InventorySlot>,
  fromIdx: number,
  toSlots: ArraySchema<InventorySlot>,
  toIdx: number
): boolean {
  if (
    fromIdx < 0 ||
    fromIdx >= fromSlots.length ||
    toIdx < 0 ||
    toIdx >= toSlots.length
  ) {
    return false;
  }
  if (fromSlots === toSlots && fromIdx === toIdx) return false;

  const src = fromSlots[fromIdx];
  const dst = toSlots[toIdx];
  if (!src.itemId || src.qty <= 0) return false;

  const def = getItemDef(src.itemId);
  const maxStack = def?.maxStack ?? 99;

  if (dst.itemId === src.itemId && maxStack > 1 && dst.qty < maxStack) {
    const move = Math.min(src.qty, maxStack - dst.qty);
    dst.qty += move;
    src.qty -= move;
    if (src.qty <= 0) {
      src.itemId = "";
      src.qty = 0;
    }
    return true;
  }

  const tmpId = dst.itemId;
  const tmpQty = dst.qty;
  dst.itemId = src.itemId;
  dst.qty = src.qty;
  src.itemId = tmpId;
  src.qty = tmpQty;
  return true;
}

export function splitSlot(slots: ArraySchema<InventorySlot>, slotIndex: number): boolean {
  if (slotIndex < 0 || slotIndex >= slots.length) return false;
  const src = slots[slotIndex];
  if (!src.itemId || src.qty <= 1) return false;
  const emptyIdx = Array.from(slots).findIndex((s) => !s.itemId || s.qty <= 0);
  if (emptyIdx === -1) return false;
  const half = Math.floor(src.qty / 2);
  src.qty -= half;
  slots[emptyIdx].itemId = src.itemId;
  slots[emptyIdx].qty = half;
  return true;
}
