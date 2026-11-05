import type { Meal } from '@buka/shared';
import type { PlacedOrder } from '../api/order-types';
import type { ReorderPlan, SkippedItem } from '../api/reorder-types';
import { MAX_LINE_QUANTITY, MAX_NOTE_LENGTH, getLineTotal } from '../features/cart/cart-types';
import type { CartLine } from '../features/cart/cart-types';

/*
 * MOCK ONLY. On the real server this decision is made by the server, using the live menu.
 * A plain function: orders and meals go in, a plan comes out. No screen, no network, no storage.
 */
export function buildReorderPlan(order: PlacedOrder, meals: readonly Meal[]): ReorderPlan {
  const lines: CartLine[] = [];
  const skipped: SkippedItem[] = [];
  const adjustments: string[] = [];
  let pricesChanged = false;

  for (const item of order.items) {
    const meal = meals.find((candidate) => candidate.id === item.mealId);

    if (!meal) {
      skipped.push({ name: item.name, reason: 'No longer on the menu' });
      continue;
    }
    if (!meal.isAvailable) {
      skipped.push({ name: meal.name, reason: 'Sold out right now' });
      continue;
    }

    // Keep only the extras that are still offered and available. The id and name lists run in step.
    const addOns: CartLine['addOns'] = [];
    const dropped: string[] = [];
    item.addOnIds.forEach((addOnId, index) => {
      const current = meal.addOns.find((candidate) => candidate.id === addOnId);
      if (current && current.isAvailable) {
        addOns.push({ id: current.id, name: current.name, price: current.price });
      } else {
        dropped.push(item.addOnNames[index] ?? 'An extra');
      }
    });
    if (dropped.length > 0) {
      adjustments.push(
        `${meal.name}: ${dropped.join(', ')} ${dropped.length === 1 ? 'is' : 'are'} no longer available, so ${
          dropped.length === 1 ? 'it was' : 'they were'
        } left out.`,
      );
    }

    const quantity = Math.min(item.quantity, MAX_LINE_QUANTITY);
    if (quantity < item.quantity) {
      adjustments.push(`${meal.name}: quantity limited to ${MAX_LINE_QUANTITY}.`);
    }

    const line: CartLine = {
      mealId: meal.id,
      slug: meal.slug,
      name: meal.name,
      imageUrl: meal.imageUrl,
      unitPrice: meal.price, // TODAY's price
      addOns,
      quantity,
      note: item.note.slice(0, MAX_NOTE_LENGTH),
    };

    // Only call it a price change when nothing else explains the difference
    if (
      dropped.length === 0 &&
      quantity === item.quantity &&
      getLineTotal(line) !== item.lineTotal
    ) {
      pricesChanged = true;
    }
    lines.push(line);
  }

  return { lines, skipped, adjustments, pricesChanged };
}
