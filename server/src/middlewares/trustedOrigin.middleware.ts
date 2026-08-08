import type { RequestHandler } from 'express';
import { env } from '../config/env.js';
import { ApiError } from '../utils/apiError.js';

const allowedOrigins = new Set(env.CORS_ALLOWED_ORIGINS);

export const validateTrustedOrigin: RequestHandler = (request, _response, next) => {
  const origin = request.get('origin');
  const fetchSite = request.get('sec-fetch-site');

  if (fetchSite === 'cross-site') {
    next(new ApiError(403, 'Cross-site authentication request was rejected', [
      { code: 'UNTRUSTED_ORIGIN', message: 'Authentication requests must originate from an approved client' },
    ]));
    return;
  }

  if (origin && !allowedOrigins.has(origin)) {
    next(new ApiError(403, 'Authentication request origin is not allowed', [
      { code: 'UNTRUSTED_ORIGIN', message: 'Authentication requests must originate from an approved client' },
    ]));
    return;
  }

  next();
};
