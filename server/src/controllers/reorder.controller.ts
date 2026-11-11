import type { Request, Response } from 'express';
import { currentUserId } from '../lib/current-user';
import { readOrderNumber } from '../lib/order-number';
import * as reorderService from '../services/reorder.service';

/** A read-only plan: which lines of one of MY past orders can go back in the cart today. */
export async function getReorderPlan(req: Request, res: Response): Promise<void> {
  const userId = currentUserId(req);
  const orderNumber = readOrderNumber(req.params.orderNumber);
  res.json({ success: true, data: await reorderService.buildReorderPlan(userId, orderNumber) });
}
