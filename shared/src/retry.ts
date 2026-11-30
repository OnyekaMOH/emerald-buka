/**
 * Retry with exponential back-off, shared by the website and the server.
 * A failed request waits a little, then tries again, waiting twice as long each time
 * (500 ms, 1 s, 2 s, ...), capped at maxDelayMs. A random +/-20% (jitter) keeps many
 * retries from hitting the server at the same instant.
 */

export interface BackoffOptions {
  /** How many times to try again after the first failure */
  retries: number;
  baseDelayMs: number;
  maxDelayMs: number;
}

export const DEFAULT_BACKOFF: BackoffOptions = { retries: 3, baseDelayMs: 500, maxDelayMs: 4000 };

/** The wait before retry number `retryNumber` (1 = the first wait). random() returns 0 to 1. */
export function backoffDelayMs(
  retryNumber: number,
  options: BackoffOptions = DEFAULT_BACKOFF,
  random: () => number = Math.random,
): number {
  const exponential = Math.min(options.maxDelayMs, options.baseDelayMs * 2 ** (retryNumber - 1));
  const jitter = 0.8 + 0.4 * random(); // between 80% and 120% of the wait
  return Math.round(exponential * jitter);
}

const defaultWait = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/**
 * Runs task. If it fails and shouldRetry says the failure is worth another try, waits and runs it
 * again, up to options.retries times. The last failure is thrown as it is.
 */
export async function withRetry<T>(
  task: () => Promise<T>,
  shouldRetry: (error: unknown) => boolean,
  options: BackoffOptions = DEFAULT_BACKOFF,
  wait: (ms: number) => Promise<void> = defaultWait,
  random: () => number = Math.random,
): Promise<T> {
  for (let retry = 0; ; retry += 1) {
    try {
      return await task();
    } catch (error) {
      if (retry >= options.retries || !shouldRetry(error)) throw error;
      await wait(backoffDelayMs(retry + 1, options, random));
    }
  }
}
