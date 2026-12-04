import { describe, expect, it } from 'vitest';
import { getPostLoginPath, getSafeRedirect } from './safe-redirect';

describe('getSafeRedirect', () => {
  it('goes to the menu when no page was saved', () => {
    expect(getSafeRedirect(undefined)).toBe('/');
  });

  it('keeps an ordinary page inside the site', () => {
    expect(getSafeRedirect({ from: '/checkout' })).toBe('/checkout');
  });

  it('refuses other websites', () => {
    expect(getSafeRedirect({ from: '//evil.example' })).toBe('/');
    expect(getSafeRedirect({ from: 'https://evil.example' })).toBe('/');
  });

  it('refuses backslash tricks', () => {
    expect(getSafeRedirect({ from: '/\\evil.example' })).toBe('/');
  });

  it('never sends someone back to the login page', () => {
    expect(getSafeRedirect({ from: '/login' })).toBe('/');
  });

  it('never sends someone to a private page', () => {
    expect(getSafeRedirect({ from: '/orders/12' })).toBe('/');
    expect(getSafeRedirect({ from: '/account' })).toBe('/');
  });
});

describe('getPostLoginPath', () => {
  it('sends an admin to the dashboard when no page was saved', () => {
    expect(getPostLoginPath('ADMIN', undefined)).toBe('/admin');
  });

  it('sends an admin to the dashboard even when a page was saved', () => {
    expect(getPostLoginPath('ADMIN', { from: '/checkout' })).toBe('/admin');
  });

  it('sends a customer to the menu when no page was saved', () => {
    expect(getPostLoginPath('CUSTOMER', undefined)).toBe('/');
  });

  it('sends a customer back to the page they wanted', () => {
    expect(getPostLoginPath('CUSTOMER', { from: '/checkout' })).toBe('/checkout');
  });
});
