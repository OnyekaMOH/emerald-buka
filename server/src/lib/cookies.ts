import type { CookieOptions, Response } from 'express';
import { env } from '../config/env';

export const ACCESS_COOKIE = 'access_token';
export const REFRESH_COOKIE = 'refresh_token';

/** The refresh cookie is only sent to the auth routes, never to menu or order requests */
const REFRESH_COOKIE_PATH = '/api/v1/auth';

const baseOptions: CookieOptions = {
  httpOnly: true, // JavaScript on the page can never read these cookies (blocks theft through XSS)
  secure: env.COOKIE_SECURE, // true in production: sent over HTTPS only
  sameSite: 'lax', // not sent with requests started by other websites (helps against CSRF)
};

export function setSessionCookies(res: Response, accessToken: string, refreshToken: string): void {
  res.cookie(ACCESS_COOKIE, accessToken, {
    ...baseOptions,
    path: '/',
    maxAge: env.ACCESS_TOKEN_TTL_MINUTES * 60 * 1000,
  });
  res.cookie(REFRESH_COOKIE, refreshToken, {
    ...baseOptions,
    path: REFRESH_COOKIE_PATH,
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
  });
}

/** To remove a cookie, the browser needs the SAME name, path and flags it was set with */
export function clearSessionCookies(res: Response): void {
  res.clearCookie(ACCESS_COOKIE, { ...baseOptions, path: '/' });
  res.clearCookie(REFRESH_COOKIE, { ...baseOptions, path: REFRESH_COOKIE_PATH });
}
