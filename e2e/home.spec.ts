import { expect, test } from '@playwright/test';

test('the home page opens with the site title', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Emerald Buka | Food Ordering');
});
