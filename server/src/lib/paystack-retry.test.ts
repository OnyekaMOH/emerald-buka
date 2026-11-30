import { afterEach, describe, expect, it, vi } from 'vitest';
import { verifyTransaction } from './paystack';

const goodAnswer = {
  status: true,
  data: { status: 'success', reference: 'EBP-1', amount: 1000, currency: 'NGN', metadata: {} },
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('checking a payment with Paystack', () => {
  it('tries again after a connection problem, then succeeds', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockResolvedValueOnce(new Response(JSON.stringify(goodAnswer), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await verifyTransaction('EBP-1');

    expect(result?.status).toBe('success');
    expect(fetchMock).toHaveBeenCalledTimes(3);
  }, 15_000);

  it('tries again when Paystack answers with a server error', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('{}', { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(goodAnswer), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(verifyTransaction('EBP-1')).resolves.toMatchObject({ status: 'success' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  }, 15_000);

  it('does not try again when Paystack says the reference is unknown', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 404 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(verifyTransaction('EBP-1')).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
