import { expect, test, type Page } from '@playwright/test';

// WCAG AA: normal text needs a contrast of at least 4.5 to 1 against its background.
const MINIMUM_CONTRAST = 4.5;

/** Contrast ratio of two colours, computed by the browser itself (so every colour format works) */
async function contrastRatio(page: Page, foreground: string, background: string): Promise<number> {
  return page.evaluate(
    ([fg, bg]) => {
      const canvas = document.createElement('canvas');
      canvas.width = 1;
      canvas.height = 1;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('no canvas');
      const toRgb = (color: string): [number, number, number] => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        const data = ctx.getImageData(0, 0, 1, 1).data;
        return [data[0] ?? 0, data[1] ?? 0, data[2] ?? 0];
      };
      const luminance = ([r, g, b]: [number, number, number]): number => {
        const channel = (value: number): number => {
          const v = value / 255;
          return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
      };
      const a = luminance(toRgb(fg));
      const b = luminance(toRgb(bg));
      const [light, dark] = a > b ? [a, b] : [b, a];
      return (light + 0.05) / (dark + 0.05);
    },
    [foreground, background],
  );
}

/** The colour behind an element: its own background, or the page's if it has none */
async function backgroundBehind(page: Page, selector: string): Promise<string> {
  return page.evaluate((sel) => {
    const element = document.querySelector(sel);
    const own = element ? getComputedStyle(element).backgroundColor : '';
    const page = getComputedStyle(document.body).backgroundColor;
    const transparent = (value: string) =>
      value === '' || /rgba\(0, 0, 0, 0\)|transparent/.test(value);
    return transparent(own)
      ? transparent(page)
        ? getComputedStyle(document.documentElement).backgroundColor
        : page
      : own;
  }, selector);
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`${scheme} mode`, () => {
    test.use({ colorScheme: scheme });

    test('the app shows the chosen mode', async ({ page }) => {
      await page.goto('/');
      const isDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
      expect(isDark).toBe(scheme === 'dark');
    });

    test('the navbar name tooltip is readable', async ({ page }) => {
      await page.goto('/');
      const cart = page.getByRole('link', { name: /^Cart,/ });
      await cart.hover();
      const tip = cart.locator('span', { hasText: /^Cart$/ });
      const colours = await tip.evaluate((el) => {
        const style = getComputedStyle(el);
        return { text: style.color, background: style.backgroundColor };
      });
      const ratio = await contrastRatio(page, colours.text, colours.background);
      expect(ratio, `tooltip contrast is ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(
        MINIMUM_CONTRAST,
      );
    });

    test('the page heading is readable on the menu page', async ({ page }) => {
      await page.goto('/menu');
      const heading = page.getByRole('heading', { level: 1 }).first();
      await expect(heading).toBeVisible();
      const text = await heading.evaluate((el) => getComputedStyle(el).color);
      const background = await backgroundBehind(page, 'h1');
      const ratio = await contrastRatio(page, text, background);
      expect(ratio, `heading contrast is ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(
        MINIMUM_CONTRAST,
      );
    });
  });
}
