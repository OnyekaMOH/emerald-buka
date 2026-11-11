import type { Request, Response } from 'express';
import * as dashboardService from '../services/dashboard.service';

/** The dashboard numbers. Admin only: the guard sits on the whole admin router (admin.routes.ts). */
export async function getDashboard(_req: Request, res: Response): Promise<void> {
  res.json({ success: true, data: await dashboardService.getDashboard() });
}
