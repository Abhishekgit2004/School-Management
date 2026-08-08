import type { CorsOptions } from 'cors';
import { ApiError } from '../utils/apiError.js';
import { env } from './env.js';

const allowedOrigins = new Set(env.CORS_ALLOWED_ORIGINS);

export const corsOptions: CorsOptions = {
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Authorization',
    'Content-Type',
    'X-Request-Id',
    'X-Organisation-Id',
    'X-School-Id',
    'X-Branch-Id',
    'X-Academic-Year-Id',
    'Idempotency-Key',
  ],
  exposedHeaders: ['X-Request-Id'],
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) {
      callback(null, true);
      return;
    }

    callback(
      new ApiError(403, 'Origin is not allowed by CORS policy', [
        { code: 'CORS_ORIGIN_DENIED', message: 'The request origin is not allowed' },
      ]),
    );
  },
};
