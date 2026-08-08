import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middlewares/authentication.middleware.js';
import { validateRequest } from '../../middlewares/validation.middleware.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { listMySessions, revokeMySession } from './session.controller.js';

export const sessionRouter = Router();
sessionRouter.use(authenticate);
sessionRouter.get('/', asyncHandler(listMySessions));
sessionRouter.delete('/:sessionId', validateRequest({ params: z.object({ sessionId: z.string().regex(/^[a-f\d]{24}$/i) }) }), asyncHandler(revokeMySession));
