import { expect, test } from '@playwright/test';

// The footer appears on every page. The login page needs no API server, so these run without one.
test.describe('footer contact links', () => {
  test('the email opens a new Gmail message to the restaurant', async ({ page }) => {
    await page.goto('/login');
    const gmail = page.getByRole('link', { name: /Email us on Gmail/ });
    await expect(gmail).toBeVisible();
    const href = await gmail.getAttribute('href');
    expect(href).not.toBeNull();
    const url = new URL(href as string);
    expect(url.origin).toBe('https://mail.google.com');
    expect(url.searchParams.get('view')).toBe('cm');
    expect(url.searchParams.get('to')).toBe('cohortemeraldgroup@gmail.com');
    await expect(gmail).toHaveAttribute('target', '_blank');
    await expect(gmail).toHaveAttribute('rel', /noopener/);
  });

  test('the TikTok link opens the restaurant account with the icon', async ({ page }) => {
    await page.goto('/login');
    const tiktok = page.getByRole('link', { name: /Emerald Buka on TikTok/ });
    await expect(tiktok).toHaveAttribute('href', 'https://www.tiktok.com/@emerald.buka');
    await expect(tiktok).toHaveAttribute('target', '_blank');
    await expect(tiktok).toHaveAttribute('rel', /noopener/);
    await expect(tiktok.locator('svg')).toHaveCount(1);
  });

  test('both contact links are easy to tap on a phone (44px tall)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/login');
    for (const name of [/Email us on Gmail/, /Emerald Buka on TikTok/]) {
      const box = await page.getByRole('link', { name }).boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    }
  });
});

test('the footer contact list shows the address, email and TikTok only', async ({ page }) => {
  await page.goto('/login');
  const contact = page.locator('footer ul').filter({ hasText: 'Wire Road' });
  await expect(contact).toContainText('No. 21, Wire Road, Benin City, Edo State');
  await expect(contact).not.toContainText('091555222111');
  await expect(contact).not.toContainText('8am to 6pm');
});
