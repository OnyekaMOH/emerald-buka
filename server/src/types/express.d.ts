import type { Role } from '@buka/shared';

// Teaches TypeScript that, once requireAuth has run, a request carries who is signed in.
declare global {
  namespace Express {
    interface Request {
      auth?: { userId: string; role: Role };
    }
  }
}

export {};
