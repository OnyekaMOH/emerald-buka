import argon2 from 'argon2';

/** argon2id is the default of argon2.hash(). It is deliberately slow and memory hungry. */
export function hashPassword(password: string): Promise<string> {
  return argon2.hash(password);
}

let dummyHash: Promise<string> | undefined;

/**
 * Checks a password against a stored hash.
 *
 * If there is NO stored hash (the email does not exist) we still do the same slow work against a
 * made-up hash. Otherwise "unknown email" would answer measurably faster than "wrong password",
 * and an attacker could use the difference to find out which emails have accounts.
 */
export async function verifyPassword(hash: string | null, password: string): Promise<boolean> {
  if (hash === null) {
    dummyHash ??= argon2.hash('a-made-up-password-used-only-for-timing');
    await argon2.verify(await dummyHash, password);
    return false;
  }
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false; // a malformed stored hash must never crash a login or let one through
  }
}
