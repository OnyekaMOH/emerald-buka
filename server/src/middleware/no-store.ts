import type { RequestHandler } from 'express';

/**
 * Tells browsers and any cache on the way (a proxy, a hosting layer) NOT to keep the answer.
 * Used on everything that carries personal data: sign-in, orders, loyalty, admin.
 * Without it, a shared computer or a careless proxy could hand one person's orders to the next.
 * (The public menu does not use it: it is the same for everyone.)
 */
export const noStore: RequestHandler = (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
};
