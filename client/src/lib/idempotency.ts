/**
 * A new key for one action (one payment attempt, one status change). The server uses it to tell a
 * repeated request from a new one: the same key returns the first answer, nothing is done twice.
 */
export function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // Older browsers: 16 random bytes written as 32 hex characters
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
