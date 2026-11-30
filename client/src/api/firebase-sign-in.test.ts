import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthError } from './auth-errors';

const signIn = vi.fn();
const resetEmail = vi.fn();

vi.mock('firebase/auth', () => ({
  signInWithEmailAndPassword: (...args: unknown[]) => signIn(...args),
  sendPasswordResetEmail: (...args: unknown[]) => resetEmail(...args),
}));
const post = vi.fn();
vi.mock('./http', () => ({ http: { post: (...args: unknown[]) => post(...args) } }));
vi.mock('../lib/firebase', () => ({
  firebaseConfigured: true,
  firebaseAuth: () => ({ fake: true }),
}));

const { firebaseErrorMessage, passwordSignIn, sendResetEmail } = await import('./firebase-sign-in');

beforeEach(() => {
  signIn.mockReset();
  resetEmail.mockReset();
  post.mockReset();
});

describe('firebaseErrorMessage', () => {
  it('says the email or password is incorrect for every wrong-login code', () => {
    for (const code of ['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found']) {
      const error = firebaseErrorMessage(code);
      expect(error?.message).toBe('Incorrect email or password.');
      expect(error?.code).toBe('INVALID_CREDENTIALS');
    }
  });

  it('explains too many attempts and a lost connection', () => {
    expect(firebaseErrorMessage('auth/too-many-requests')?.message).toMatch(/Too many attempts/);
    expect(firebaseErrorMessage('auth/network-request-failed')?.message).toMatch(/Cannot reach/);
  });

  it('returns null for any other problem, so the real error is shown', () => {
    expect(firebaseErrorMessage('auth/something-new')).toBeNull();
    expect(firebaseErrorMessage(undefined)).toBeNull();
  });
});

describe('passwordSignIn', () => {
  it('returns the proof from Firebase for the server to check', async () => {
    signIn.mockResolvedValue({ user: { getIdToken: async () => 'id-token-for-the-test-0001' } });
    await expect(passwordSignIn('ada@example.test', 'TestPass123')).resolves.toBe(
      'id-token-for-the-test-0001',
    );
    expect(signIn).toHaveBeenCalledWith({ fake: true }, 'ada@example.test', 'TestPass123');
  });

  it('moves a customer from before the change, then signs them in', async () => {
    signIn
      .mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'auth/invalid-credential' }))
      .mockResolvedValueOnce({ user: { getIdToken: async () => 'moved-token-0123456789012345' } });
    post.mockResolvedValue({ data: { success: true, data: { ok: true } } });

    await expect(passwordSignIn('old@example.test', 'OldPass123')).resolves.toBe(
      'moved-token-0123456789012345',
    );
    expect(post).toHaveBeenCalledWith('/auth/move-account', {
      email: 'old@example.test',
      password: 'OldPass123',
    });
    expect(signIn).toHaveBeenCalledTimes(2);
  });

  it('keeps a wrong password as the same message when the server refuses the move', async () => {
    signIn.mockRejectedValue(Object.assign(new Error('x'), { code: 'auth/invalid-credential' }));
    post.mockRejectedValue(
      Object.assign(new Error('refused'), {
        isAxiosError: true,
        response: { status: 401, data: { error: { code: 'INVALID_CREDENTIALS' } } },
      }),
    );

    const error = await passwordSignIn('ada@example.test', 'wrong').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AuthError);
    expect((error as AuthError).message).toBe('Incorrect email or password.');
    expect((error as AuthError).code).toBe('INVALID_CREDENTIALS');
    expect(signIn).toHaveBeenCalledTimes(1);
  });
});

describe('sendResetEmail', () => {
  it('asks Firebase to send the reset email', async () => {
    resetEmail.mockResolvedValue(undefined);
    await sendResetEmail('ada@example.test');
    expect(resetEmail).toHaveBeenCalledWith({ fake: true }, 'ada@example.test');
  });
});
