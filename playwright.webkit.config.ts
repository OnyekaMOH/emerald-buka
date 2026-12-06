import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config';

// Temporary: the screen-size audit only, in Safari's engine (WebKit).
// Other tests use Tab-key focus, which Safari skips by default (a Mac setting), so they stay on Chromium.
export default defineConfig({
  ...base,
  testMatch: /responsive-audit\.spec\.ts/,
  projects: [{ name: 'webkit', use: { ...devices['Desktop Safari'] } }],
});
