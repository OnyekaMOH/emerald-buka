import 'dotenv/config';
import { z } from 'zod';

/** True when the name is a real time zone, for example "Africa/Lagos" (a typo makes the server refuse to start) */
function isKnownTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().default(4000),
    DATABASE_URL: z.string().min(1),
    // Reduced to its exact "origin" (scheme + host + port, no trailing slash), because the
    // browser sends the Origin header in exactly that form and we compare the two text values.
    CLIENT_ORIGIN: z
      .string()
      .url()
      .transform((value) => new URL(value).origin),
    JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
    // The Firebase service account key, written in one line as base64. Empty = Firebase features are off.
    FIREBASE_SERVICE_ACCOUNT_BASE64: z.string().min(1).optional(),
    ACCESS_TOKEN_TTL_MINUTES: z.coerce.number().int().positive().default(5),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(7),
    COOKIE_SECURE: z
      .enum(['true', 'false'])
      .default('false')
      .transform((v) => v === 'true'),
    RATE_LIMIT_WINDOW_MINUTES: z.coerce.number().int().positive().default(15),
    RATE_LIMIT_MAX: z.coerce.number().int().positive().default(600),
    AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
    // The restaurant's own clock: "sales today" on the dashboard means today HERE, not in the server's zone
    RESTAURANT_TIMEZONE: z
      .string()
      .default('Africa/Lagos')
      .refine(
        isKnownTimeZone,
        'RESTAURANT_TIMEZONE is not a valid time zone name, for example Africa/Lagos',
      ),
    // Paystack TEST secret key. Empty or missing = card payment is off and the demo payment is used.
    // Only test keys are accepted for now: a live key would take real money (that is Phase 7).
    PAYSTACK_SECRET_KEY: z.preprocess(
      (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
      z
        .string()
        .trim()
        .regex(
          /^sk_test_[A-Za-z0-9]+$/,
          'PAYSTACK_SECRET_KEY must be a Paystack TEST secret key (sk_test_...)',
        )
        .optional(),
    ),
  })
  // Two safety nets: a production server must never run with insecure cookies or a placeholder secret.
  .refine((e) => e.NODE_ENV !== 'production' || e.COOKIE_SECURE, {
    message: 'COOKIE_SECURE must be true in production',
    path: ['COOKIE_SECURE'],
  })
  .refine((e) => e.NODE_ENV !== 'production' || !e.JWT_ACCESS_SECRET.includes('CHANGE_ME'), {
    message: 'JWT_ACCESS_SECRET still has the placeholder value',
    path: ['JWT_ACCESS_SECRET'],
  });

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  // Print WHICH variables are wrong, never their values (they may be secrets).
  const problems = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
  console.error('Invalid environment variables:\n' + problems.join('\n'));
  process.exit(1);
}

export const env = parsed.data;
