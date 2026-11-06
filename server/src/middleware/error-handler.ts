import { Prisma } from '@prisma/client';
import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../lib/app-error';

// Express recognises an error handler by its FOUR parameters. Keep all four, even `_next`.
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid input',
        details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      },
    });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.status).json({
      success: false,
      error: { code: err.code, message: err.message, details: err.details },
    });
    return;
  }

  // Known database errors. The messages are deliberately general: they never name the table,
  // the column or the value, because that helps an attacker.
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      // A "unique" rule was broken, for example an email that is already registered
      res.status(409).json({
        success: false,
        error: { code: 'CONFLICT', message: 'That value is already in use' },
      });
      return;
    }
    if (err.code === 'P2025') {
      // An update or delete targeted a record that does not exist
      res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Record not found' },
      });
      return;
    }
  }

  // Malformed JSON or a body over the size limit
  const status = (err as { status?: number }).status;
  if (typeof status === 'number' && status >= 400 && status < 500) {
    res.status(status).json({
      success: false,
      error: {
        code: status === 413 ? 'PAYLOAD_TOO_LARGE' : 'BAD_REQUEST',
        message: status === 413 ? 'Request is too large' : 'Bad request',
      },
    });
    return;
  }

  // Unknown error: full detail goes to OUR logs only. The client gets nothing sensitive.
  console.error(err);
  res.status(500).json({
    success: false,
    error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' },
  });
};
