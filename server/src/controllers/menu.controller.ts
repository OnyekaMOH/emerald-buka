import { mealQuerySchema } from '@buka/shared';
import type { Request, Response } from 'express';
import { z } from 'zod';
import * as menuService from '../services/menu.service';

// The address name comes from the URL, so it is untrusted: only the safe shape our slugs have.
const slugParamsSchema = z.object({
  slug: z
    .string()
    .min(1)
    .max(80)
    .regex(/^[a-z0-9-]+$/, 'Invalid meal address'),
});

export async function getCategories(_req: Request, res: Response): Promise<void> {
  const categories = await menuService.listCategories();
  res.json({ success: true, data: categories });
}

export async function getMeals(req: Request, res: Response): Promise<void> {
  // Unknown or badly typed query values (page=0, pageSize=500, spicy=maybe) are rejected here with a 400
  const query = mealQuerySchema.parse(req.query);
  const { meals, total } = await menuService.listMeals(query);
  res.json({
    success: true,
    data: meals,
    meta: { page: query.page, pageSize: query.pageSize, total },
  });
}

export async function getMeal(req: Request, res: Response): Promise<void> {
  const { slug } = slugParamsSchema.parse(req.params);
  const meal = await menuService.getMealBySlug(slug);
  res.json({ success: true, data: meal });
}
