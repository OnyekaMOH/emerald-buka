import {
  GoogleAuthProvider,
  isSignInWithEmailLink,
  sendPasswordResetEmail,
  sendSignInLinkToEmail,
  signInWithEmailAndPassword,
  signInWithEmailLink,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { firebaseAuth, firebaseConfigured } from '../lib/firebase';
import { AuthError } from './auth-errors';
import { getApiErrorCode, getErrorMessage, getHttpStatus } from './errors';
import { http } from './http';

/** Sign-in gives up after 20 seconds, so a slow connection never leaves the person waiting forever */
export const SIGN_IN_LIMIT_MS = 20_000;

/** The message for a Firebase problem the person can act on, or null for any other problem */
export function firebaseErrorMessage(code: string | undefined): AuthError | null {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
      return new AuthError('Incorrect email or password.', 'INVALID_CREDENTIALS');
    case 'auth/too-many-requests':
      return new AuthError('Too many attempts. Please wait a few minutes and try again.');
    case 'auth/network-request-failed':
      return new AuthError('Cannot reach the server. Check your connection and try again.');
    default:
      return null;
  }
}

function codeOf(error: unknown): string | undefined {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' ? code : undefined;
}

function withTimeLimit<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new AuthError('The request took too long. Please try again.'));
    }, SIGN_IN_LIMIT_MS);
  });
  return Promise.race([work, limit]).finally(() => clearTimeout(timer));
}

/**
 * A customer from before the move to Firebase: our server checks the old password once and creates
 * their Firebase account. A wrong password is refused with the same message as always.
 */
async function moveAccount(email: string, password: string): Promise<void> {
  try {
    await http.post('/auth/move-account', { email, password });
  } catch (error) {
    if (getHttpStatus(error) === 401 || getApiErrorCode(error) === 'INVALID_CREDENTIALS') {
      throw new AuthError('Incorrect email or password.', 'INVALID_CREDENTIALS');
    }
    throw new AuthError(getErrorMessage(error));
  }
}

/** The page the sign-in link opens. It signs the customer in, on any device. */
export const FINISH_SIGN_IN_PATH = '/finish-sign-in';

/** Remembers the email on this device, so the link can sign in without asking for it again */
const EMAIL_KEY = 'emerald-buka:email-for-sign-in';

function rememberEmail(email: string): void {
  try {
    window.localStorage.setItem(EMAIL_KEY, email);
  } catch {
    // Private browsing can refuse storage: the page will ask for the email instead
  }
}

function recalledEmail(): string | null {
  try {
    return window.localStorage.getItem(EMAIL_KEY);
  } catch {
    return null;
  }
}

function forgetEmail(): void {
  try {
    window.localStorage.removeItem(EMAIL_KEY);
  } catch {
    // Nothing to forget if storage is blocked
  }
}

/**
 * Where the sign-in link sends the customer: a page on our site that signs them in. The link works
 * as proof of the inbox, so it confirms the address too.
 */
function signInLinkSettings() {
  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  return { url: `${origin}${FINISH_SIGN_IN_PATH}`, handleCodeInApp: true };
}

/** The message for an address that has not been confirmed yet */
export const NOT_CONFIRMED_MESSAGE =
  'Confirm your email first. We have sent a sign-in link to your inbox.';

/**
 * Emails a sign-in link. It needs no password and no signed-in state, so it works after registering
 * and when a login is refused for an unconfirmed address.
 */
export async function sendSignInLink(email: string): Promise<boolean> {
  if (!firebaseConfigured) return false;
  try {
    await sendSignInLinkToEmail(firebaseAuth(), email, signInLinkSettings());
    rememberEmail(email);
    return true;
  } catch {
    return false;
  }
}

async function signInWithFirebase(email: string, password: string): Promise<string> {
  const auth = firebaseAuth();
  const credential = await signInWithEmailAndPassword(auth, email, password);
  if (!credential.user.emailVerified) {
    // Send a sign-in link, then leave Firebase signed out: our server starts the session
    await sendSignInLink(email);
    await signOut(auth);
    throw new AuthError(NOT_CONFIRMED_MESSAGE, 'EMAIL_NOT_CONFIRMED');
  }
  const idToken = await credential.user.getIdToken();
  await signOut(auth);
  return idToken;
}

