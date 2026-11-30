import { describe, expect, it } from 'vitest';
import { getSafeRedirect } from './safe-redirect';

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
