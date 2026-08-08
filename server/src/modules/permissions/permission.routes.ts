import { Router } from 'express';
import { authenticate } from '../../middlewares/authentication.middleware.js';
import { requirePermission } from '../../middlewares/permission.middleware.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { getMyAccess, getPermissions } from './permission.controller.js';
export const permissionRouter = Router();
permissionRouter.use(authenticate);
permissionRouter.get('/me', asyncHandler(getMyAccess));
permissionRouter.get('/', requirePermission('permission.view'), asyncHandler(getPermissions));
