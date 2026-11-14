import { Router } from 'express';
import { csrfGuard } from '../middleware/csrf-guard';
import { noStore } from '../middleware/no-store';
import { apiLimiter } from '../middleware/rate-limit';
import { adminRouter } from './admin.routes';
import { authRouter } from './auth.routes';
import { healthRouter } from './health.routes';
import { loyaltyRouter } from './loyalty.routes';
import { menuRouter } from './menu.routes';
import { ordersRouter } from './orders.routes';
import { paymentsRouter } from './payments.routes';

/**
 * Everything under /api/v1. ORDER MATTERS: Express runs these top to bottom.
 *   1. health: first, so monitoring pings are never rate limited or blocked
 *   2. the general rate limit
 *   3. the CSRF guard: every route added below is protected automatically
 *   4. the no-store header on everything that carries personal data
 *   5. feature routers: auth (B2), menu (B3), admin (B4, B6, B7), orders (B5, B7), loyalty (B7),
 *      payments (B8d part 2)
 */
export const apiRouter: Router = Router();

apiRouter.use(healthRouter);
apiRouter.use(apiLimiter);
apiRouter.use(csrfGuard);

// Personal data must never be kept by a cache. The public menu is left out on purpose.
apiRouter.use(['/auth', '/orders', '/admin', '/loyalty', '/payments'], noStore);

apiRouter.use('/auth', authRouter);
apiRouter.use(menuRouter);
apiRouter.use('/admin', adminRouter); // ADMIN only: the guard sits inside admin.routes.ts
apiRouter.use('/orders', ordersRouter); // signed-in customers: the guard sits inside orders.routes.ts
apiRouter.use('/loyalty', loyaltyRouter); // signed-in customers: the guard sits inside loyalty.routes.ts
apiRouter.use('/payments', paymentsRouter); // signed-in customers: the guard sits inside payments.routes.ts
