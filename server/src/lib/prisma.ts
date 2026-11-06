import { PrismaClient } from '@prisma/client';
import { env } from '../config/env';

/**
 * ONE database client for the whole server. Every PrismaClient opens its own pool of database
 * connections, so creating several would waste them. (The seed script has its own, on purpose.)
 * Importing env first guarantees DATABASE_URL is loaded before the client is created.
 * Queries are not logged: they could contain personal data.
 */
export const prisma = new PrismaClient({
  log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});
