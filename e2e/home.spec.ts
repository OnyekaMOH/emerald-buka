import { expect, test } from '@playwright/test';

test('the home page opens with the site title', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Emerald Buka | Food Ordering');
});

test('the features section shows four cards and no owner or theme cards', async ({ page }) => {
  await page.goto('/');
  const heading = page.getByRole('heading', { name: 'Made for hungry people' });
  const list = heading.locator('xpath=following::ul[1]');
  const cards = list.locator('h3');

  await expect(cards).toHaveCount(4);
  await expect(cards).toHaveText([
    'Smart filters',
    'Reorder in a tap',
    'Loyalty points',
    'Pickup or rider',
  ]);
  await expect(page.getByText('Owner dashboard')).toHaveCount(0);
  await expect(page.getByText('Light and dark')).toHaveCount(0);
});

test('the features cards sit in two columns on a desktop screen', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  const list = page
    .getByRole('heading', { name: 'Made for hungry people' })
    .locator('xpath=following::ul[1]');
  const columns = await list.evaluate(
    (el) => getComputedStyle(el).gridTemplateColumns.split(' ').length,
  );
  expect(columns).toBe(2);
});
