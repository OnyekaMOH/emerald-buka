import { paginationQuerySchema } from '@buka/shared';
import type { Request, Response } from 'express';
import { currentUserId } from '../lib/current-user';
import * as loyaltyService from '../services/loyalty.service';

/** The customer's own points. The history is paged (most recent first); the totals are the same on every page. */
export async function getLoyalty(req: Request, res: Response): Promise<void> {
  const userId = currentUserId(req);
  const { page, pageSize } = paginationQuerySchema.parse(req.query);
  const { summary, totalEntries } = await loyaltyService.getLoyalty(userId, page, pageSize);
  res.json({ success: true, data: summary, meta: { page, pageSize, total: totalEntries } });
}
