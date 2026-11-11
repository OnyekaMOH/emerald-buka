import { ORDER_STATUSES } from '@buka/shared';
import type { OrderStatus } from '@buka/shared';
import { prisma } from '../lib/prisma';

/*
 * The customer's loyalty points, READ ONLY. Points change in exactly one place: an admin completing an
 * order (admin-orders.service.ts). Nothing in this file, and no endpoint, can add or remove points.
 */

/** Orders that are still on their way: points shown as "pending" until they complete */
const OPEN_STATUSES: OrderStatus[] = ORDER_STATUSES.filter(
  (status) => status !== 'COMPLETED' && status !== 'CANCELLED',
);

/** One line of the points history (the ledger) */
export interface LoyaltyEntry {
  type: 'EARN' | 'ADJUSTMENT';
  points: number;
  /** null for a manual adjustment that is not tied to an order */
  orderNumber: number | null;
  /** ISO date text */
  at: string;
}

export interface LoyaltySummary {
  /** Points the customer has right now (the stored balance, changed only by completed orders) */
  balance: number;
  /** Points that will be added when the orders still in progress are completed */
  pending: number;
  pendingOrders: number;
  completedOrders: number;
  /** Newest first, one page */
  entries: LoyaltyEntry[];
}

export async function getLoyalty(
  userId: string,
  page: number,
  pageSize: number,
): Promise<{ summary: LoyaltySummary; totalEntries: number }> {
  // One batch, one consistent moment: the numbers cannot disagree with the list
  const [user, open, completedOrders, totalEntries, rows] = await prisma.$transaction([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { loyaltyPoints: true } }),
    prisma.order.aggregate({
      where: { userId, status: { in: OPEN_STATUSES } },
      _sum: { pointsEarned: true },
      _count: { _all: true },
    }),
    prisma.order.count({ where: { userId, status: 'COMPLETED' } }),
    prisma.loyaltyTransaction.count({ where: { userId } }),
    prisma.loyaltyTransaction.findMany({
      where: { userId }, // ALWAYS the signed-in customer's own rows
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { order: { select: { orderNumber: true } } },
    }),
  ]);

  return {
    summary: {
      balance: user.loyaltyPoints,
      pending: open._sum.pointsEarned ?? 0,
      pendingOrders: open._count._all,
      completedOrders,
      entries: rows.map((row) => ({
        type: row.type,
        points: row.points,
        orderNumber: row.order?.orderNumber ?? null,
        at: row.createdAt.toISOString(),
      })),
    },
    totalEntries,
  };
}
