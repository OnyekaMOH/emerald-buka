import { initializeApp } from 'firebase/app';
import { type Auth, getAuth } from 'firebase/auth';

/*
 * The website's connection to Firebase. The four settings come from client/.env (VITE_FIREBASE_...).
 * They identify the project; they are not passwords. Without them, sign-in and reset show a message.
 */
const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const firebaseConfigured = Boolean(
  config.apiKey && config.authDomain && config.projectId && config.appId,
);

let auth: Auth | null = null;

export function firebaseAuth(): Auth {
  auth ??= getAuth(initializeApp(config));
  return auth;
}
