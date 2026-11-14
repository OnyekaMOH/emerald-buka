import { confirmPaymentSchema, startPaymentSchema } from '@buka/shared';
import type { Request, Response } from 'express';
import { currentUserId } from '../lib/current-user';
import * as paymentsService from '../services/payments.service';

/*
 * Thin translators between HTTP and the payments service. requireAuth has already run on this
 * whole router (see routes/payments.routes.ts). Both bodies are checked with STRICT shared schemas:
 * the start body has no price and no reference; the confirm body has only the reference.
 */

export function getConfig(_req: Request, res: Response): void {
  res.json({ success: true, data: paymentsService.getPaymentConfig() });
}

export async function startCardPayment(req: Request, res: Response): Promise<void> {
  const userId = currentUserId(req);
  const input = startPaymentSchema.parse(req.body);
  res.status(201).json({
    success: true,
    data: await paymentsService.startCardPayment(userId, input),
  });
}

export async function confirmCardPayment(req: Request, res: Response): Promise<void> {
  const userId = currentUserId(req);
  const { reference } = confirmPaymentSchema.parse(req.body);
  const { order, created } = await paymentsService.confirmCardPayment(userId, reference);
  // 201 = the order was just created. 200 = it already existed (the page was opened again).
  res.status(created ? 201 : 200).json({ success: true, data: order });
}
