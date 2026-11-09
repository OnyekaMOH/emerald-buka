import { adminOrderQuerySchema, cancelOrderSchema, updateOrderStatusSchema } from '@buka/shared';
import type { Request, Response } from 'express';
import { AppError } from '../lib/app-error';
import { readOrderNumber } from '../lib/order-number';
import * as adminOrdersService from '../services/admin-orders.service';

/*
 * Thin translators between HTTP and the service. requireAuth and requireRole('ADMIN') have already
 * run on this whole router (see routes/admin.routes.ts). The bodies are checked with the STRICT shared
 * schemas: the status endpoint accepts exactly one field, "status", and nothing else.
 */

/** Which admin is acting (recorded in the status history). requireAuth guarantees it; we never assume. */
function currentAdminId(req: Request): string {
  const userId = req.auth?.userId;
  if (!userId) throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in');
  return userId;
}

export async function listOrders(req: Request, res: Response): Promise<void> {
  const query = adminOrderQuerySchema.parse(req.query);
  const { orders, total } = await adminOrdersService.listOrders(query);
  res.json({
    success: true,
    data: orders,
    meta: { page: query.page, pageSize: query.pageSize, total },
  });
}

export async function getOrder(req: Request, res: Response): Promise<void> {
  const orderNumber = readOrderNumber(req.params.orderNumber);
  res.json({ success: true, data: await adminOrdersService.getOrder(orderNumber) });
}

export async function updateStatus(req: Request, res: Response): Promise<void> {
  const adminId = currentAdminId(req);
  const orderNumber = readOrderNumber(req.params.orderNumber);
  const input = updateOrderStatusSchema.parse(req.body);
  res.json({
    success: true,
    data: await adminOrdersService.advanceOrderStatus(adminId, orderNumber, input),
  });
}

export async function cancel(req: Request, res: Response): Promise<void> {
  const adminId = currentAdminId(req);
  const orderNumber = readOrderNumber(req.params.orderNumber);
  const input = cancelOrderSchema.parse(req.body);
  res.json({
    success: true,
    data: await adminOrdersService.cancelOrder(adminId, orderNumber, input),
  });
}
