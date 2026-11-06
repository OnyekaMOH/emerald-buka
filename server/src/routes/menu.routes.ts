import { Router } from 'express';
import * as menuController from '../controllers/menu.controller';

export const menuRouter: Router = Router();

// Public on purpose: anyone may browse the menu without an account.
// The general rate limit and the CSRF guard already ran (see routes/index.ts).
menuRouter.get('/categories', menuController.getCategories);
menuRouter.get('/meals', menuController.getMeals);
menuRouter.get('/meals/:slug', menuController.getMeal);
