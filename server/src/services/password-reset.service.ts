import { AppError } from '../lib/app-error';
import { firebaseAuth } from '../lib/firebase-admin';
import { prisma } from '../lib/prisma';
import { resetEmailLimiter } from '../lib/reset-limits';

/*
 * Forgot password. The reset email itself is sent by Firebase (from the website). Before that, this
 * checks three things:
 * 1. The address is not asking too often (3 an hour, 60 seconds apart).
 * 2. The address belongs to a customer of ours. If not, the person is told, on the field itself.
 * 3. The customer has a Firebase account, so the reset can work. It is created here the first time.
 */
export async function checkResetEmail(email: string): Promise<void> {
  const refusal = resetEmailLimiter.check(email);
  if (refusal) throw new AppError(429, 'RESET_LIMITED', refusal);

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw new AppError(
      404,
      'EMAIL_NOT_REGISTERED',
      'No account uses this email. Check the spelling, or create an account.',
    );
  }

  const auth = firebaseAuth();
  if (!auth) {
    throw new AppError(
      503,
      'RESET_UNAVAILABLE',
      'Password reset is not available right now. Please try again later.',
    );
  }

  try {
    await auth.getUserByEmail(email);
  } catch (error) {
    if ((error as { code?: string }).code !== 'auth/user-not-found') throw error;
    try {
      // No password here: the customer sets one through the reset email
      await auth.createUser({ email, displayName: user.name });
    } catch (createError) {
      // Another request created it a moment ago: that is fine
      if ((createError as { code?: string }).code !== 'auth/email-already-exists')
        throw createError;
    }
  }
}
