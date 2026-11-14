import type { OrderStatus } from '@buka/shared';
import type { PlacedOrder } from '../api/order-types';

export interface DashboardSummary {
  /** How many orders are in each status */
  statusCounts: Record<OrderStatus, number>;
  /** New orders nobody has started yet (status RECEIVED) */
  waiting: number;
  /** Orders being prepared, ready for pickup, or out for delivery */
  inProgress: number;
  /** Orders placed today (cancelled ones included) */
  ordersToday: number;
  /** Money from today's orders, cancelled orders left out, delivery fees included */
  salesToday: number;
  totalMeals: number;
  /** Meals that are on the menu but marked sold out */
  soldOutMeals: { id: string; name: string; slug: string }[];
  hiddenCount: number;
  /** The five newest orders */
  recentOrders: PlacedOrder[];
}
