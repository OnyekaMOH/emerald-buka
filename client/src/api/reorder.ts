import { getVisibleMockMeals } from '../mocks/menu-store';
import { buildReorderPlan } from '../mocks/reorder';
import { getOrder } from './orders';
import type { ReorderPlan } from './reorder-types';

/**
 * Works out which meals from a past order can go back in the cart, using TODAY's menu and prices.
 * Hidden meals count as "no longer on the menu".
 * It does NOT place an order and does NOT touch the cart: the page puts the meals in the cart.
 * getOrder already checks that the person is signed in and that the order is theirs.
 *
 * REAL API LATER (integration step): replace the body with
 *   const response = await http.post(`/orders/${orderNumber}/reorder`);
 *   return response.data.data;   // { lines, skipped, adjustments, pricesChanged }
 * The SERVER then decides what is still available and at what price.
 */
export async function getReorderPlan(orderNumber: string): Promise<ReorderPlan> {
  const order = await getOrder(orderNumber);
  return buildReorderPlan(order, getVisibleMockMeals());
}
