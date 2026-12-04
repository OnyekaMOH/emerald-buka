import { MAX_EXTRA_QUANTITY, calcLineTotal } from '@buka/shared';
import { prisma } from '../lib/prisma';
import { orderNotFound } from './orders.service';

/*
 * "Reorder": which meals from a past order can go back in the cart TODAY?
 * It READS the order and the current menu and changes NOTHING: no order, no cart, no points.
 * The customer then adds the lines to their cart and pays through the normal order endpoint,
 * which checks and prices everything again. So this plan can never be used to cheat.
 */

/** The cart's own limits (a screen rule: an order itself allows up to 50 of a meal) */
const CART_MAX_QUANTITY = 20;
const CART_MAX_NOTE_LENGTH = 200;

/** A line in the shape the cart already uses */
export interface ReorderLine {
  mealId: string;
  slug: string;
  name: string;
  imageUrl: string;
  /** TODAY's price, never the old one */
  unitPrice: number;
  addOns: { id: string; name: string; price: number; quantity: number }[];
  quantity: number;
  note: string;
}

export interface ReorderPlan {
  /** Meals that can go back in the cart, with today's names, extras and prices */
  lines: ReorderLine[];
  /** Meals that could not be added (no longer on the menu, or sold out) */
  skipped: { name: string; reason: string }[];
  /** Small changes made to a meal, for example an extra that is no longer offered */
  adjustments: string[];
  /** True when at least one meal now costs a different amount than last time */
  pricesChanged: boolean;
}

export async function buildReorderPlan(userId: string, orderNumber: number): Promise<ReorderPlan> {
  // The customer's OWN order only. Someone else's order, or none at all: the same 404.
  const order = await prisma.order.findFirst({
    where: { orderNumber, userId },
    include: {
      items: {
        orderBy: [{ mealName: 'asc' }, { id: 'asc' }],
        include: { addOns: { orderBy: [{ name: 'asc' }, { id: 'asc' }] } },
      },
    },
  });
  if (!order) throw orderNotFound();

  // Today's menu for every meal on the old order, in ONE query
  const mealIds = [...new Set(order.items.map((item) => item.mealId))];
  const meals = await prisma.meal.findMany({
    where: { id: { in: mealIds } },
    include: { addOns: true },
  });
  const mealById = new Map(meals.map((meal) => [meal.id, meal]));

  const lines: ReorderLine[] = [];
  const skipped: ReorderPlan['skipped'] = [];
  const adjustments: string[] = [];
  let pricesChanged = false;

  for (const item of order.items) {
    const meal = mealById.get(item.mealId);

    // A hidden meal counts as "no longer on the menu", like for a customer browsing
    if (!meal || meal.archivedAt !== null) {
      skipped.push({ name: item.mealName, reason: 'No longer on the menu' });
      continue;
    }
    if (!meal.isAvailable) {
      skipped.push({ name: meal.name, reason: 'Sold out right now' });
      continue;
    }

    // Keep only the extras that still exist and are available, at today's price
    const addOns: ReorderLine['addOns'] = [];
    const dropped: string[] = [];
    for (const old of item.addOns) {
      const current =
        old.addOnId === null
          ? undefined
          : meal.addOns.find((candidate) => candidate.id === old.addOnId);
      if (current && current.isAvailable) {
        // Same number of each extra as last time, up to today's per-extra limit
        const extraQuantity = Math.min(old.quantity, MAX_EXTRA_QUANTITY);
        if (extraQuantity < old.quantity) {
          adjustments.push(`${meal.name}: ${current.name} limited to ${MAX_EXTRA_QUANTITY}.`);
        }
        addOns.push({
          id: current.id,
          name: current.name,
          price: current.price,
          quantity: extraQuantity,
        });
      } else {
        dropped.push(old.name);
      }
    }
    if (dropped.length > 0) {
      adjustments.push(
        `${meal.name}: ${dropped.join(', ')} ${dropped.length === 1 ? 'is' : 'are'} no longer available, so ${
          dropped.length === 1 ? 'it was' : 'they were'
        } left out.`,
      );
    }

    const quantity = Math.min(item.quantity, CART_MAX_QUANTITY);
    if (quantity < item.quantity) {
      adjustments.push(`${meal.name}: quantity limited to ${CART_MAX_QUANTITY}.`);
    }

    // Only call it a price change when nothing else explains the difference
    const before = calcLineTotal(item.unitPrice, item.addOns, item.quantity);
    const after = calcLineTotal(meal.price, addOns, quantity);
    if (dropped.length === 0 && quantity === item.quantity && after !== before)
      pricesChanged = true;

    lines.push({
      mealId: meal.id,
      slug: meal.slug,
      name: meal.name,
      imageUrl: meal.imageUrl,
      unitPrice: meal.price, // TODAY's price
      addOns,
      quantity,
      note: (item.note ?? '').slice(0, CART_MAX_NOTE_LENGTH),
    });
  }

  return { lines, skipped, adjustments, pricesChanged };
}
