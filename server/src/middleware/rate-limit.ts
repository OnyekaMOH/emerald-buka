import rateLimit from 'express-rate-limit';
import { env } from '../config/env';

interface LimiterOptions {
  windowMinutes: number;
  /** Most requests one address may make during the window */
  limit: number;
  /** What the person is told when they go over */
  message: string;
  /** When true, only FAILED requests (status 400 and above) are counted */
  countOnlyFailures?: boolean;
  /** When true, only SUCCESSFUL requests are counted (refused requests are left to the general limit) */
  countOnlySuccesses?: boolean;
}

/**
 * Builds a rate limiter. Counting is per IP address, in memory (fine for one server;
 * a shared store such as Redis is needed if we ever run several copies).
 */
export function createLimiter({
  windowMinutes,
  limit,
  message,
  countOnlyFailures = false,
  countOnlySuccesses = false,
}: LimiterOptions) {
  return rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit,
    standardHeaders: 'draft-7', // tells well-behaved clients how many requests they have left
    legacyHeaders: false,
    skipSuccessfulRequests: countOnlyFailures,
    skipFailedRequests: countOnlySuccesses,
    handler: (_req, res) => {
      res.status(429).json({ success: false, error: { code: 'RATE_LIMITED', message } });
    },
  });
}

/** The general limit for the whole API */
export const apiLimiter = createLimiter({
  windowMinutes: env.RATE_LIMIT_WINDOW_MINUTES,
  limit: env.RATE_LIMIT_MAX,
  message: 'Too many requests. Please slow down and try again shortly.',
});

const AUTH_MESSAGE = 'Too many attempts. Please wait a few minutes and try again.';

/** Registration: every attempt counts (it stops one address from creating thousands of accounts) */
export const registerLimiter = createLimiter({
  windowMinutes: 15,
  limit: env.AUTH_RATE_LIMIT_MAX,
  message: AUTH_MESSAGE,
});

/** Login: only FAILED attempts count, so a real customer who signs in correctly is never blocked */
export const loginLimiter = createLimiter({
  windowMinutes: 15,
  limit: env.AUTH_RATE_LIMIT_MAX,
  message: AUTH_MESSAGE,
  countOnlyFailures: true,
});

/** Refresh happens quietly in the background, so it gets a more generous limit */
export const refreshLimiter = createLimiter({
  windowMinutes: 15,
  limit: 60,
  message: AUTH_MESSAGE,
});

/**
 * Placing an order: a real customer places a few orders an hour, so 30 in ten minutes from one
 * address is generous. It stops a script from flooding the kitchen with fake orders.
 * Only orders that WORK are counted here: a refused request (bad data, sold out) creates nothing
 * for the kitchen, and the general limit above already covers a flood of those.
 */
export const orderLimiter = createLimiter({
  windowMinutes: 10,
  limit: 30,
  message: 'You are placing orders very quickly. Please wait a few minutes and try again.',
  countOnlySuccesses: true,
});

/**
 * Starting a Paystack payment: every start asks Paystack for a new payment page, so 20 in ten
 * minutes from one address is plenty for a real customer and stops a script from spamming Paystack.
 */
export const paymentStartLimiter = createLimiter({
  windowMinutes: 10,
  limit: 20,
  message: 'Too many payment attempts. Please wait a few minutes and try again.',
});

/** Reset-email checks: at most 10 per connection each hour, so one connection cannot probe many addresses */
export const resetLimiter = createLimiter({
  windowMinutes: 60,
  limit: 10,
  message: 'Too many attempts from this connection. Please wait and try again.',
});
