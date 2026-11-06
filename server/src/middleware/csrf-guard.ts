import type { RequestHandler } from 'express';
import { env } from '../config/env';
import { AppError } from '../lib/app-error';

const CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * CSRF protection for cookie-based login.
 *
 * The problem: browsers attach cookies to requests automatically, so a hostile website could make
 * a visitor's browser send "cancel this order" to our API, and the login cookie would go along.
 *
 * Two checks stop that, for every request that CHANGES something:
 * 1. A custom header must be present. A hostile site cannot add one without asking our CORS rules
 *    first, and our CORS rules only allow our own frontend.
 * 2. If the browser says where the request came from (Origin header), it must be our frontend.
 *
 * (Reading data with GET is never changed by this, so it does not need protection.)
 * Our frontend adds the header on every request (client/src/api/http.ts, at integration).
 */
export const csrfGuard: RequestHandler = (req, _res, next) => {
  if (!CHANGING_METHODS.has(req.method)) {
    next();
    return;
  }

  if (req.get('X-Requested-With') !== 'XMLHttpRequest') {
    next(new AppError(403, 'CSRF_REJECTED', 'Missing required request header'));
    return;
  }

  const origin = req.get('Origin');
  if (origin !== undefined && origin !== env.CLIENT_ORIGIN) {
    next(new AppError(403, 'CSRF_REJECTED', 'Request origin is not allowed'));
    return;
  }

  next();
};
