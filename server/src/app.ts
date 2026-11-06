import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { env } from './config/env';
import { AppError } from './lib/app-error';
import { errorHandler } from './middleware/error-handler';
import { apiRouter } from './routes';

// A function (not top-level code) so tests can build an app without starting a server.
export function createApp() {
  const app = express();

  app.disable('x-powered-by'); // do not advertise "Express" to scanners (helmet does this too)
  // Behind a hosting service's proxy, the real visitor address is in a header. Without this,
  // every visitor looks like the proxy and the rate limiter would block everyone together.
  // Check the "trust proxy" note in the Express docs when deploying (Phase 7).
  if (env.NODE_ENV === 'production') app.set('trust proxy', 1);

  app.use(helmet()); // sets safe default security headers
  app.use(
    cors({
      origin: env.CLIENT_ORIGIN, // ONE allowed origin, never "*"
      credentials: true, // lets the browser send the login cookies
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      allowedHeaders: ['Content-Type', 'X-Requested-With'],
      maxAge: 600, // the browser may remember the preflight answer for 10 minutes
    }),
  );
  app.use(express.json({ limit: '10kb' })); // small body limit blocks oversized payloads
  app.use(cookieParser());
  // Logs method, address, status and time, never request bodies (they hold passwords).
  if (env.NODE_ENV !== 'test') app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));

  app.use('/api/v1', apiRouter);

  // Anything not matched above is a 404 in our standard envelope.
  app.use((_req, _res, next) => next(new AppError(404, 'NOT_FOUND', 'Route not found')));
  app.use(errorHandler); // MUST be last

  return app;
}
