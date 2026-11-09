import { getNextStatuses } from '@buka/shared';
import type {
  AdminOrderQuery,
  CancelOrderInput,
  Order,
  OrderStatus,
  UpdateOrderStatusInput,
} from '@buka/shared';
import type { Prisma } from '@prisma/client';
import { AppError } from '../lib/app-error';
import { prisma } from '../lib/prisma';
import { orderInclude, orderNotFound, toOrder } from './orders.service';

/*
 * The rules for the RESTAURANT side of orders: see every order, move an order forward, cancel it.
 * Every route that reaches this file is behind requireAuth + requireRole('ADMIN') (see admin.routes.ts).
 *
 * Three ideas to hold on to:
 * 1. The allowed moves come ONLY from the shared getNextStatuses, so the screens and the server cannot disagree.
 * 2. Every change is ONE transaction: the new status, the history entry and (at COMPLETED) the points
 *    all happen together or not at all.
 * 3. A change only applies if the order is STILL in the status the admin was looking at, so two admins
 *    (or two clicks) can never apply the same step twice.
 */

/** The same order as customers see it, plus who ordered (name and phone only: the kitchen and the rider need them) */
export interface AdminOrder extends Order {
  customer: { name: string; phone: string };
}

const adminOrderInclude = {
  ...orderInclude,
  user: { select: { name: true, phone: true } },
} satisfies Prisma.OrderInclude;
type AdminOrderRow = Prisma.OrderGetPayload<{ include: typeof adminOrderInclude }>;

/** Only name and phone leave the server: never the email, the id or anything about the password */
function toAdminOrder(row: AdminOrderRow): AdminOrder {
  return { ...toOrder(row), customer: { name: row.user.name, phone: row.user.phone } };
}

function readable(status: OrderStatus): string {
  return status.replace(/_/g, ' ').toLowerCase();
}

export async function listOrders(
  query: AdminOrderQuery,
): Promise<{ orders: AdminOrder[]; total: number }> {
  const where: Prisma.OrderWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.fulfillment ? { fulfillment: query.fulfillment } : {}),
  };
  const [total, rows] = await prisma.$transaction([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      include: adminOrderInclude,
      orderBy: [{ placedAt: 'desc' }, { orderNumber: 'desc' }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  return { orders: rows.map(toAdminOrder), total };
}

export async function getOrder(orderNumber: number): Promise<AdminOrder> {
  const row = await prisma.order.findUnique({ where: { orderNumber }, include: adminOrderInclude });
  if (!row) throw orderNotFound();
  return toAdminOrder(row);
}

interface MoveOptions {
  adminId: string;
  orderNumber: number;
  to: OrderStatus;
  /** only used when cancelling */
  cancelReason?: string;
}

/** The ONE place an order changes status. Moving forward and cancelling both come through here. */
async function moveOrder({
  adminId,
  orderNumber,
  to,
  cancelReason,
}: MoveOptions): Promise<AdminOrder> {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { orderNumber } });
    if (!order) throw orderNotFound();

    // The state machine lives in @buka/shared. Not allowed means: do nothing, say why.
    if (!getNextStatuses(order.fulfillment, order.status).includes(to)) {
      throw new AppError(
        409,
        'INVALID_STATUS_CHANGE',
        to === 'CANCELLED'
          ? 'An order can only be cancelled while it is still Received.'
          : `This order cannot move from ${readable(order.status)} to ${readable(to)}.`,
      );
    }

    // "Only if it is STILL in the status I read": if someone else moved it a moment ago, nothing
    // matches, count is 0, and we refuse instead of applying the step twice.
    const changed = await tx.order.updateMany({
      where: { id: order.id, status: order.status },
      data:
        to === 'CANCELLED'
          ? { status: to, cancelReason: cancelReason ?? null, pointsEarned: 0 } // a cancelled order earns nothing
          : { status: to },
    });
    if (changed.count !== 1) {
      throw new AppError(
        409,
        'ORDER_CHANGED',
        'This order was just changed by someone else. Please refresh and try again.',
      );
    }

    // The audit trail: from which status to which, by whom, when
    await tx.orderStatusEvent.create({
      data: { orderId: order.id, fromStatus: order.status, toStatus: to, changedById: adminId },
    });

    // Loyalty points are credited ONCE, here, at COMPLETED. The amount was fixed when the order was
    // placed. The database also refuses a second EARN row for the same order (unique rule), so even
    // a bug in this code could not give the points twice.
    if (to === 'COMPLETED' && order.pointsEarned > 0) {
      await tx.loyaltyTransaction.create({
        data: { userId: order.userId, orderId: order.id, type: 'EARN', points: order.pointsEarned },
      });
      await tx.user.update({
        where: { id: order.userId },
        data: { loyaltyPoints: { increment: order.pointsEarned } }, // atomic: no read-then-write gap
      });
    }

    const fresh = await tx.order.findUniqueOrThrow({
      where: { orderNumber },
      include: adminOrderInclude,
    });
    return toAdminOrder(fresh);
  });
}

/** Moves an order forward. The shared schema already limits the target to the four forward statuses. */
export function advanceOrderStatus(
  adminId: string,
  orderNumber: number,
  input: UpdateOrderStatusInput,
): Promise<AdminOrder> {
  return moveOrder({ adminId, orderNumber, to: input.status });
}

/** Cancels an order. getNextStatuses allows it only while the order is RECEIVED. */
export function cancelOrder(
  adminId: string,
  orderNumber: number,
  input: CancelOrderInput,
): Promise<AdminOrder> {
  return moveOrder({ adminId, orderNumber, to: 'CANCELLED', cancelReason: input.reason });
}