/**
 * Checks the password and returns the proof (an ID token) for our server.
 * If Firebase does not know this account yet, the account is moved over, then the sign-in is tried again.
 */
export async function passwordSignIn(email: string, password: string): Promise<string> {
  if (!firebaseConfigured) {
    throw new AuthError('Sign-in is not available right now. Please try again later.');
  }
  try {
    return await withTimeLimit(signInWithFirebase(email, password));
  } catch (error) {
    // Firebase reports "no such account" and "wrong password" with the same code, so the server decides
    if (codeOf(error) === 'auth/invalid-credential' || codeOf(error) === 'auth/user-not-found') {
      return withTimeLimit(
        (async () => {
          await moveAccount(email, password);
          return signInWithFirebase(email, password);
        })(),
      );
    }
    throw firebaseErrorMessage(codeOf(error)) ?? error;
  }
}

/** Right after registering: emails the sign-in link. Returns false if the link could not be sent. */
export async function sendSignInLinkAfterRegister(email: string): Promise<boolean> {
  return sendSignInLink(email);
}

/** What the sign-in link page found */
export type EmailLinkStep =
  | { kind: 'signed-in'; idToken: string }
  | { kind: 'needs-email' }
  | { kind: 'not-a-link' };

/**
 * The sign-in link page. If the address is a sign-in link, returns the proof for our server. If this
 * device does not know the email (the link was opened on another device), asks for it again.
 */
export async function completeEmailLinkSignIn(typedEmail?: string): Promise<EmailLinkStep> {
  if (!firebaseConfigured) {
    throw new AuthError('Sign-in is not available right now. Please try again later.');
  }
  const auth = firebaseAuth();
  const link = window.location.href;
  if (!isSignInWithEmailLink(auth, link)) return { kind: 'not-a-link' };

  const email = recalledEmail() ?? typedEmail?.trim();
  if (!email) return { kind: 'needs-email' };

  try {
    const credential = await signInWithEmailLink(auth, email, link);
    const idToken = await credential.user.getIdToken();
    await signOut(auth);
    forgetEmail();
    return { kind: 'signed-in', idToken };
  } catch (error) {
    const code = codeOf(error);
    if (code === 'auth/invalid-action-code' || code === 'auth/expired-action-code') {
      throw new AuthError(
        'This sign-in link has expired or was already used. Log in with your email and password to get a new one.',
      );
    }
    if (code === 'auth/invalid-email') {
      throw new AuthError('That email does not match this link. Check it and try again.');
    }
    throw firebaseErrorMessage(code) ?? error;
  }
}

/** Google sign-in. Returns the proof for our server, or null when the person closes the Google window. */
export async function googleSignIn(): Promise<string | null> {
  if (!firebaseConfigured) {
    throw new AuthError('Sign-in is not available right now. Please try again later.');
  }
  const auth = firebaseAuth();
  try {
    const credential = await signInWithPopup(auth, new GoogleAuthProvider());
    const idToken = await credential.user.getIdToken();
    await signOut(auth);
    return idToken;
  } catch (error) {
    if (
      codeOf(error) === 'auth/popup-closed-by-user' ||
      codeOf(error) === 'auth/cancelled-popup-request'
    ) {
      return null;
    }
    throw firebaseErrorMessage(codeOf(error)) ?? error;
  }
}

/** Asks Firebase to send the reset email. Only called after our server has accepted the address. */
export async function sendResetEmail(email: string): Promise<void> {
  if (!firebaseConfigured) {
    throw new AuthError('Password reset is not available right now. Please try again later.');
  }
  try {
    await sendPasswordResetEmail(firebaseAuth(), email);
  } catch (error) {
    throw firebaseErrorMessage(codeOf(error)) ?? error;
  }
}
