import {
  MAX_CART_LINES,
  MAX_EXTRA_QUANTITY,
  MAX_LINE_QUANTITY,
  MAX_NOTE_LENGTH,
} from './cart-types';
import type { CartAddOn, CartLine } from './cart-types';

export const CART_STORAGE_KEY = 'emerald-buka-cart';

/**
 * A saved cart holds meal ids. Version 1 carts were saved by the old in-browser demo, whose ids
 * ("jollof-rice") do not exist in the database, so they are discarded once, quietly (D231).
 * Raise this number whenever the saved shape changes.
 */
const STORAGE_VERSION = 3; // 3: extras carry a quantity (older carts are dropped once)

/*
 * localStorage can be edited by the user (or by a bug), so everything read back is UNTRUSTED.
 * We check every field and silently drop anything that does not look right.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isText(value: unknown, minLength: number, maxLength: number): value is string {
  return typeof value === 'string' && value.length >= minLength && value.length <= maxLength;
}

function isMoney(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 10_000_000;
}

/** Empty (placeholder), a path on our own site, or https. Never "javascript:" or "data:" */
function isSafeImageUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 300) return false;
  return (
    value === '' ||
    (value.startsWith('/') && !value.startsWith('//')) ||
    value.startsWith('https://')
  );
}

function parseAddOn(value: unknown): CartAddOn | null {
  if (!isRecord(value)) return null;
  const { id, name, price, quantity } = value;
  if (!isText(id, 1, 64) || !isText(name, 1, 120) || !isMoney(price)) return null;
  if (typeof quantity !== 'number' || !Number.isInteger(quantity)) return null;
  if (quantity < 1 || quantity > MAX_EXTRA_QUANTITY) return null;
  return { id, name, price, quantity };
}

function parseLine(value: unknown): CartLine | null {
  if (!isRecord(value)) return null;
  const { mealId, slug, name, imageUrl, unitPrice, addOns, quantity, note } = value;

  if (!isText(mealId, 1, 64) || !isText(slug, 1, 80) || !isText(name, 1, 120)) return null;
  if (!isSafeImageUrl(imageUrl) || !isMoney(unitPrice)) return null;
  if (typeof quantity !== 'number' || !Number.isInteger(quantity)) return null;
  if (quantity < 1 || quantity > MAX_LINE_QUANTITY) return null;
  if (!isText(note, 0, MAX_NOTE_LENGTH)) return null;
  if (!Array.isArray(addOns) || addOns.length > 20) return null;

  const parsedAddOns: CartAddOn[] = [];
  for (const candidate of addOns) {
    const addOn = parseAddOn(candidate);
    if (!addOn) return null; // one bad add-on makes the whole line untrustworthy
    parsedAddOns.push(addOn);
  }

  return { mealId, slug, name, imageUrl, unitPrice, addOns: parsedAddOns, quantity, note };
}

/** Turns whatever was stored into a safe list of lines (possibly empty). */
export function parseCartLines(data: unknown): CartLine[] {
  if (!isRecord(data) || data.version !== STORAGE_VERSION || !Array.isArray(data.lines)) return [];

  const lines: CartLine[] = [];
  for (const candidate of data.lines.slice(0, MAX_CART_LINES)) {
    const line = parseLine(candidate);
    if (line) lines.push(line);
  }
  return lines;
}

export function loadCart(): CartLine[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    return parseCartLines(JSON.parse(raw) as unknown);
  } catch {
    return []; // storage blocked, or the text was not valid JSON
  }
}

export function saveCart(lines: CartLine[]): void {
  try {
    if (lines.length === 0) {
      localStorage.removeItem(CART_STORAGE_KEY);
    } else {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION, lines }));
    }
  } catch {
    // Storage full or blocked: the cart still works until the tab is closed.
  }
}
