import type { OrderStatus } from '@buka/shared';
import type { AdminMeal } from '../api/admin-menu-types';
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

function isSameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * Turns the orders and the menu into the numbers the dashboard shows.
 * A plain function (no screen, no network), so it is easy to read and easy to test later.
 * MOCK MODE ONLY: the real server does this counting in the database (see api/dashboard.ts).
 *
 * `now` is passed in (instead of read inside) so the same inputs always give the same answer.
 */
export function summarizeDashboard(
  orders: readonly PlacedOrder[],
  meals: readonly AdminMeal[],
  now: Date,
): DashboardSummary {
  // Typed as Record<OrderStatus, number>: if a status is ever added to shared, TypeScript points here
  const statusCounts: Record<OrderStatus, number> = {
    RECEIVED: 0,
    PREPARING: 0,
    READY_FOR_PICKUP: 0,
    OUT_FOR_DELIVERY: 0,
    COMPLETED: 0,
    CANCELLED: 0,
  };
  let ordersToday = 0;
  let salesToday = 0;

  for (const order of orders) {
    statusCounts[order.status] += 1;
    if (isSameLocalDay(new Date(order.placedAt), now)) {
      ordersToday += 1;
      if (order.status !== 'CANCELLED') salesToday += order.total;
    }
  }

  const recentOrders = [...orders]
    .sort((a, b) => Date.parse(b.placedAt) - Date.parse(a.placedAt))
    .slice(0, 5);

  return {
    statusCounts,
    waiting: statusCounts.RECEIVED,
    inProgress:
      statusCounts.PREPARING + statusCounts.READY_FOR_PICKUP + statusCounts.OUT_FOR_DELIVERY,
    ordersToday,
    salesToday,
    totalMeals: meals.length,
    soldOutMeals: meals
      .filter((meal) => !meal.isAvailable && !meal.isHidden)
      .map((meal) => ({ id: meal.id, name: meal.name, slug: meal.slug })),
    hiddenCount: meals.filter((meal) => meal.isHidden).length,
    recentOrders,
  };
}
