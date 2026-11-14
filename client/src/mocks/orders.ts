import { FULFILLMENT_TYPES, ORDER_STATUSES } from '@buka/shared';
import type { PlacedOrder, PlacedOrderItem, StatusChange } from '../api/order-types';

/*
 * MOCK ONLY. This file stands in for the database until the real server is connected.
 * Orders are kept in localStorage so they survive a refresh during your demo.
 * Everything read back is checked, because localStorage can be edited by anyone.
 * WARNING: it holds the customer's name and address, so do not type real personal details while demoing.
 */

const STORAGE_KEY = 'emerald-buka-mock-orders';
const MAX_STORED_ORDERS = 50;
const ORDER_NUMBER_PATTERN = /^EB-\d{6}$/;

/**
 * What the "database" keeps: the order PLUS who owns it.
 * The owner id is used for ownership checks and is never sent to the browser.
 */
export interface StoredOrder extends PlacedOrder {
  ownerId: string;
}

/** Fallback if localStorage is blocked: orders still work until the tab is closed */
let memoryOrders: StoredOrder[] = [];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isMoney(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isOneOf<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (list as readonly string[]).includes(value);
}

function isDateText(value: unknown): value is string {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

function parseItem(value: unknown): PlacedOrderItem | null {
  if (!isRecord(value)) return null;
  const { mealId, addOnIds, name, quantity, addOnNames, note, lineTotal } = value;
  if (typeof mealId !== 'string' || mealId === '') return null;
  if (!Array.isArray(addOnIds) || !addOnIds.every((entry) => typeof entry === 'string'))
    return null;
  if (typeof name !== 'string' || typeof note !== 'string') return null;
  if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1) return null;
  if (!Array.isArray(addOnNames) || !addOnNames.every((entry) => typeof entry === 'string'))
    return null;
  if (!isMoney(lineTotal)) return null;
  return {
    mealId,
    addOnIds: addOnIds as string[],
    name,
    quantity,
    addOnNames: addOnNames as string[],
    note,
    lineTotal,
  };
}

function parseStatusChange(value: unknown): StatusChange | null {
  if (!isRecord(value)) return null;
  const { status, at } = value;
  if (!isOneOf(ORDER_STATUSES, status) || !isDateText(at)) return null;
  return { status, at };
}

function parseOrder(value: unknown): StoredOrder | null {
  if (!isRecord(value)) return null;
  const {
    ownerId,
    orderNumber,
    status,
    fulfillment,
    fullName,
    address,
    items,
    subtotal,
    deliveryFee,
    total,
    pointsToEarn,
    placedAt,
    statusHistory,
    cancelReason,
  } = value;

  if (typeof ownerId !== 'string' || ownerId === '') return null;
  if (typeof orderNumber !== 'string' || !ORDER_NUMBER_PATTERN.test(orderNumber)) return null;
  if (!isOneOf(ORDER_STATUSES, status) || !isOneOf(FULFILLMENT_TYPES, fulfillment)) return null;
  if (typeof fullName !== 'string') return null;

  // address must be text or null; anything else means the stored data was tampered with
  let safeAddress: string | null;
  if (address === null) {
    safeAddress = null;
  } else if (typeof address === 'string') {
    safeAddress = address;
  } else {
    return null;
  }

  if (!isMoney(subtotal) || !isMoney(deliveryFee) || !isMoney(total) || !isMoney(pointsToEarn)) {
    return null;
  }
  if (!isDateText(placedAt)) return null;
  if (!Array.isArray(items) || !Array.isArray(statusHistory)) return null;

  const parsedItems: PlacedOrderItem[] = [];
  for (const candidate of items) {
    const item = parseItem(candidate);
    if (!item) return null;
    parsedItems.push(item);
  }

  const parsedHistory: StatusChange[] = [];
  for (const candidate of statusHistory) {
    const change = parseStatusChange(candidate);
    if (!change) return null;
    parsedHistory.push(change);
  }
  if (parsedHistory.length === 0) return null;

  return {
    ownerId,
    orderNumber,
    status,
    fulfillment,
    fullName,
    address: safeAddress,
    items: parsedItems,
    subtotal,
    deliveryFee,
    total,
    pointsToEarn,
    placedAt,
    statusHistory: parsedHistory,
    // Optional: only cancelled orders have a reason (kept short, like the server's limit)
    ...(typeof cancelReason === 'string' ? { cancelReason: cancelReason.slice(0, 200) } : {}),
  };
}

/** Every stored order, newest first. Orders saved by older steps (no owner or history) are skipped. */
export function loadMockOrders(): StoredOrder[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return memoryOrders;
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];

    const orders: StoredOrder[] = [];
    for (const candidate of data) {
      const order = parseOrder(candidate);
      if (order) orders.push(order);
    }
    return orders;
  } catch {
    return memoryOrders; // storage blocked, or the text was not valid JSON
  }
}

function writeOrders(orders: StoredOrder[]): void {
  memoryOrders = orders;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
  } catch {
    // Storage full or blocked: the in-memory copy above still works for this visit.
  }
}

export function saveMockOrder(order: StoredOrder): void {
  writeOrders([order, ...loadMockOrders()].slice(0, MAX_STORED_ORDERS));
}

/** Replaces the stored order that has the same order number (used when the status changes) */
export function updateMockOrder(updated: StoredOrder): void {
  writeOrders(
    loadMockOrders().map((order) => (order.orderNumber === updated.orderNumber ? updated : order)),
  );
}

export function findMockOrder(orderNumber: string): StoredOrder | undefined {
  return loadMockOrders().find((order) => order.orderNumber === orderNumber);
}
