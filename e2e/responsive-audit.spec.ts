import { expect, test } from '@playwright/test';

/*
 * Screen-size audit. For each common screen size and each main page, it checks:
 *  - the page never scrolls sideways
 *  - nothing sits partly off the right edge of the screen
 *  - buttons and links are big enough to tap (44 px, the usual guideline)
 *  - the page raises no script errors
 */

const SIZES = [
  { name: 'small phone', width: 320, height: 568 },
  { name: 'older phone', width: 360, height: 740 },
  { name: 'iPhone SE', width: 375, height: 667 },
  { name: 'iPhone 14', width: 390, height: 844 },
  { name: 'large phone', width: 430, height: 932 },
  { name: 'tablet portrait', width: 768, height: 1024 },
  { name: 'tablet landscape', width: 1024, height: 768 },
  { name: 'laptop', width: 1280, height: 800 },
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'wide screen', width: 1920, height: 1080 },
];

/*
 * No API server runs during e2e tests, so the menu would load with no categories.
 * These fixtures give the menu real categories and meals, so the category row and meal cards are checked too.
 */
const CATEGORIES = [
  'Soups & Swallows',
  'Grills & Proteins',
  'Rice Dishes',
  'Snacks & Sides',
  'Drinks',
];
const MEAL = {
  id: 'meal-1',
  categoryId: 'cat-1',
  name: 'Jollof Rice with Fried Plantain',
  slug: 'jollof-rice',
  description: 'Smoky party jollof with sweet fried plantain.',
  price: 2500,
  imageUrl: '/meals/jollof-rice.jpg',
  isSpicy: true,
  isVegetarian: false,
  isAvailable: true,
  addOns: [{ id: 'add-1', name: 'Extra chicken', price: 800, isAvailable: true }],
};

test.beforeEach(async ({ page }) => {
  await page.route('**/api/v1/categories', (route) =>
    route.fulfill({
      json: {
        data: CATEGORIES.map((name, i) => ({
          id: `cat-${i + 1}`,
          name,
          slug: name
            .toLowerCase()
            .replace(/[^a-z]+/g, '-')
            .replace(/-$/, ''),
          sortOrder: i,
        })),
      },
    }),
  );
  await page.route('**/api/v1/meals**', (route) =>
    route.fulfill({ json: { data: [MEAL], meta: { total: 1, page: 1, pageSize: 50 } } }),
  );
});

const PAGES = ['/', '/menu', '/cart', '/login', '/register', '/forgot-password'];

interface Finding {
  size: string;
  page: string;
  problem: string;
}

for (const size of SIZES) {
  for (const path of PAGES) {
    test(`${path} at ${size.width}px (${size.name}) fits the screen`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.setViewportSize({ width: size.width, height: size.height });
      await page.goto(path);
      await page.waitForLoadState('networkidle');

      const findings = await page.evaluate(
        ({ width }) => {
          const out: string[] = [];
          const root = document.documentElement;
          if (root.scrollWidth > width) {
            out.push(`page is ${root.scrollWidth - width}px wider than the screen`);
          }
          const offRight: string[] = [];
          const smallTargets: string[] = [];
          for (const el of Array.from(document.querySelectorAll('body *'))) {
            const rect = el.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) continue;
            const style = getComputedStyle(el);
            if (style.display === 'none' || style.visibility === 'hidden') continue;
            if (rect.right > width + 1 && !el.closest('[aria-hidden="true"], .overflow-x-auto')) {
              offRight.push(
                `${el.tagName.toLowerCase()} "${(el.textContent ?? '').trim().slice(0, 30)}"`,
              );
            }
            const isTarget =
              el.tagName === 'BUTTON' || el.tagName === 'A' || el.getAttribute('role') === 'button';
            // Skip link is hidden until it is focused, so it is not a tap target
            if (el.textContent?.trim() === 'Skip to content') continue;
            // Links inside a sentence are exempt (WCAG 2.2 allows inline text links)
            if (el.tagName === 'A' && el.parentElement?.tagName === 'P') continue;
            // A "stretched" link covers its whole card, so the card is the real tap target
            const stretched = getComputedStyle(el, '::after').position === 'absolute';
            const targetRect = stretched
              ? (el.closest('article, li, [class*="rounded"]') ?? el).getBoundingClientRect()
              : rect;
            if (
              isTarget &&
              targetRect.width > 0 &&
              targetRect.right <= width &&
              (targetRect.width < 44 - 0.5 || targetRect.height < 44 - 0.5)
            ) {
              smallTargets.push(
                `${el.tagName.toLowerCase()} "${(el.textContent ?? el.getAttribute('aria-label') ?? '').trim().slice(0, 30)}" is ${Math.round(targetRect.width)}×${Math.round(targetRect.height)}px`,
              );
            }
          }
          if (offRight.length) out.push(`off the right edge: ${offRight.slice(0, 3).join('; ')}`);
          if (smallTargets.length)
            out.push(
              `small tap targets (${smallTargets.length}): ${smallTargets.slice(0, 3).join('; ')}`,
            );
          return out;
        },
        { width: size.width },
      );

      const problems = [...findings, ...errors.map((e) => `script error: ${e}`)];
      const finding: Finding[] = problems.map((problem) => ({
        size: size.name,
        page: path,
        problem,
      }));
      if (finding.length) console.log('AUDIT ' + JSON.stringify(finding));
      expect.soft(problems, problems.join(' | ')).toEqual([]);
    });
  }
}

test.describe('phone fixes', () => {
  test('header fits on the smallest phone (320px)', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    const { scroll, client } = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    expect(scroll).toBeLessThanOrEqual(client);
  });

  test('footer links are at least 44px tall', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    const heights = await page
      .locator('footer nav a')
      .evaluateAll((links) => links.map((a) => a.getBoundingClientRect().height));
    expect(heights.length).toBeGreaterThan(0);
    for (const h of heights) expect(h).toBeGreaterThanOrEqual(44);
  });

  test('menu shows a swipe hint on phones', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/menu');
    await page.waitForLoadState('networkidle');
    await expect(page.getByText('Swipe sideways to see all categories.')).toBeVisible();
  });
});
