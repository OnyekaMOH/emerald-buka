import { AxiosError, type AxiosResponse } from 'axios';
import { describe, expect, it } from 'vitest';
import { isRetryableRequestError } from './retry-policy';

function responseError(status: number, data: unknown = {}): AxiosError {
  const response = { status, data, headers: {}, statusText: '', config: {} } as AxiosResponse;
  return new AxiosError('failed', 'ERR_BAD_RESPONSE', undefined, undefined, response);
}

describe('isRetryableRequestError', () => {
  it('retries when there is no answer at all', () => {
    expect(isRetryableRequestError(new AxiosError('offline', 'ERR_NETWORK'))).toBe(true);
    expect(isRetryableRequestError(new AxiosError('slow', 'ECONNABORTED'))).toBe(true);
  });

  it('retries when the server is busy or briefly down', () => {
    for (const status of [429, 502, 503, 504]) {
      expect(isRetryableRequestError(responseError(status))).toBe(true);
    }
  });

  it('retries when the same action is still running on the server', () => {
    const error = responseError(409, { success: false, error: { code: 'REQUEST_IN_PROGRESS' } });
    expect(isRetryableRequestError(error)).toBe(true);
  });

  it('does not retry other conflicts or wrong input', () => {
    const otherConflict = responseError(409, { success: false, error: { code: 'ORDER_CHANGED' } });
    expect(isRetryableRequestError(otherConflict)).toBe(false);
    expect(isRetryableRequestError(responseError(400))).toBe(false);
    expect(isRetryableRequestError(responseError(401))).toBe(false);
  });

  it('does not retry errors that are not from the network or the server', () => {
    expect(isRetryableRequestError(new Error('bug'))).toBe(false);
  });
});
