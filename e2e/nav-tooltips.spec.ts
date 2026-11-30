import { expect, test } from '@playwright/test';

// Desktop: the name appears under an icon when the mouse rests on it.
test.describe('desktop navbar names', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('the cart name is hidden until the mouse rests on the cart icon', async ({ page }) => {
    await page.goto('/');
    const cart = page.getByRole('link', { name: /^Cart,/ });
    const name = cart.locator('span', { hasText: /^Cart$/ });

    await expect(name).toHaveCSS('opacity', '0');
    await cart.hover();
    await expect(name).toHaveCSS('opacity', '1');
  });

  test('the name waits a moment and then fades in slowly', async ({ page }) => {
    await page.goto('/');
    const cart = page.getByRole('link', { name: /^Cart,/ });
    const name = cart.locator('span', { hasText: /^Cart$/ });

    const timing = await name.evaluate((el) => {
      const style = getComputedStyle(el);
      return {
        delay: style.transitionDelay,
        duration: style.transitionDuration,
        easing: style.transitionTimingFunction,
      };
    });
    expect(timing.delay).toBe('0.3s');
    expect(timing.duration).toBe('0.3s');
    // The ease-in curve starts slowly. The browser reports it as a cubic-bezier value.
    expect(timing.easing).toMatch(/^cubic-bezier\(/);
    expect(timing.easing).not.toBe('linear');
    expect(timing.easing).not.toBe('ease');
  });

  test('the theme button shows its name on hover', async ({ page }) => {
    await page.goto('/');
    const theme = page.getByRole('button', { name: /^Theme:/ });
    const name = theme.locator('xpath=..').locator('span', { hasText: /^Theme$/ });

    await expect(name).toHaveCSS('opacity', '0');
    await theme.hover();
    await expect(name).toHaveCSS('opacity', '1');
  });

  test('the cart name also appears for keyboard users', async ({ page }) => {
    await page.goto('/');
    const cart = page.getByRole('link', { name: /^Cart,/ });
    const name = cart.locator('span', { hasText: /^Cart$/ });

    await cart.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await expect(name).toHaveCSS('opacity', '1');
  });
});

// Phones: the navbar stays as it is today, so no name appears after a tap.
test.describe('phone navbar', () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

  test('tapping the cart does not show its name', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: /^Cart,/ }).tap();
    await page.waitForURL('**/cart');

    const name = page.getByRole('link', { name: /^Cart,/ }).locator('span', { hasText: /^Cart$/ });
    await expect(name).toHaveCSS('opacity', '0');
  });
});
