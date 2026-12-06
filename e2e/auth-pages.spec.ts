import { expect, test } from '@playwright/test';

test('the login page offers forgot password and the sign-in form', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Forgot password?' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Log in' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
});

test('the forgot password page asks for an email and a reset link', async ({ page }) => {
  await page.goto('/forgot-password');
  await expect(page.getByRole('heading', { name: 'Reset your password' })).toBeVisible();
  await expect(page.getByLabel('Email', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send reset link' })).toBeVisible();
});

test('a badly typed email is refused on the field, before anything is sent', async ({ page }) => {
  await page.goto('/forgot-password');
  await page.getByLabel('Email', { exact: true }).fill('not-an-email');
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByText('Enter a valid email address.')).toBeVisible();
});

test('the confirmation link brings the customer back to log in', async ({ page }) => {
  await page.goto('/login?confirmed=1');
  await expect(page.getByText('Your email is confirmed. Log in to continue.')).toBeVisible();
});

test('the register page asks for a Gmail address', async ({ page }) => {
  await page.goto('/register');
  await expect(page.getByRole('note')).toContainText('Gmail address');
});

test('opening the sign-in page without a link sends the person to log in', async ({ page }) => {
  await page.goto('/finish-sign-in');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
});
