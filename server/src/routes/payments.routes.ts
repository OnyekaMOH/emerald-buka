import { Router } from 'express';
import * as paymentsController from '../controllers/payments.controller';
import { requireAuth } from '../middleware/auth';
import { orderLimiter, paymentStartLimiter } from '../middleware/rate-limit';

export const paymentsRouter: Router = Router();

// Signed-in customers only, applied ONCE for the whole router.
// (The general rate limit and the CSRF guard already ran: see routes/index.ts.)
paymentsRouter.use(requireAuth);

paymentsRouter.get('/config', paymentsController.getConfig); // demo payment or Paystack?
paymentsRouter.post('/paystack/start', paymentStartLimiter, paymentsController.startCardPayment);
paymentsRouter.post('/paystack/confirm', orderLimiter, paymentsController.confirmCardPayment);
