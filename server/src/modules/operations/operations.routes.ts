import { Router } from 'express';
import { getMetrics, getReadiness, getRelease } from './operations.controller.js';
import { requireMetricsToken } from './operations.middleware.js';

export const operationsRouter = Router();
operationsRouter.get('/release', getRelease);
operationsRouter.get('/readiness', getReadiness);
operationsRouter.get('/metrics', requireMetricsToken, getMetrics);
