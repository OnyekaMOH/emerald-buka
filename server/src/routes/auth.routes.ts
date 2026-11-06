import { Router } from 'express';
import * as authController from '../controllers/auth.controller';
import { requireAuth } from '../middleware/auth';
import { loginLimiter, refreshLimiter, registerLimiter } from '../middleware/rate-limit';

export const authRouter: Router = Router();

// The general limiter and the CSRF guard already ran (see routes/index.ts). These add the strict limits.
authRouter.post('/register', registerLimiter, authController.register);
authRouter.post('/login', loginLimiter, authController.login);
authRouter.post('/refresh', refreshLimiter, authController.refresh);
authRouter.post('/logout', authController.logout);
authRouter.get('/me', requireAuth, authController.me);
