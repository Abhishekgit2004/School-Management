import { Router } from 'express';
import { authenticate } from '../../middlewares/authentication.middleware.js';
import { validateRequest } from '../../middlewares/validation.middleware.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { dashboard } from './dashboard.controller.js';
import { dashboardQuerySchema } from './dashboard.validation.js';
export const dashboardRouter=Router();dashboardRouter.use(authenticate);dashboardRouter.get('/',validateRequest({query:dashboardQuerySchema}),asyncHandler(dashboard));
