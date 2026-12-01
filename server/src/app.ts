import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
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

  // Safe default security headers, plus the one exception the checkout needs: Paystack's payment
  // form opens inside a frame served by Paystack. Without this line the browser blocks it.
  app.use(
    helmet({
      // Google sign-in opens a popup and must be able to hand the result back to this page
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          // Firebase sign-in: its helper script, its sign-in requests, and its sign-in frame.
          // Only these Google and Firebase addresses are added; nothing else is opened up.
          'script-src': ["'self'", 'https://apis.google.com'],
          'frame-src': [
            "'self'",
            'https://checkout.paystack.com',
            'https://emerald-buka.firebaseapp.com',
            'https://accounts.google.com',
          ],
          // The payment form and our styles inject small style blocks, so inline styles are allowed.
          'style-src': ["'self'", "'unsafe-inline'"],
          'img-src': ["'self'", 'data:'],
          'connect-src': [
            "'self'",
            'https://identitytoolkit.googleapis.com',
            'https://securetoken.googleapis.com',
            'https://www.googleapis.com',
          ],
        },
      },
    }),
  );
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

  // In production the same server also serves the website (built into client/dist), so the
  // browser talks to one address. Files such as images and scripts are served as they are; any
  // other page address (for example /menu/jollof-rice) gets the app's start page, which then shows it.
  const clientBuild = fileURLToPath(new URL('../../client/dist', import.meta.url));
  if (env.NODE_ENV === 'production' && fs.existsSync(clientBuild)) {
    app.use(express.static(clientBuild, { index: false, maxAge: '1h' }));
    app.get(/^(?!\/api\/).*/, (req, res, next) => {
      if (path.extname(req.path)) return next(); // a missing file, not a page
      res.sendFile(path.join(clientBuild, 'index.html'));
    });
  }

  // Anything not matched above is a 404 in our standard envelope.
  app.use((_req, _res, next) => next(new AppError(404, 'NOT_FOUND', 'Route not found')));
  app.use(errorHandler); // MUST be last

  return app;
}
