import { timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/apiError.js';

const safelyEqual = (left: string, right: string): boolean => {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
};

export const requireMetricsToken: RequestHandler = (request, _response, next) => {
  if (!env.METRICS_ENABLED) {
    next(new ApiError(404, 'Metrics endpoint is disabled'));
    return;
  }
  const bearer = request.headers.authorization?.startsWith('Bearer ')
    ? request.headers.authorization.slice('Bearer '.length).trim()
    : '';
  const suppliedToken = request.header('x-metrics-token')?.trim() || bearer;
  if (!suppliedToken || !safelyEqual(suppliedToken, env.METRICS_TOKEN)) {
    next(new ApiError(401, 'Metrics authentication failed'));
    return;
  }
  next();
};
