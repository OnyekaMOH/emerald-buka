import type { OrderStatus } from '@buka/shared';
import { env } from '../config/env';
import { prisma } from '../lib/prisma';
import { listOrders } from './admin-orders.service';
import type { AdminOrder } from './admin-orders.service';

/*
 * The numbers on the admin dashboard, counted and added up BY THE DATABASE.
 * The browser used to add them up from the whole order list. Once there are more than 50 orders the
 * list is paged, so those totals would be wrong, and sending thousands of orders just to show a few
 * numbers would be slow and would expose far more customer data than the dashboard needs.
 */

export interface DashboardSummary {
  /** How many orders are in each status */
  statusCounts: Record<OrderStatus, number>;
  /** New orders nobody has started yet (RECEIVED) */
  waiting: number;
  /** Orders being prepared, ready for pickup, or out for delivery */
  inProgress: number;
  /** Orders placed today in the restaurant's time zone (cancelled ones included) */
  ordersToday: number;
  /** Money from today's orders, cancelled orders left out, delivery fees included (naira) */
  salesToday: number;
  totalMeals: number;
  /** Meals that are on the menu but marked sold out (hidden meals are not listed) */
  soldOutMeals: { id: string; name: string; slug: string }[];
  hiddenCount: number;
  /** The five newest orders */
  recentOrders: AdminOrder[];
}

interface TodayRow {
  ordersToday: number;
  salesToday: number;
}

export async function getDashboard(): Promise<DashboardSummary> {
  const timeZone = env.RESTAURANT_TIMEZONE;

  // ONE batch = one consistent moment: the counts cannot disagree with each other.
  // (One plain count per status. Prisma's groupBy has a typing quirk inside a batch, and six small
  // counts on an indexed column are just as fast for a restaurant's order volume.)
  const [
    received,
    preparing,
    readyForPickup,
    outForDelivery,
    completed,
    cancelled,
    todayRows,
    totalMeals,
    hiddenCount,
    soldOut,
  ] = await prisma.$transaction([
    prisma.order.count({ where: { status: 'RECEIVED' } }),
    prisma.order.count({ where: { status: 'PREPARING' } }),
    prisma.order.count({ where: { status: 'READY_FOR_PICKUP' } }),
    prisma.order.count({ where: { status: 'OUT_FOR_DELIVERY' } }),
    prisma.order.count({ where: { status: 'COMPLETED' } }),
    prisma.order.count({ where: { status: 'CANCELLED' } }),
    // "Today" = since midnight in the restaurant's time zone. How it works, inside out:
    //   now() AT TIME ZONE tz      -> the wall clock in Lagos right now
    //   date_trunc('day', ...)     -> that clock cut back to 00:00 today
    //   ... AT TIME ZONE tz        -> turn "00:00 in Lagos" back into one exact moment
    //   ... AT TIME ZONE 'UTC'     -> the same moment written the way Prisma stores dates (UTC)
    // The zone is passed as a PARAMETER (never glued into the text).
    prisma.$queryRaw<TodayRow[]>`
      SELECT
        COUNT(*)::int AS "ordersToday",
        COALESCE(SUM(CASE WHEN "status" <> 'CANCELLED' THEN "total" ELSE 0 END), 0)::float8 AS "salesToday"
      FROM "Order"
      WHERE "placedAt" >= (
        (date_trunc('day', now() AT TIME ZONE ${timeZone}::text) AT TIME ZONE ${timeZone}::text) AT TIME ZONE 'UTC'
      )
    `,
    prisma.meal.count(),
    prisma.meal.count({ where: { archivedAt: { not: null } } }),
    prisma.meal.findMany({
      where: { isAvailable: false, archivedAt: null },
      select: { id: true, name: true, slug: true },
      orderBy: { name: 'asc' },
      take: 50,
    }),
  ]);

  // Typed as Record<OrderStatus, number>: if a status is ever added to the shared list,
  // TypeScript stops here and tells you to count it too.
  const statusCounts: Record<OrderStatus, number> = {
    RECEIVED: received,
    PREPARING: preparing,
    READY_FOR_PICKUP: readyForPickup,
    OUT_FOR_DELIVERY: outForDelivery,
    COMPLETED: completed,
    CANCELLED: cancelled,
  };

  const today = todayRows[0] ?? { ordersToday: 0, salesToday: 0 };
  const { orders: recentOrders } = await listOrders({ page: 1, pageSize: 5 });

  return {
    statusCounts,
    waiting: statusCounts.RECEIVED,
    inProgress:
      statusCounts.PREPARING + statusCounts.READY_FOR_PICKUP + statusCounts.OUT_FOR_DELIVERY,
    ordersToday: today.ordersToday,
    salesToday: today.salesToday,
    totalMeals,
    soldOutMeals: soldOut,
    hiddenCount,
    recentOrders,
  };
}
