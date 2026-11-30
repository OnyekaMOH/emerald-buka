import { describe, expect, it } from 'vitest';
import { ResetEmailLimiter } from './reset-limits';

function clock(start = 1_000_000) {
  let now = start;
  return {
    now: () => now,
    advance: (ms: number) => {
      now += ms;
    },
  };
}

describe('ResetEmailLimiter', () => {
  it('allows the first reset email', () => {
    const time = clock();
    expect(new ResetEmailLimiter(time.now).check('a@example.test')).toBeNull();
  });

  it('asks the person to wait 60 seconds between emails', () => {
    const time = clock();
    const limiter = new ResetEmailLimiter(time.now);
    limiter.check('a@example.test');
    time.advance(30_000);
    expect(limiter.check('a@example.test')).toMatch(/wait 30 seconds/);
    time.advance(31_000);
    expect(limiter.check('a@example.test')).toBeNull();
  });

  it('allows at most 3 reset emails per address in an hour', () => {
    const time = clock();
    const limiter = new ResetEmailLimiter(time.now);
    for (let i = 0; i < 3; i += 1) {
      expect(limiter.check('a@example.test')).toBeNull();
      time.advance(61_000);
    }
    expect(limiter.check('a@example.test')).toMatch(/Too many reset requests/);
  });

  it('counts each address separately', () => {
    const time = clock();
    const limiter = new ResetEmailLimiter(time.now);
    expect(limiter.check('a@example.test')).toBeNull();
    expect(limiter.check('b@example.test')).toBeNull();
  });

  it('allows again once the hour has passed', () => {
    const time = clock();
    const limiter = new ResetEmailLimiter(time.now);
    for (let i = 0; i < 3; i += 1) {
      limiter.check('a@example.test');
      time.advance(61_000);
    }
    time.advance(60 * 60_000);
    expect(limiter.check('a@example.test')).toBeNull();
  });
});
