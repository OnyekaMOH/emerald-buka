import { Router } from 'express';
import { csrfGuard } from '../middleware/csrf-guard';
import { apiLimiter } from '../middleware/rate-limit';
import { healthRouter } from './health.routes';

/**
 * Everything under /api/v1. ORDER MATTERS: Express runs these top to bottom.
 *   1. health: first, so monitoring pings are never rate limited or blocked
 *   2. the general rate limit
 *   3. the CSRF guard: every route added below is protected automatically
 *   4. feature routers: B2 adds auth, B3 menu, B4 admin menu, and so on
 */
export const apiRouter: Router = Router();

apiRouter.use(healthRouter);
apiRouter.use(apiLimiter);
apiRouter.use(csrfGuard);

// B2 and later add their routers here, for example: apiRouter.use('/auth', authRouter);
