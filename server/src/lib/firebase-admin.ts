import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { type Auth, getAuth } from 'firebase-admin/auth';
import { env } from '../config/env';

/*
 * The server's connection to Firebase. The key comes from FIREBASE_SERVICE_ACCOUNT_BASE64
 * (one line of base64 text, see server/.env). Without it, the Firebase features are off and
 * they answer "not available" instead of crashing the rest of the site.
 */

let cached: Auth | null | undefined;

export function firebaseAuth(): Auth | null {
  if (cached !== undefined) return cached;

  const encoded = env.FIREBASE_SERVICE_ACCOUNT_BASE64;
  if (!encoded) {
    cached = null;
    return cached;
  }

  try {
    const serviceAccount: unknown = JSON.parse(Buffer.from(encoded, 'base64').toString('utf8'));
    const app = getApps()[0] ?? initializeApp({ credential: cert(serviceAccount as never) });
    cached = getAuth(app);
  } catch {
    // Never print the key or the parsing error: either could contain part of the secret
    console.error('Firebase: the service account key could not be read');
    cached = null;
  }
  return cached;
}
