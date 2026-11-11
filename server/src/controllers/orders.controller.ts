import { createOrderSchema, paginationQuerySchema } from '@buka/shared';
import type { Request, Response } from 'express';
import { currentUserId } from '../lib/current-user';
import { readOrderNumber } from '../lib/order-number';
import * as ordersService from '../services/orders.service';

/*
 * Thin translators between HTTP and the service: check the input, call the service, send the answer.
 * requireAuth has already run on this whole router (see routes/orders.routes.ts), so a signed-in
 * person is known. The body is checked with the STRICT shared schema: it has no price field, and
 * any unexpected field (a "total", a "price", a "userId") is rejected.
 * (Who is asking, and how an order number is read, are now shared with the other controllers:
 * see lib/current-user.ts and lib/order-number.ts.)
 */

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
