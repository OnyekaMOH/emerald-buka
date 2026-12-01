import {
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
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

/**
 * Where the confirmation link sends the customer afterwards: back to our login page, which says the
 * email is confirmed. Firebase shows a Continue button that leads there.
 */
function confirmationSettings() {
  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  return { url: `${origin}/login?confirmed=1` };
}

/** The message for an address that has not been confirmed yet */
export const NOT_CONFIRMED_MESSAGE = 'Confirm your email first. We have sent a link to your inbox.';

async function signInWithFirebase(email: string, password: string): Promise<string> {
  const auth = firebaseAuth();
  const credential = await signInWithEmailAndPassword(auth, email, password);
  if (!credential.user.emailVerified) {
    // Send the confirmation link again, then leave Firebase signed out: our server starts the session
    await sendEmailVerification(credential.user, confirmationSettings()).catch(() => undefined);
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

/**
 * Right after registering: the server created the Firebase account, so the website signs in once to
 * send the confirmation link, then signs out again. Returns false if the link could not be sent.
 */
export async function sendConfirmationAfterRegister(
  email: string,
  password: string,
): Promise<boolean> {
  if (!firebaseConfigured) return false;
  const auth = firebaseAuth();
  try {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    await sendEmailVerification(credential.user, confirmationSettings());
    await signOut(auth);
    return true;
  } catch {
    return false;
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
