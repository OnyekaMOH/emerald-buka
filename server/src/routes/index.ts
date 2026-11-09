import { Router } from 'express';
import { csrfGuard } from '../middleware/csrf-guard';
import { apiLimiter } from '../middleware/rate-limit';
import { adminRouter } from './admin.routes';
import { authRouter } from './auth.routes';
import { healthRouter } from './health.routes';
import { menuRouter } from './menu.routes';
import { ordersRouter } from './orders.routes';

/**
 * Everything under /api/v1. ORDER MATTERS: Express runs these top to bottom.
 *   1. health: first, so monitoring pings are never rate limited or blocked
 *   2. the general rate limit
 *   3. the CSRF guard: every route added below is protected automatically
 *   4. feature routers: auth (B2), menu (B3), admin menu (B4), orders (B5), and so on
 */
export const apiRouter: Router = Router();

apiRouter.use(healthRouter);
apiRouter.use(apiLimiter);
apiRouter.use(csrfGuard);

apiRouter.use('/auth', authRouter);
apiRouter.use(menuRouter);
apiRouter.use('/admin', adminRouter); // ADMIN only: the guard sits inside admin.routes.ts
apiRouter.use('/orders', ordersRouter); // signed-in customers: the guard sits inside orders.routes.ts
// B6 and later add their routers here, for example: the admin order screens.
