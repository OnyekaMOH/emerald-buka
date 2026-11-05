import type { ReorderPlan, SkippedItem } from '../../api/reorder-types';
import type { AddLineResult } from '../cart/cart-context';
import { MAX_CART_LINES, MAX_LINE_QUANTITY, getLineKey } from '../cart/cart-types';
import type { CartLine } from '../cart/cart-types';

/** What the person is told after pressing Reorder */
export interface ReorderOutcome {
  /** Names of the meals that went into the cart */
  added: string[];
  /** Meals that did not go in: not on the menu, sold out, or the cart was full */
  skipped: SkippedItem[];
  adjustments: string[];
  pricesChanged: boolean;
}

/**
 * Puts a reorder plan into the cart, one line at a time.
 * We count the free cart places ourselves instead of trusting each addLine answer, because
 * addLine is called several times in a row before the screen refreshes.
 */
export function applyReorderToCart(
  plan: ReorderPlan,
  currentLines: readonly CartLine[],
  addLine: (line: CartLine) => AddLineResult,
): ReorderOutcome {
  const knownKeys = new Set(currentLines.map(getLineKey));
  let freePlaces = MAX_CART_LINES - currentLines.length;

  const added: string[] = [];
  const skipped = [...plan.skipped];
  const adjustments = [...plan.adjustments];

  for (const line of plan.lines) {
    const key = getLineKey(line);
    const isNewLine = !knownKeys.has(key); // an identical line is merged and needs no new place

    if (isNewLine && freePlaces <= 0) {
      skipped.push({ name: line.name, reason: 'Your cart is full' });
      continue;
    }

    const result = addLine(line);
    if (result === 'full') {
      skipped.push({ name: line.name, reason: 'Your cart is full' });
      continue;
    }
    if (result === 'capped') {
      adjustments.push(
        `${line.name}: quantity limited to ${MAX_LINE_QUANTITY}, the most allowed in one line.`,
      );
    }

    if (isNewLine) {
      freePlaces -= 1;
      knownKeys.add(key);
    }
    added.push(line.name);
  }

  return { added, skipped, adjustments, pricesChanged: plan.pricesChanged };
}
