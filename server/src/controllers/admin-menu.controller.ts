import {
  addOnInputSchema,
  addOnUpdateSchema,
  mealInputSchema,
  mealUpdateSchema,
  mealVisibilitySchema,
} from '@buka/shared';
import type { Request, Response } from 'express';
import { AppError } from '../lib/app-error';
import * as adminMenuService from '../services/admin-menu.service';

/*
 * Thin translators between HTTP and the service: check the input, call the service, send the answer.
 * By the time any function here runs, requireAuth and requireRole('ADMIN') have already passed
 * (they are applied once on the whole admin router, see routes/admin.routes.ts).
 * Every body is checked with a STRICT shared schema, so unknown fields are rejected.
 */

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** An id in the address must look like one of ours. Anything else is a 400, before we touch the database. */
function readId(value: unknown): string {
  if (typeof value !== 'string' || !UUID_PATTERN.test(value)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid input', [
      { path: 'id', message: 'That is not a valid id' },
    ]);
  }
  return value;
}

/** A PATCH that changes nothing is a mistake worth reporting */
function assertSomethingToChange(patch: object): void {
  if (Object.keys(patch).length === 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Send at least one field to change');
  }
}

export async function listMeals(_req: Request, res: Response): Promise<void> {
  res.json({ success: true, data: await adminMenuService.listMeals() });
}

export async function getMeal(req: Request, res: Response): Promise<void> {
  const id = readId(req.params.id);
  res.json({ success: true, data: await adminMenuService.getMeal(id) });
}

export async function createMeal(req: Request, res: Response): Promise<void> {
  const input = mealInputSchema.parse(req.body);
  res.status(201).json({ success: true, data: await adminMenuService.createMeal(input) });
}

export async function updateMeal(req: Request, res: Response): Promise<void> {
  const id = readId(req.params.id);
  const patch = mealUpdateSchema.parse(req.body);
  assertSomethingToChange(patch);
  res.json({ success: true, data: await adminMenuService.updateMeal(id, patch) });
}

export async function setVisibility(req: Request, res: Response): Promise<void> {
  const id = readId(req.params.id);
  const { isHidden } = mealVisibilitySchema.parse(req.body);
  res.json({ success: true, data: await adminMenuService.setVisibility(id, isHidden) });
}

export async function addAddOn(req: Request, res: Response): Promise<void> {
  const mealId = readId(req.params.id);
  const input = addOnInputSchema.parse(req.body);
  res.status(201).json({ success: true, data: await adminMenuService.addAddOn(mealId, input) });
}

export async function updateAddOn(req: Request, res: Response): Promise<void> {
  const addOnId = readId(req.params.id);
  const patch = addOnUpdateSchema.parse(req.body);
  assertSomethingToChange(patch);
  res.json({ success: true, data: await adminMenuService.updateAddOn(addOnId, patch) });
}

export async function removeAddOn(req: Request, res: Response): Promise<void> {
  const addOnId = readId(req.params.id);
  res.json({ success: true, data: await adminMenuService.removeAddOn(addOnId) });
}
