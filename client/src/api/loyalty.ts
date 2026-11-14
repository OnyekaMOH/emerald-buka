import { z } from 'zod';
import type { LoyaltySummary } from '../lib/loyalty';
import { readData } from './envelope';
import { http } from './http';
import { formatOrderNumber } from './order-wire';

/** The server's answer: the stored balance, what is on the way, and one page of the points history */
const loyaltySchema = z.object({
  balance: z.number().int(),
  pending: z.number().int(),
  pendingOrders: z.number().int(),
  completedOrders: z.number().int(),
  entries: z.array(
    z.object({
      type: z.enum(['EARN', 'ADJUSTMENT']),
      points: z.number().int(),
      orderNumber: z.number().int().nullable(),
      at: z.string(),
    }),
  ),
});

/**
 * The signed-in customer's loyalty points.
 * The server keeps the balance and a points history, and adds each order's points exactly once,
 * in the same database transaction that completes the order. The browser only reads.
 */
export async function getLoyaltySummary(): Promise<LoyaltySummary> {
  const response = await http.get<unknown>('/loyalty', { params: { page: 1, pageSize: 50 } });
  const summary = readData(loyaltySchema, response.data);
  return {
    balance: summary.balance,
    pending: summary.pending,
    pendingOrders: summary.pendingOrders,
    completedOrders: summary.completedOrders,
    entries: summary.entries.map((entry) => ({
      orderNumber: entry.orderNumber === null ? null : formatOrderNumber(entry.orderNumber),
      points: entry.points,
      at: entry.at,
    })),
  };
}
