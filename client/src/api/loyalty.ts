import { summarizeLoyalty } from '../lib/loyalty';
import type { LoyaltySummary } from '../lib/loyalty';
import { getMyOrders } from './orders';

/**
 * The signed-in customer's loyalty points.
 * getMyOrders already makes sure the person is signed in and sees only their own orders.
 *
 * REAL API LATER (integration step): replace the body with
 *   const response = await http.get('/loyalty');
 *   return response.data.data;
 * The server keeps a points history and awards each order's points exactly once, inside the same
 * database transaction that moves the order to COMPLETED.
 */
export async function getLoyaltySummary(): Promise<LoyaltySummary> {
  const orders = await getMyOrders();
  return summarizeLoyalty(orders);
}
