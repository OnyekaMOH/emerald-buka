import { describe, expect, it } from 'vitest';
import { isIdleTooLong, isSessionUsable } from './session-rules';

const HOUR = 60 * 60 * 1000;
const now = new Date('2026-12-01T12:00:00Z');
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * HOUR);
const hoursFromNow = (hours: number) => new Date(now.getTime() + hours * HOUR);

describe('admin inactivity rule', () => {
  it('signs an admin out after 24 hours without activity', () => {
    expect(isIdleTooLong('ADMIN', hoursAgo(25), now)).toBe(true);
  });

  it('keeps an admin signed in at 23 hours without activity', () => {
    expect(isIdleTooLong('ADMIN', hoursAgo(23), now)).toBe(false);
  });

  it('never applies the rule to customers', () => {
    expect(isIdleTooLong('CUSTOMER', hoursAgo(24 * 30), now)).toBe(false);
  });
});

describe('isSessionUsable', () => {
  const active = {
    role: 'CUSTOMER' as const,
    revokedAt: null,
    expiresAt: hoursFromNow(24),
    lastUsedAt: hoursAgo(1),
  };

  it('accepts an active session', () => {
    expect(isSessionUsable(active, now)).toBe(true);
  });

  it('refuses a session that was signed out (logout)', () => {
    expect(isSessionUsable({ ...active, revokedAt: hoursAgo(0.1) }, now)).toBe(false);
  });

  it('refuses a session past its expiry', () => {
    expect(isSessionUsable({ ...active, expiresAt: hoursAgo(1) }, now)).toBe(false);
  });

  it('refuses an idle admin session', () => {
    expect(isSessionUsable({ ...active, role: 'ADMIN', lastUsedAt: hoursAgo(25) }, now)).toBe(
      false,
    );
  });
});
