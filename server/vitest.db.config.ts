import 'dotenv/config';
import { defineConfig } from 'vitest/config';

// Tests that use a REAL database. They run one at a time, and only against the local
// emerald_buka_test database (the guard in each test file refuses anything else).
const local = new URL(process.env.DATABASE_URL ?? 'postgresql://localhost/none');
local.pathname = '/emerald_buka_test';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.db.test.ts'],
    fileParallelism: false,
    testTimeout: 30_000,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: local.toString(),
      CLIENT_ORIGIN: 'http://localhost:5173',
      JWT_ACCESS_SECRET: 'test-only-secret-that-is-long-enough-1234567890',
      ACCESS_TOKEN_TTL_MINUTES: '5',
      PAYSTACK_SECRET_KEY: 'sk_test_abc123',
    },
  },
});
