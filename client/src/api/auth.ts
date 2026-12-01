import { userSchema } from '@buka/shared';
import { AuthError } from './auth-errors';
import type { AuthUser, LoginInput, RegisterInput } from './auth-types';
import { readData } from './envelope';
import { getApiErrorCode, getErrorMessage, getHttpStatus } from './errors';
import { googleSignIn, passwordSignIn, sendConfirmationAfterRegister } from './firebase-sign-in';
import { http } from './http';

/*
 * The ONLY place the app talks about accounts (decision D45).
 * The server sets or clears httpOnly cookies, so this file never sees a token.
 */

// ---------- Helpers ----------

/** Checks the server's answer and renames "name" to the "fullName" the screens already use */
function toAuthUser(body: unknown): AuthUser {
  const user = readData(userSchema, body);
  return {
    id: user.id,
    fullName: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
  };
}

/** Turns the server's known account problems into messages written for the person */
function toAuthError(error: unknown): unknown {
  switch (getApiErrorCode(error)) {
    case 'INVALID_CREDENTIALS':
      return new AuthError('Incorrect email or password.', 'INVALID_CREDENTIALS');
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
  try {
    // If the 15-minute login has expired, http.ts refreshes it once and repeats this request
    const response = await http.get<unknown>('/auth/me');
    return toAuthUser(response.data);
  } catch (error) {
    if (getHttpStatus(error) === 401) return null; // not signed in: a normal answer, not a failure
    throw error;
  }
}

export async function login(input: LoginInput): Promise<AuthUser> {
  // Firebase checks the password; the server then starts our own session from the proof it gives
  const idToken = await passwordSignIn(input.email, input.password);
  try {
    const response = await http.post<unknown>('/auth/firebase-login', { idToken });
    return toAuthUser(response.data);
  } catch (error) {
    throw toAuthError(error);
  }
}

/** Forgot password, step 1: our server accepts the address. Step 2 (sendResetEmail) is sent by Firebase. */
export async function checkResetEmail(email: string): Promise<void> {
  try {
    await http.post<unknown>('/auth/password-reset/check', { email });
  } catch (error) {
    const code = getApiErrorCode(error);
    throw new AuthError(getErrorMessage(error), code ?? undefined);
  }
}

export async function register(input: RegisterInput): Promise<AuthUser> {
  try {
    // Exactly the four fields the server allows. It rejects anything extra (a "role", for example).
    const response = await http.post<unknown>('/auth/register', {
      name: input.fullName,
      email: input.email,
      phone: input.phone,
      password: input.password,
    });
    // The confirmation link is sent now. The person can sign in once they open it.
    await sendConfirmationAfterRegister(input.email, input.password);
    return toAuthUser(response.data);
  } catch (error) {
    throw toAuthError(error);
  }
}

/** Sign in with Google. Returns null if the person closed the Google window. */
export async function googleLogin(): Promise<AuthUser | null> {
  const idToken = await googleSignIn();
  if (!idToken) return null;
  try {
    const response = await http.post<unknown>('/auth/firebase-login', { idToken });
    return toAuthUser(response.data);
  } catch (error) {
    throw toAuthError(error);
  }
}

export async function logout(): Promise<void> {
  // The server ends this browser's session and clears both cookies.
  // If the call fails, useLogout still makes this browser forget the person (onSettled).
  await http.post('/auth/logout');
  return;
}
