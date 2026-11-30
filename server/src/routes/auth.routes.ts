import { Router } from 'express';
import * as authController from '../controllers/auth.controller';
import { requireAuth } from '../middleware/auth';
import {
  loginLimiter,
  refreshLimiter,
  registerLimiter,
  resetLimiter,
} from '../middleware/rate-limit';

export const authRouter: Router = Router();

// The general limiter and the CSRF guard already ran (see routes/index.ts). These add the strict limits.
authRouter.post('/register', registerLimiter, authController.register);
// Sign-in: the password is checked by Firebase; this route takes the Firebase token and starts our session
authRouter.post('/firebase-login', loginLimiter, authController.firebaseLogin);
// A customer from before the move to Firebase: the old password is checked once, then saved in Firebase
authRouter.post('/move-account', loginLimiter, authController.moveAccount);
// Forgot password: checks the address before Firebase sends the reset email
authRouter.post('/password-reset/check', resetLimiter, authController.checkResetEmail);
authRouter.post('/refresh', refreshLimiter, authController.refresh);
authRouter.post('/logout', authController.logout);
authRouter.get('/me', requireAuth, authController.me);
