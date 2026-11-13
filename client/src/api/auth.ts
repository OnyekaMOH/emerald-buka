import { userSchema } from '@buka/shared';
import { DEMO_ACCOUNTS, mockCurrentUser, mockLogin, mockLogout, mockRegister } from '../mocks/auth';
import { MOCK_DELAY_MS, MOCK_FORCE_ERROR } from '../mocks/config';
import { USE_REAL_API } from './api-mode';
import { AuthError } from './auth-errors';
import type { AuthUser, DemoAccount, LoginInput, RegisterInput } from './auth-types';
import { readData } from './envelope';
import { getApiErrorCode, getHttpStatus } from './errors';
import { http } from './http';
import { mockDelay } from './mock-delay';

/*
 * The ONLY place the app talks about accounts (decision D45).
 * Each function has two bodies: the real one (Axios) and the mock one. VITE_API_MODE picks.
 * In real mode the server sets or clears httpOnly cookies, so this file never sees a token.
 */

// ---------- Real server helpers ----------

/** Checks the server's answer and renames "name" to the "fullName" the screens already use */
function toAuthUser(body: unknown): AuthUser {
  const user = readData(userSchema, body);
  return { id: user.id, fullName: user.name, email: user.email, role: user.role };
}

/** Turns the server's known account problems into messages written for the person */
function toAuthError(error: unknown): unknown {
  switch (getApiErrorCode(error)) {
    case 'INVALID_CREDENTIALS':
      return new AuthError('Incorrect email or password.');
    case 'EMAIL_TAKEN':
      return new AuthError('An account with this email already exists. Try logging in instead.');
    case 'VALIDATION_ERROR':
      return new AuthError('Please check your details and try again.');
    default:
      return error; // the page shows it through getErrorMessage (too many attempts, no connection...)
  }
}

// ---------- What the app calls ----------

/** Who is signed in right now? Returns null when nobody is. */
export async function getCurrentUser(): Promise<AuthUser | null> {
  if (USE_REAL_API) {
    try {
      // If the 15-minute login has expired, http.ts refreshes it once and repeats this request
      const response = await http.get<unknown>('/auth/me');
      return toAuthUser(response.data);
    } catch (error) {
      if (getHttpStatus(error) === 401) return null; // not signed in: a normal answer, not a failure
      throw error;
    }
  }

  await mockDelay(MOCK_DELAY_MS / 2);
  if (MOCK_FORCE_ERROR) throw new Error('Mock failure');
  return mockCurrentUser();
}

export async function login(input: LoginInput): Promise<AuthUser> {
  if (USE_REAL_API) {
    try {
      // The password travels in the request body only: never in the address, never in a log
      const response = await http.post<unknown>('/auth/login', {
        email: input.email,
        password: input.password,
      });
      return toAuthUser(response.data);
    } catch (error) {
      throw toAuthError(error);
    }
  }

  await mockDelay(MOCK_DELAY_MS);
  if (MOCK_FORCE_ERROR) throw new Error('Mock failure');
  return mockLogin(input);
}

export async function register(input: RegisterInput): Promise<AuthUser> {
  if (USE_REAL_API) {
    try {
      // Exactly the four fields the server allows. It rejects anything extra (a "role", for example).
      const response = await http.post<unknown>('/auth/register', {
        name: input.fullName,
        email: input.email,
        phone: input.phone,
        password: input.password,
      });
      return toAuthUser(response.data);
    } catch (error) {
      throw toAuthError(error);
    }
  }

  await mockDelay(MOCK_DELAY_MS);
  if (MOCK_FORCE_ERROR) throw new Error('Mock failure');
  return mockRegister(input);
}

export async function logout(): Promise<void> {
  if (USE_REAL_API) {
    // The server ends this browser's session and clears both cookies.
    // If the call fails, useLogout still makes this browser forget the person (onSettled).
    await http.post('/auth/logout');
    return;
  }

  mockLogout(); // sign out first, so even a failing call cannot leave the person signed in
  await mockDelay(MOCK_DELAY_MS / 2);
  if (MOCK_FORCE_ERROR) throw new Error('Mock failure');
}

/**
 * Mock only: accounts to show on the login page during your presentation.
 * In real mode the list is empty, so the panel disappears (the function is deleted at B8e).
 */
export function getDemoAccounts(): readonly DemoAccount[] {
  return USE_REAL_API ? [] : DEMO_ACCOUNTS;
}
