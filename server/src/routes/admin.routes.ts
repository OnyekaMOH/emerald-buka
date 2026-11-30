import { Router } from 'express';
import * as adminMenuController from '../controllers/admin-menu.controller';
import * as adminOrdersController from '../controllers/admin-orders.controller';
import * as dashboardController from '../controllers/dashboard.controller';
import { requireAuth, requireRole } from '../middleware/auth';
import { requireIdempotencyKey } from '../middleware/idempotency';

export const adminRouter: Router = Router();

// The admin guard is applied ONCE, to everything in this router. A route added here later
// cannot be forgotten: no cookie gives 401, a customer's cookie gives 403.
// (The general rate limit and the CSRF guard already ran: see routes/index.ts.)
adminRouter.use(requireAuth, requireRole('ADMIN'));

// Dashboard numbers (counted by the database)
adminRouter.get('/dashboard', dashboardController.getDashboard);

// Meals
adminRouter.get('/meals', adminMenuController.listMeals);
adminRouter.get('/meals/:id', adminMenuController.getMeal);
adminRouter.post('/meals', adminMenuController.createMeal);
adminRouter.patch('/meals/:id', adminMenuController.updateMeal); // details and the Sold out switch
adminRouter.patch('/meals/:id/visibility', adminMenuController.setVisibility); // Hide / Show

// Extras
adminRouter.post('/meals/:id/add-ons', adminMenuController.addAddOn);
adminRouter.patch('/add-ons/:id', adminMenuController.updateAddOn);
adminRouter.delete('/add-ons/:id', adminMenuController.removeAddOn);

// Orders (the restaurant side)
adminRouter.get('/orders', adminOrdersController.listOrders); // every customer's orders, paged
adminRouter.get('/orders/:orderNumber', adminOrdersController.getOrder);
adminRouter.patch(
  '/orders/:orderNumber/status',
  requireIdempotencyKey(),
  adminOrdersController.updateStatus,
); // move forward
adminRouter.post(
  '/orders/:orderNumber/cancel',
  requireIdempotencyKey(),
  adminOrdersController.cancel,
); // only while RECEIVED
