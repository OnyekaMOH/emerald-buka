import { Router } from 'express';
import * as ordersController from '../controllers/orders.controller';
import { requireAuth } from '../middleware/auth';
import { orderLimiter } from '../middleware/rate-limit';

export const ordersRouter: Router = Router();

// Everything here needs a signed-in person, applied ONCE for the whole router.
// (The general rate limit and the CSRF guard already ran: see routes/index.ts.)
ordersRouter.use(requireAuth);

ordersRouter.post('/', orderLimiter, ordersController.placeOrder); // place an order
ordersRouter.get('/', ordersController.listMyOrders); // my orders, newest first
ordersRouter.get('/:orderNumber', ordersController.getMyOrder); // one of my orders
