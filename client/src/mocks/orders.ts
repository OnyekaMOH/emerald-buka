import { FULFILLMENT_TYPES, ORDER_STATUSES } from '@buka/shared';
import type { PlacedOrder, PlacedOrderItem } from '../api/order-types';

/*
 * MOCK ONLY. This file stands in for the database until the real server is connected.
 * Orders are kept in localStorage so they survive a refresh during your demo.
 * Everything read back is checked, because localStorage can be edited by anyone.
 * WARNING: it holds the customer's name and address, so do not type real personal details while demoing.
 */

const STORAGE_KEY = 'emerald-buka-mock-orders';
const MAX_STORED_ORDERS = 50;
const ORDER_NUMBER_PATTERN = /^EB-\d{6}$/;

/** Fallback if localStorage is blocked: orders still work until the tab is closed */
const memoryOrders: PlacedOrder[] = [];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isMoney(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isOneOf<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (list as readonly string[]).includes(value);
}

function parseItem(value: unknown): PlacedOrderItem | null {
  if (!isRecord(value)) return null;
  const { name, quantity, addOnNames, note, lineTotal } = value;
  if (typeof name !== 'string' || typeof note !== 'string') return null;
  if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1) return null;
  if (!Array.isArray(addOnNames) || !addOnNames.every((entry) => typeof entry === 'string'))
    return null;
  if (!isMoney(lineTotal)) return null;
  return { name, quantity, addOnNames: addOnNames as string[], note, lineTotal };
}

function parseOrder(value: unknown): PlacedOrder | null {
  if (!isRecord(value)) return null;
  const {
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
  } = value;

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
  if (typeof placedAt !== 'string' || Number.isNaN(Date.parse(placedAt))) return null;
  if (!Array.isArray(items)) return null;

  const parsedItems: PlacedOrderItem[] = [];
  for (const candidate of items) {
    const item = parseItem(candidate);
    if (!item) return null;
    parsedItems.push(item);
  }

  return {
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
  };
}

export function loadMockOrders(): PlacedOrder[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];

    const orders: PlacedOrder[] = [];
    for (const candidate of data) {
      const order = parseOrder(candidate);
      if (order) orders.push(order);
    }
    return orders;
  } catch {
    return []; // storage blocked, or the text was not valid JSON
  }
}

export function saveMockOrder(order: PlacedOrder): void {
  memoryOrders.unshift(order);
  try {
    const next = [order, ...loadMockOrders()].slice(0, MAX_STORED_ORDERS);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked: the in-memory copy above still works for this visit.
  }
}

export function findMockOrder(orderNumber: string): PlacedOrder | undefined {
  return (
    memoryOrders.find((order) => order.orderNumber === orderNumber) ??
    loadMockOrders().find((order) => order.orderNumber === orderNumber)
  );
}
