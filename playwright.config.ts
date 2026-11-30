import { defineConfig, devices } from '@playwright/test';

// End-to-end tests open the site in a real browser. They start the client dev server if it is not running.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:5180',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // A port of its own, so the test never talks to another app that happens to use the usual port.
  webServer: {
    command: 'npm run dev -w client -- --port 5180 --strictPort',
    url: 'http://localhost:5180',
    reuseExistingServer: false,
  },
});
