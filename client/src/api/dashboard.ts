import { z } from 'zod';
import { summarizeDashboard } from '../lib/dashboard';
import type { DashboardSummary } from '../lib/dashboard';
import { getAdminMeals } from './admin-menu';
import { USE_REAL_API } from './api-mode';
import { readData } from './envelope';
import { http } from './http';
import { getAllOrders } from './orders';
import { adminOrderSchema, toPlacedOrder } from './order-wire';

const count = z.number().int().min(0);

const dashboardSchema = z.object({
  statusCounts: z.object({
    RECEIVED: count,
    PREPARING: count,
    READY_FOR_PICKUP: count,
    OUT_FOR_DELIVERY: count,
    COMPLETED: count,
    CANCELLED: count,
  }),
  waiting: count,
  inProgress: count,
  ordersToday: count,
  salesToday: z.number().min(0),
  totalMeals: count,
  soldOutMeals: z.array(z.object({ id: z.string(), name: z.string(), slug: z.string() })),
  hiddenCount: count,
  recentOrders: z.array(adminOrderSchema),
});

/**
 * The numbers on the admin dashboard.
 * Real mode: the DATABASE counts and adds them up (so they stay right past 50 orders, and the
 * browser receives a few totals instead of every customer's orders). "Today" is the restaurant's
 * day (RESTAURANT_TIMEZONE on the server), not the day on this device.
 * Mock mode: worked out here from the demo orders and the demo menu.
 */
export async function getDashboardSummary(): Promise<DashboardSummary> {
  if (USE_REAL_API) {
    const response = await http.get<unknown>('/admin/dashboard');
    const summary = readData(dashboardSchema, response.data);
    return { ...summary, recentOrders: summary.recentOrders.map(toPlacedOrder) };
  }

  const [orders, meals] = await Promise.all([getAllOrders(), getAdminMeals()]);
  return summarizeDashboard(orders, meals, new Date());
}
