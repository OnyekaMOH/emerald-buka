import { Router } from 'express';
import { prisma } from '../lib/prisma';

export const healthRouter: Router = Router();

/**
 * "Is the server alive, and can it reach the database?"
 * Hosting services call this repeatedly, so it is exempt from rate limiting (see routes/index.ts).
 * It reveals nothing about the system beyond up or down. In Express 5 an async handler's errors
 * are passed on automatically, but here we catch the database error ourselves on purpose.
 */
healthRouter.get('/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`; // a fixed query with no user input
    res.json({ success: true, data: { status: 'ok', database: 'up' } });
  } catch {
    res.status(503).json({
      success: false,
      error: { code: 'DATABASE_UNAVAILABLE', message: 'The database is not reachable' },
    });
  }
});
