import { createOrderSchema, paginationQuerySchema } from '@buka/shared';
import type { Request, Response } from 'express';
import { AppError } from '../lib/app-error';
import * as ordersService from '../services/orders.service';

/*
 * Thin translators between HTTP and the service: check the input, call the service, send the answer.
 * requireAuth has already run on this whole router (see routes/orders.routes.ts), so a signed-in
 * person is known. The body is checked with the STRICT shared schema: it has no price field, and
 * any unexpected field (a "total", a "price", a "userId") is rejected.
 */

/** Who is asking. requireAuth guarantees this, but we never assume: no id means no answer. */
function currentUserId(req: Request): string {
  const userId = req.auth?.userId;
  if (!userId) throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in');
  return userId;
}

/**
 * Accepts "123" or the screen format "EB-000123" and returns 123.
 * Anything else is a 400 before we touch the database. At most 9 digits, so the number always fits
 * the database's integer.
 */
const ORDER_NUMBER_PATTERN = /^(?:EB-)?0*(\d{1,9})$/;

function readOrderNumber(value: unknown): number {
  const digits = typeof value === 'string' ? ORDER_NUMBER_PATTERN.exec(value)?.[1] : undefined;
  const orderNumber = digits === undefined ? 0 : Number.parseInt(digits, 10);
  if (orderNumber < 1) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid input', [
      { path: 'orderNumber', message: 'That is not a valid order number' },
    ]);
  }
  return orderNumber;
}

export async function placeOrder(req: Request, res: Response): Promise<void> {
  const userId = currentUserId(req);
  const input = createOrderSchema.parse(req.body);
  const { order, created } = await ordersService.placeOrder(userId, input);
  // 201 = a new order. 200 = the same payment reference was used before, here is the first order.
  res.status(created ? 201 : 200).json({ success: true, data: order });
}

export async function listMyOrders(req: Request, res: Response): Promise<void> {
  const userId = currentUserId(req);
  const { page, pageSize } = paginationQuerySchema.parse(req.query);
  const { orders, total } = await ordersService.listMyOrders(userId, page, pageSize);
  res.json({ success: true, data: orders, meta: { page, pageSize, total } });
}

export async function getMyOrder(req: Request, res: Response): Promise<void> {
  const userId = currentUserId(req);
  const orderNumber = readOrderNumber(req.params.orderNumber);
  res.json({ success: true, data: await ordersService.getMyOrder(userId, orderNumber) });
}
