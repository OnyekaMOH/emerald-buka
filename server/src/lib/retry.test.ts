import { describe, expect, it, vi } from 'vitest';
import { backoffDelayMs, withRetry } from '@buka/shared';

// random() = 0.5 gives exactly the middle of the jitter range (no change to the wait)
const MIDDLE = () => 0.5;

describe('backoffDelayMs', () => {
  it('doubles the wait each time: 500 ms, 1 s, 2 s', () => {
    expect(backoffDelayMs(1, undefined, MIDDLE)).toBe(500);
    expect(backoffDelayMs(2, undefined, MIDDLE)).toBe(1000);
    expect(backoffDelayMs(3, undefined, MIDDLE)).toBe(2000);
  });

  it('never waits longer than 4 seconds', () => {
    expect(backoffDelayMs(10, undefined, MIDDLE)).toBe(4000);
  });

  it('keeps the wait within 20% either way', () => {
    expect(backoffDelayMs(1, undefined, () => 0)).toBe(400);
    expect(backoffDelayMs(1, undefined, () => 0.999999)).toBe(600);
  });
});

describe('withRetry', () => {
  const noWait = async () => undefined;

  it('returns the answer straight away when nothing fails', async () => {
    const task = vi.fn(async () => 'ok');
    await expect(withRetry(task, () => true, undefined, noWait)).resolves.toBe('ok');
    expect(task).toHaveBeenCalledTimes(1);
  });

  it('tries again until it succeeds', async () => {
    let calls = 0;
    const task = async () => {
      calls += 1;
      if (calls < 3) throw new Error('busy');
      return 'done';
    };
    await expect(withRetry(task, () => true, undefined, noWait)).resolves.toBe('done');
    expect(calls).toBe(3);
  });

  it('stops after the maximum number of tries and throws the last failure', async () => {
    const task = vi.fn(async () => {
      throw new Error('still down');
    });
    await expect(withRetry(task, () => true, undefined, noWait)).rejects.toThrow('still down');
    expect(task).toHaveBeenCalledTimes(4); // the first try and 3 retries
  });

  it('does not retry a failure that is not worth retrying', async () => {
    const task = vi.fn(async () => {
      throw new Error('wrong input');
    });
    await expect(withRetry(task, () => false, undefined, noWait)).rejects.toThrow('wrong input');
    expect(task).toHaveBeenCalledTimes(1);
  });

  it('waits longer each time', async () => {
    const waits: number[] = [];
    const task = vi.fn(async () => {
      throw new Error('down');
    });
    await expect(
      withRetry(
        task,
        () => true,
        undefined,
        async (ms) => {
          waits.push(ms);
        },
        MIDDLE,
      ),
    ).rejects.toThrow();
    expect(waits).toEqual([500, 1000, 2000]);
  });
});
