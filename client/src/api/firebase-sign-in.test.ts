import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthError } from './auth-errors';

const signIn = vi.fn();
const resetEmail = vi.fn();
const verifyEmail = vi.fn();
const signOutFn = vi.fn();
const popup = vi.fn();

vi.mock('firebase/auth', () => ({
  signInWithEmailAndPassword: (...args: unknown[]) => signIn(...args),
  sendPasswordResetEmail: (...args: unknown[]) => resetEmail(...args),
  sendEmailVerification: (...args: unknown[]) => verifyEmail(...args),
  signOut: (...args: unknown[]) => signOutFn(...args),
  signInWithPopup: (...args: unknown[]) => popup(...args),
  GoogleAuthProvider: class {},
}));

const post = vi.fn();
vi.mock('./http', () => ({ http: { post: (...args: unknown[]) => post(...args) } }));
vi.mock('../lib/firebase', () => ({
  firebaseConfigured: true,
  firebaseAuth: () => ({ fake: true }),
}));

const {
  firebaseErrorMessage,
  googleSignIn,
  passwordSignIn,
  sendConfirmationAfterRegister,
  sendResetEmail,
} = await import('./firebase-sign-in');

const confirmed = (token: string) => ({
  user: { emailVerified: true, getIdToken: async () => token },
});
const unconfirmed = () => ({
  user: { emailVerified: false, getIdToken: async () => 'unused-token-0123456789012345' },
});

beforeEach(() => {
  signIn.mockReset();
  resetEmail.mockReset();
  verifyEmail.mockReset().mockResolvedValue(undefined);
  signOutFn.mockReset().mockResolvedValue(undefined);
  popup.mockReset();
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
  it('returns the proof from Firebase for a confirmed address, then signs out of Firebase', async () => {
    signIn.mockResolvedValue(confirmed('id-token-for-the-test-0001'));
    await expect(passwordSignIn('ada@example.test', 'TestPass123')).resolves.toBe(
      'id-token-for-the-test-0001',
    );
    expect(signOutFn).toHaveBeenCalled();
  });

  it('does not sign in an unconfirmed address: it sends the link again and says so', async () => {
    signIn.mockResolvedValue(unconfirmed());
    const error = await passwordSignIn('ada@example.test', 'TestPass123').catch((e: unknown) => e);
    expect((error as AuthError).code).toBe('EMAIL_NOT_CONFIRMED');
    expect(verifyEmail).toHaveBeenCalled();
    expect(signOutFn).toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
  });

  it('moves a customer from before the change, then signs them in', async () => {
    signIn
      .mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'auth/invalid-credential' }))
      .mockResolvedValueOnce(confirmed('moved-token-0123456789012345'));
    post.mockResolvedValue({ data: { success: true, data: { ok: true } } });

    await expect(passwordSignIn('old@example.test', 'OldPass123')).resolves.toBe(
      'moved-token-0123456789012345',
    );
    expect(post).toHaveBeenCalledWith('/auth/move-account', {
      email: 'old@example.test',
      password: 'OldPass123',
    });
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
    expect((error as AuthError).message).toBe('Incorrect email or password.');
    expect((error as AuthError).code).toBe('INVALID_CREDENTIALS');
  });
});

describe('sendConfirmationAfterRegister', () => {
  it('sends the confirmation link, then signs out again', async () => {
    signIn.mockResolvedValue(unconfirmed());
    await expect(sendConfirmationAfterRegister('ada@example.test', 'TestPass123')).resolves.toBe(
      true,
    );
    expect(verifyEmail).toHaveBeenCalled();
    expect(signOutFn).toHaveBeenCalled();
  });
});

describe('googleSignIn', () => {
  it('returns the proof from Google', async () => {
    popup.mockResolvedValue(confirmed('google-token-0123456789012345'));
    await expect(googleSignIn()).resolves.toBe('google-token-0123456789012345');
  });

  it('returns null when the person closes the Google window', async () => {
    popup.mockRejectedValue(
      Object.assign(new Error('closed'), { code: 'auth/popup-closed-by-user' }),
    );
    await expect(googleSignIn()).resolves.toBeNull();
  });
});

describe('sendResetEmail', () => {
  it('asks Firebase to send the reset email', async () => {
    resetEmail.mockResolvedValue(undefined);
    await sendResetEmail('ada@example.test');
    expect(resetEmail).toHaveBeenCalledWith({ fake: true }, 'ada@example.test');
  });
});
