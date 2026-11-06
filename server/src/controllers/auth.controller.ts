import { loginSchema, registerSchema } from '@buka/shared';
import type { Request, Response } from 'express';
import { AppError } from '../lib/app-error';
import { REFRESH_COOKIE, clearSessionCookies, setSessionCookies } from '../lib/cookies';
import * as authService from '../services/auth.service';

/*
 * Controllers are thin translators between HTTP and the service:
 * check the input, call the service, set cookies, send the answer.
 * Express 5 passes errors from async functions to the error handler by itself.
 * The answer's "data" is the user object itself, which is what the frontend's api/auth.ts expects.
 */

function readRefreshCookie(req: Request): string | undefined {
  const value: unknown = req.cookies?.[REFRESH_COOKIE];
  return typeof value === 'string' ? value : undefined;
}

export async function register(req: Request, res: Response): Promise<void> {
  const input = registerSchema.parse(req.body); // unknown or extra fields (like "role") are rejected here
  const result = await authService.register(input);
  setSessionCookies(res, result.accessToken, result.refreshToken);
  res.status(201).json({ success: true, data: result.user });
}

export async function login(req: Request, res: Response): Promise<void> {
  const input = loginSchema.parse(req.body);
  const result = await authService.login(input);
  setSessionCookies(res, result.accessToken, result.refreshToken);
  res.json({ success: true, data: result.user });
}

export async function refresh(req: Request, res: Response): Promise<void> {
  try {
    const result = await authService.refreshSession(readRefreshCookie(req));
    setSessionCookies(res, result.accessToken, result.refreshToken);
    res.json({ success: true, data: result.user });
  } catch (error) {
    // A failed refresh means the browser's cookies are useless: remove them so it stops sending them
    if (error instanceof AppError && error.status === 401) clearSessionCookies(res);
    throw error;
  }
}

export async function logout(req: Request, res: Response): Promise<void> {
  await authService.logout(readRefreshCookie(req));
  clearSessionCookies(res);
  res.status(204).end();
}

export async function me(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in'); // requireAuth already ran
  const user = await authService.getMe(req.auth.userId);
  res.json({ success: true, data: user });
}
