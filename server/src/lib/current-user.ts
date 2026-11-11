import type { Request } from 'express';
import { AppError } from './app-error';

/**
 * Who is asking. requireAuth has already put the signed-in person on the request, but we never
 * assume: no id means no answer. One copy of this rule for every customer-facing controller.
 */
export function currentUserId(req: Request): string {
  const userId = req.auth?.userId;
  if (!userId) throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in');
  return userId;
}
