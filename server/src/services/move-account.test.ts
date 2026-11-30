import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '../lib/app-error';
import { firebaseAuth } from '../lib/firebase-admin';
import { hashPassword } from '../lib/passwords';
import { prisma } from '../lib/prisma';
import { moveAccountToFirebase } from './auth.service';

vi.mock('../lib/prisma', () => ({ prisma: { user: { findUnique: vi.fn() } } }));
vi.mock('../lib/firebase-admin', () => ({ firebaseAuth: vi.fn() }));

const findUser = vi.mocked(prisma.user.findUnique);
const getFirebase = vi.mocked(firebaseAuth);
let oldHash = '';

beforeAll(async () => {
  oldHash = await hashPassword('OldPass123');
});

function firebase(options: { alreadyThere: boolean }) {
  return {
    getUserByEmail: vi.fn(async () => {
      if (!options.alreadyThere)
        throw Object.assign(new Error('none'), { code: 'auth/user-not-found' });
      return { uid: 'uid-1' };
    }),
    createUser: vi.fn(async () => ({ uid: 'uid-new' })),
  };
}

beforeEach(() => {
  findUser.mockReset();
  getFirebase.mockReset();
  findUser.mockResolvedValue({
    id: 'u1',
    name: 'Ada',
    email: 'ada@example.test',
    passwordHash: oldHash,
  } as never);
});

describe('moving a customer from the old password to Firebase', () => {
  it('saves the same password in Firebase when the old password is right', async () => {
    const fb = firebase({ alreadyThere: false });
    getFirebase.mockReturnValue(fb as never);

    await expect(moveAccountToFirebase('ada@example.test', 'OldPass123')).resolves.toBeUndefined();
    expect(fb.createUser).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'ada@example.test', password: 'OldPass123' }),
    );
  });

  it('refuses a wrong old password, and creates nothing', async () => {
    const fb = firebase({ alreadyThere: false });
    getFirebase.mockReturnValue(fb as never);

    const error = await moveAccountToFirebase('ada@example.test', 'wrong').catch((e: unknown) => e);
    expect((error as AppError).status).toBe(401);
    expect((error as AppError).message).toBe('Incorrect email or password.');
    expect(fb.createUser).not.toHaveBeenCalled();
  });

  it('refuses once the account is already in Firebase (Firebase checks the password from then on)', async () => {
    const fb = firebase({ alreadyThere: true });
    getFirebase.mockReturnValue(fb as never);

    const error = await moveAccountToFirebase('ada@example.test', 'OldPass123').catch(
      (e: unknown) => e,
    );
    expect((error as AppError).status).toBe(401);
    expect(fb.createUser).not.toHaveBeenCalled();
  });

  it('refuses an unknown email with the same message', async () => {
    findUser.mockResolvedValue(null);
    const fb = firebase({ alreadyThere: false });
    getFirebase.mockReturnValue(fb as never);

    const error = await moveAccountToFirebase('nobody@example.test', 'OldPass123').catch(
      (e: unknown) => e,
    );
    expect((error as AppError).message).toBe('Incorrect email or password.');
    expect(fb.createUser).not.toHaveBeenCalled();
  });

  it('says sign-in is unavailable when Firebase is not set up', async () => {
    getFirebase.mockReturnValue(null);
    const error = await moveAccountToFirebase('ada@example.test', 'OldPass123').catch(
      (e: unknown) => e,
    );
    expect((error as AppError).status).toBe(503);
  });
});
