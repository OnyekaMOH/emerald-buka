import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '../lib/app-error';
import { firebaseAuth } from '../lib/firebase-admin';
import { prisma } from '../lib/prisma';
import { resetEmailLimiter } from '../lib/reset-limits';
import { checkResetEmail } from './password-reset.service';

vi.mock('../lib/prisma', () => ({ prisma: { user: { findUnique: vi.fn() } } }));
vi.mock('../lib/firebase-admin', () => ({ firebaseAuth: vi.fn() }));

const findUser = vi.mocked(prisma.user.findUnique);
const getFirebase = vi.mocked(firebaseAuth);

function fakeFirebase(options: { hasAccount: boolean }) {
  return {
    getUserByEmail: vi.fn(async () => {
      if (!options.hasAccount)
        throw Object.assign(new Error('nope'), { code: 'auth/user-not-found' });
      return { uid: 'uid-1' };
    }),
    createUser: vi.fn(async () => ({ uid: 'uid-new' })),
  };
}

// Every test uses a fresh email, so the per-address limit never leaks between tests
let counter = 0;
const freshEmail = () => `person-${(counter += 1)}@example.test`;

beforeEach(() => {
  findUser.mockReset();
  getFirebase.mockReset();
});

describe('checkResetEmail', () => {
  it('tells the person when the address has no account, and sends nothing', async () => {
    findUser.mockResolvedValue(null);
    const firebase = fakeFirebase({ hasAccount: false });
    getFirebase.mockReturnValue(firebase as never);

    const error = await checkResetEmail(freshEmail()).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).code).toBe('EMAIL_NOT_REGISTERED');
    expect((error as AppError).message).toBe(
      'No account uses this email. Check the spelling, or create an account.',
    );
    expect(firebase.createUser).not.toHaveBeenCalled();
  });

  it('creates the Firebase account the first time a customer asks for a reset', async () => {
    findUser.mockResolvedValue({ id: 'u1', name: 'Ada', email: 'ada@example.test' } as never);
    const firebase = fakeFirebase({ hasAccount: false });
    getFirebase.mockReturnValue(firebase as never);

    await expect(checkResetEmail(freshEmail())).resolves.toBeUndefined();
    expect(firebase.createUser).toHaveBeenCalledWith(
      expect.objectContaining({ displayName: 'Ada' }),
    );
  });

  it('does not create a second Firebase account when one already exists', async () => {
    findUser.mockResolvedValue({ id: 'u1', name: 'Ada' } as never);
    const firebase = fakeFirebase({ hasAccount: true });
    getFirebase.mockReturnValue(firebase as never);

    await checkResetEmail(freshEmail());
    expect(firebase.createUser).not.toHaveBeenCalled();
  });

  it('says the reset is unavailable when Firebase is not set up', async () => {
    findUser.mockResolvedValue({ id: 'u1', name: 'Ada' } as never);
    getFirebase.mockReturnValue(null);

    const error = await checkResetEmail(freshEmail()).catch((e: unknown) => e);
    expect((error as AppError).status).toBe(503);
    expect((error as AppError).code).toBe('RESET_UNAVAILABLE');
  });

  it('refuses the fourth reset email for the same address, before any lookup', async () => {
    findUser.mockResolvedValue({ id: 'u1', name: 'Ada' } as never);
    getFirebase.mockReturnValue(fakeFirebase({ hasAccount: true }) as never);
    const email = freshEmail();
    const limiterCheck = vi.spyOn(resetEmailLimiter, 'check');

    // Three allowed requests, spaced out in time
    for (let i = 0; i < 3; i += 1) {
      limiterCheck.mockReturnValueOnce(null);
      await checkResetEmail(email);
    }
    limiterCheck.mockReturnValueOnce(
      'Too many reset requests for this email. Try again in about 60 minutes.',
    );
    findUser.mockClear();

    const error = await checkResetEmail(email).catch((e: unknown) => e);
    expect((error as AppError).status).toBe(429);
    expect(findUser).not.toHaveBeenCalled();
    limiterCheck.mockRestore();
  });
});
