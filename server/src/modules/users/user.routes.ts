import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middlewares/authentication.middleware.js';
import { requirePermission } from '../../middlewares/permission.middleware.js';
import { validateRequest } from '../../middlewares/validation.middleware.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { createStaff, getUser, getUsers, updateStatus } from './user.controller.js';
import { createStaffUserSchema, listUsersQuerySchema, updateUserStatusSchema } from './user.validation.js';

const idParams = z.object({ userId: z.string().regex(/^[a-f\d]{24}$/i) });
export const userRouter = Router();
userRouter.use(authenticate);
userRouter.get('/', requirePermission('user.view'), validateRequest({ query: listUsersQuerySchema }), asyncHandler(getUsers));
userRouter.post('/staff', requirePermission('user.create'), validateRequest({ body: createStaffUserSchema }), asyncHandler(createStaff));
userRouter.get('/:userId', requirePermission('user.view'), validateRequest({ params: idParams }), asyncHandler(getUser));
userRouter.patch('/:userId/status', requirePermission('user.status.manage'), validateRequest({ params: idParams, body: updateUserStatusSchema }), asyncHandler(updateStatus));
