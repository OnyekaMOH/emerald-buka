import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import type { RequestHandler } from 'express';
import { AppError } from '../lib/app-error';
import { currentUserId } from '../lib/current-user';
import { prisma } from '../lib/prisma';

/*
 * Idempotency: sending the same action twice (a double tap, or a retry after a dropped connection)
 * must not do it twice. The browser sends an Idempotency-Key header with each action. The first
 * request runs and its successful answer is saved. A repeat with the same key gets that saved answer
 * back and nothing runs again.
 *
 * - The key belongs to one signed-in person, so one person's key cannot answer for another.
 * - The same key with a DIFFERENT request is refused (422), so a key cannot be reused by mistake.
 * - Only successful answers are saved. A failed request leaves no record, so it can be tried again.
 * - Keys are kept for 24 hours.
 */

const KEY_PATTERN = /^[A-Za-z0-9_-]{8,100}$/;
const LIFETIME_MS = 24 * 60 * 60 * 1000;

/** A fingerprint of the request: method, address and body. The same key must come with the same fingerprint. */
export function requestFingerprint(method: string, address: string, body: unknown): string {
  return createHash('sha256')
    .update(`${method} ${address} ${JSON.stringify(body ?? {})}`)
    .digest('hex');
}

/** Put this AFTER requireAuth. It refuses a request without a valid Idempotency-Key header. */
export function requireIdempotencyKey(): RequestHandler {
  return async (req, res, next) => {
    try {
      const key = req.get('Idempotency-Key');
      if (!key || !KEY_PATTERN.test(key)) {
        throw new AppError(
          400,
          'IDEMPOTENCY_KEY_REQUIRED',
          'This action needs an Idempotency-Key header (8 to 100 letters, digits, - or _).',
        );
      }

      const scope = currentUserId(req);
      const fingerprint = requestFingerprint(req.method, req.originalUrl, req.body);
      const now = new Date();

      const existing = await prisma.idempotencyRecord.findUnique({
        where: { scope_key: { scope, key } },
      });

      if (existing && existing.expiresAt <= now) {
        await prisma.idempotencyRecord.deleteMany({ where: { id: existing.id } });
      } else if (existing) {
        answerFromRecord(existing, fingerprint, res, next);
        return;
      }

      let record: { id: string };
      try {
        record = await prisma.idempotencyRecord.create({
          data: {
            scope,
            key,
            requestHash: fingerprint,
            expiresAt: new Date(now.getTime() + LIFETIME_MS),
          },
        });
      } catch (error) {
        // Two identical requests at the very same moment: the database let only one record in
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          const winner = await prisma.idempotencyRecord.findUnique({
            where: { scope_key: { scope, key } },
          });
          if (winner) {
            answerFromRecord(winner, fingerprint, res, next);
            return;
          }
        }
        throw error;
      }

      const recordId = record.id;
      const sendJson = res.json.bind(res);
      res.json = ((body: unknown) => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          // Save the answer first, so a repeat that arrives straight after always finds it
          prisma.idempotencyRecord
            .update({
              where: { id: recordId },
              data: {
                responseStatus: res.statusCode,
                responseBody: body as Prisma.InputJsonValue,
              },
            })
            .catch(() => undefined)
            .finally(() => sendJson(body));
          return res;
        }
        return sendJson(body);
      }) as typeof res.json;

      // Any request that did not save an answer (an error, or a crash) gives its record up,
      // so the person can try again
      res.on('finish', () => {
        void prisma.idempotencyRecord
          .deleteMany({ where: { id: recordId, responseStatus: null } })
          .catch(() => undefined);
      });

      next();
    } catch (error) {
      next(error);
    }
  };
}

function answerFromRecord(
  record: {
    requestHash: string;
    responseStatus: number | null;
    responseBody: Prisma.JsonValue | null;
  },
  fingerprint: string,
  res: Parameters<RequestHandler>[1],
  next: Parameters<RequestHandler>[2],
): void {
  if (record.requestHash !== fingerprint) {
    next(
      new AppError(
        422,
        'IDEMPOTENCY_KEY_REUSED',
        'This key was used for a different action. Start a new action to get a new key.',
      ),
    );
    return;
  }
  if (record.responseStatus === null) {
    next(
      new AppError(
        409,
        'REQUEST_IN_PROGRESS',
        'This action is already being processed. Please wait a moment.',
      ),
    );
    return;
  }
  res.status(record.responseStatus).json(record.responseBody);
}
