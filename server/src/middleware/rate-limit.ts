import rateLimit from 'express-rate-limit';
import { env } from '../config/env';

interface LimiterOptions {
  windowMinutes: number;
  /** Most requests one address may make during the window */
  limit: number;
  /** What the person is told when they go over */
  message: string;
}

/**
 * Builds a rate limiter. Counting is per IP address, in memory (fine for one server;
 * a shared store such as Redis is needed if we ever run several copies).
 * B2 reuses this to make a much stricter limiter for register and login.
 */
export function createLimiter({ windowMinutes, limit, message }: LimiterOptions) {
  return rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit,
    standardHeaders: 'draft-7', // tells well-behaved clients how many requests they have left
    legacyHeaders: false,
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
