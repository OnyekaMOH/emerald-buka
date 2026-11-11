import { Router } from 'express';
import * as loyaltyController from '../controllers/loyalty.controller';
import { requireAuth } from '../middleware/auth';

export const loyaltyRouter: Router = Router();

// Signed-in customers only, applied once. There is deliberately NO route that changes points:
// they change only when an admin completes an order.
loyaltyRouter.use(requireAuth);
loyaltyRouter.get('/', loyaltyController.getLoyalty);
