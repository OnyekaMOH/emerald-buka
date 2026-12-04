import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthError } from './auth-errors';

const signIn = vi.fn();
const resetEmail = vi.fn();
const sendLink = vi.fn();
const isLink = vi.fn();
const linkSignIn = vi.fn();
const signOutFn = vi.fn();
const popup = vi.fn();

vi.mock('firebase/auth', () => ({
  signInWithEmailAndPassword: (...args: unknown[]) => signIn(...args),
  sendPasswordResetEmail: (...args: unknown[]) => resetEmail(...args),
  sendSignInLinkToEmail: (...args: unknown[]) => sendLink(...args),
  isSignInWithEmailLink: (...args: unknown[]) => isLink(...args),
  signInWithEmailLink: (...args: unknown[]) => linkSignIn(...args),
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
  completeEmailLinkSignIn,
  sendResetEmail,
  sendSignInLinkAfterRegister,
} = await import('./firebase-sign-in');

/** A fake browser page and storage, so the link helpers can run in the test environment */
const pageHref = { value: 'https://emerald.test/finish-sign-in?mode=signIn&oobCode=abc' };
const storage = new Map<string, string>();
Object.assign(globalThis, {
  window: {
    location: {
      origin: 'https://emerald.test',
      get href() {
        return pageHref.value;
      },
    },
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    },
  },
});

const confirmed = (token: string) => ({
  user: { emailVerified: true, getIdToken: async () => token },
});
const unconfirmed = () => ({
  user: { emailVerified: false, getIdToken: async () => 'unused-token-0123456789012345' },
});

beforeEach(() => {
  signIn.mockReset();
  resetEmail.mockReset();
  sendLink.mockReset().mockResolvedValue(undefined);
  isLink.mockReset();
  linkSignIn.mockReset();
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
    expect(sendLink).toHaveBeenCalled();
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

describe('sendSignInLinkAfterRegister', () => {
  it('emails a sign-in link that comes back to the sign-in page on this site', async () => {
    sendLink.mockResolvedValue(undefined);
    await expect(sendSignInLinkAfterRegister('ada@example.test')).resolves.toBe(true);
    expect(sendLink).toHaveBeenCalledWith(
      { fake: true },
      'ada@example.test',
      expect.objectContaining({
        url: 'https://emerald.test/finish-sign-in',
        handleCodeInApp: true,
      }),
    );
    expect(storage.get('emerald-buka:email-for-sign-in')).toBe('ada@example.test');
  });

  it('reports false when the link cannot be sent', async () => {
    sendLink.mockRejectedValue(new Error('no network'));
    await expect(sendSignInLinkAfterRegister('ada@example.test')).resolves.toBe(false);
  });
});

describe('completeEmailLinkSignIn', () => {
  it('returns null when the page is not a sign-in link', async () => {
    isLink.mockReturnValue(false);
    await expect(completeEmailLinkSignIn()).resolves.toEqual({ kind: 'not-a-link' });
    expect(linkSignIn).not.toHaveBeenCalled();
  });

  it('signs in with the remembered email and returns the proof, with no password', async () => {
    isLink.mockReturnValue(true);
    storage.set('emerald-buka:email-for-sign-in', 'ada@example.test');
    linkSignIn.mockResolvedValue(confirmed('link-token-0123456789012345'));

    await expect(completeEmailLinkSignIn()).resolves.toEqual({
      kind: 'signed-in',
      idToken: 'link-token-0123456789012345',
    });
    expect(linkSignIn).toHaveBeenCalledWith(
      { fake: true },
      'ada@example.test',
      pageHref.value,
    );
    expect(signOutFn).toHaveBeenCalled();
    expect(storage.has('emerald-buka:email-for-sign-in')).toBe(false);
  });

  it('asks for the email when this device does not know it', async () => {
    isLink.mockReturnValue(true);
    storage.clear();
    await expect(completeEmailLinkSignIn()).resolves.toEqual({ kind: 'needs-email' });
    expect(linkSignIn).not.toHaveBeenCalled();
  });

  it('uses the email the person typed on another device', async () => {
    isLink.mockReturnValue(true);
    storage.clear();
    linkSignIn.mockResolvedValue(confirmed('typed-token-0123456789012345'));
    await expect(completeEmailLinkSignIn(' ada@example.test ')).resolves.toEqual({
      kind: 'signed-in',
      idToken: 'typed-token-0123456789012345',
    });
    expect(linkSignIn).toHaveBeenCalledWith(
      { fake: true },
      'ada@example.test',
      pageHref.value,
    );
  });

  it('explains an expired or already used link', async () => {
    isLink.mockReturnValue(true);
    storage.set('emerald-buka:email-for-sign-in', 'ada@example.test');
    linkSignIn.mockRejectedValue(
      Object.assign(new Error('x'), { code: 'auth/invalid-action-code' }),
    );
    const error = await completeEmailLinkSignIn().catch((e: unknown) => e);
    expect((error as AuthError).message).toMatch(/expired or was already used/);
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
