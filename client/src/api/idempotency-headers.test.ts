import { afterEach, describe, expect, it, vi } from 'vitest';
import { newIdempotencyKey } from '../lib/idempotency';
import { advanceOrderStatus, cancelOrder } from './orders';
import { http } from './http';
import { startCardPayment } from './payments';

const KEY_PATTERN = /^[A-Za-z0-9_-]{8,100}$/;

// The calls are stopped right after the request is sent: these tests only check the headers.
function stopAfterSend(method: 'post' | 'patch') {
  return vi.spyOn(http, method).mockRejectedValue(new Error('stopped by the test'));
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('idempotency keys in the website', () => {
  it('makes a new valid key every time', () => {
    const first = newIdempotencyKey();
    const second = newIdempotencyKey();
    expect(first).toMatch(KEY_PATTERN);
    expect(second).toMatch(KEY_PATTERN);
    expect(first).not.toBe(second);
  });

  it('sends the payment key with the payment start request', async () => {
    const spy = stopAfterSend('post');
    const key = 'payment-attempt-0001';
    await expect(
      startCardPayment(
        {
          fulfillment: 'PICKUP',
          items: [],
          contactPhone: '08012345678',
        } as never,
        key,
      ),
    ).rejects.toThrow();
    expect(spy).toHaveBeenCalledWith(
      '/payments/paystack/start',
      expect.anything(),
      expect.objectContaining({ headers: { 'Idempotency-Key': key } }),
    );
  });

  it('sends a key with the admin status change', async () => {
    const spy = stopAfterSend('patch');
    await expect(
      advanceOrderStatus({ orderNumber: 'EB-000012', status: 'PREPARING' }),
    ).rejects.toThrow();
    const headers = spy.mock.calls[0]?.[2] as { headers: Record<string, string> };
    expect(headers.headers['Idempotency-Key']).toMatch(KEY_PATTERN);
  });

  it('sends a key with the admin cancel', async () => {
    const spy = stopAfterSend('post');
    await expect(
      cancelOrder({ orderNumber: 'EB-000012', reason: 'Out of rice' }),
    ).rejects.toThrow();
    const headers = spy.mock.calls[0]?.[2] as { headers: Record<string, string> };
    expect(headers.headers['Idempotency-Key']).toMatch(KEY_PATTERN);
  });
});
