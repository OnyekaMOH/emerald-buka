import { DEMO_ACCOUNTS, mockCurrentUser, mockLogin, mockLogout, mockRegister } from '../mocks/auth';
import { MOCK_DELAY_MS, MOCK_FORCE_ERROR } from '../mocks/config';
import type { AuthUser, DemoAccount, LoginInput, RegisterInput } from './auth-types';
import { mockDelay } from './mock-delay';

/*
 * The ONLY place the app talks about accounts (decision D45).
 * Today these call the mock. At the integration step each body becomes one Axios call, and the
 * server sets or clears an httpOnly cookie, so this file never sees a token.
 */

/** Who is signed in right now? Returns null when nobody is. */
export async function getCurrentUser(): Promise<AuthUser | null> {
  await mockDelay(MOCK_DELAY_MS / 2);
  if (MOCK_FORCE_ERROR) throw new Error('Mock failure');
  return mockCurrentUser();

  // REAL API LATER:
  //   try {
  //     const response = await http.get('/auth/me');
  //     return response.data.data;
  //   } catch (error) {
  //     if (axios.isAxiosError(error) && error.response?.status === 401) return null; // not signed in
  //     throw error;
  //   }
}

export async function login(input: LoginInput): Promise<AuthUser> {
  await mockDelay(MOCK_DELAY_MS);
  if (MOCK_FORCE_ERROR) throw new Error('Mock failure');
  return mockLogin(input);

  // REAL API LATER: const response = await http.post('/auth/login', input); return response.data.data;
  // (the server answers with Set-Cookie; the password is sent over HTTPS only and never logged)
}

export async function register(input: RegisterInput): Promise<AuthUser> {
  await mockDelay(MOCK_DELAY_MS);
  if (MOCK_FORCE_ERROR) throw new Error('Mock failure');
  return mockRegister(input);

  // REAL API LATER: const response = await http.post('/auth/register', input); return response.data.data;
}

export async function logout(): Promise<void> {
  mockLogout(); // sign out first, so even a failing call cannot leave the person signed in
  await mockDelay(MOCK_DELAY_MS / 2);
  if (MOCK_FORCE_ERROR) throw new Error('Mock failure');

  // REAL API LATER: await http.post('/auth/logout'); (the server clears the cookie)
}

/**
 * Mock only: accounts to show on the login page during your presentation.
 * At the integration step return an empty list (or delete this function and the panel that uses it).
 */
export function getDemoAccounts(): readonly DemoAccount[] {
  return DEMO_ACCOUNTS;
}
