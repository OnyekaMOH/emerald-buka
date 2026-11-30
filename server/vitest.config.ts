import { defineConfig } from 'vitest/config';

// Tests never use the real database or the real secrets. These values exist only so the
// server's environment check passes while the tests run.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    exclude: ['src/**/*.db.test.ts'],
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://test:test@localhost:5432/buka_test_unused',
      CLIENT_ORIGIN: 'http://localhost:5173',
      ACCESS_TOKEN_TTL_MINUTES: '5',
      PAYSTACK_SECRET_KEY: 'sk_test_abc123',
      JWT_ACCESS_SECRET: 'test-only-secret-that-is-long-enough-1234567890',
    },
  },
});
