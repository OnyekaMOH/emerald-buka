import { z } from 'zod';
import { toDisplayImageUrl } from '../lib/meal-image';
import { getVisibleMockMeals } from '../mocks/menu-store';
import { buildReorderPlan } from '../mocks/reorder';
import { USE_REAL_API } from './api-mode';
import { readData } from './envelope';
import { getHttpStatus } from './errors';
import { http } from './http';
import { OrderNotFoundError, getOrder } from './orders';
import { ORDER_NUMBER_PATTERN } from './order-wire';
import type { ReorderPlan } from './reorder-types';

/** The plan as the server sends it. Each line already has the shape the cart uses. */
const reorderPlanSchema = z.object({
  lines: z.array(
    z.object({
      mealId: z.string(),
      slug: z.string(),
      name: z.string(),
      imageUrl: z.string(),
      unitPrice: z.number().int().min(0),
      addOns: z.array(
        z.object({ id: z.string(), name: z.string(), price: z.number().int().min(0) }),
      ),
      quantity: z.number().int().min(1),
      note: z.string(),
    }),
  ),
  skipped: z.array(z.object({ name: z.string(), reason: z.string() })),
  adjustments: z.array(z.string()),
  pricesChanged: z.boolean(),
});

/**
 * Works out which meals from a past order can go back in the cart, using TODAY's menu and prices.
 * Hidden meals count as "no longer on the menu".
 * It does NOT place an order and does NOT touch the cart: the page puts the meals in the cart,
 * and the normal checkout prices everything again. So this plan can never be used to cheat.
 */
export async function getReorderPlan(orderNumber: string): Promise<ReorderPlan> {
  if (USE_REAL_API) {
    if (!ORDER_NUMBER_PATTERN.test(orderNumber)) throw new OrderNotFoundError();
    try {
      // The SERVER decides what is still on the menu and at what price (your own orders only)
      const response = await http.get<unknown>(`/orders/${orderNumber}/reorder`);
      const plan = readData(reorderPlanSchema, response.data);
      return {
        ...plan,
        lines: plan.lines.map((line) => ({ ...line, imageUrl: toDisplayImageUrl(line.imageUrl) })),
      };
    } catch (error) {
      if (getHttpStatus(error) === 404) throw new OrderNotFoundError();
      throw error;
    }
  }

  // Mock: getOrder already checks that the person is signed in and that the order is theirs
  const order = await getOrder(orderNumber);
  return buildReorderPlan(order, getVisibleMockMeals());
}
