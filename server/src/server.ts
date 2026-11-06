import { createApp } from './app';
import { env } from './config/env';
import { prisma } from './lib/prisma';

const server = createApp().listen(env.PORT, () => {
  console.log(`API listening on http://localhost:${env.PORT}`);
});

/**
 * Graceful shutdown: stop taking new requests, let the running ones finish, close the database
 * connections, then exit. Hosting services send SIGTERM when they stop or replace the server.
 */
function shutdown(signal: string): void {
  console.log(`${signal} received: shutting down`);
  server.close(() => {
    void prisma.$disconnect().finally(() => process.exit(0));
  });
  // If something refuses to finish, do not hang forever
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason);
});
