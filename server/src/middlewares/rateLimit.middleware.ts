import type { Request, Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import { env } from '../config/env.js';
import { redisClient } from '../config/redis.js';

const rateLimitHandler = (request: Request, response: Response): void => {
  response.status(429).json({
    success: false,
    message: 'Too many requests. Please try again later.',
    errors: [{ code: 'RATE_LIMIT_EXCEEDED', message: 'Request limit exceeded' }],
    requestId: request.id,
  });
};

const createRedisStore = (prefix: string) =>
  new RedisStore({
    prefix: `${env.REDIS_PREFIX}:rate-limit:${prefix}:`,
    sendCommand: (...args: string[]) => redisClient.sendCommand(args),
  });

export const apiRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  limit: env.RATE_LIMIT_MAX_REQUESTS,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  store: createRedisStore('api'),
  handler: rateLimitHandler,
});

export const authRateLimiter = rateLimit({
  windowMs: env.AUTH_RATE_LIMIT_WINDOW_MS,
  limit: env.AUTH_RATE_LIMIT_MAX_REQUESTS,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  store: createRedisStore('auth'),
  handler: rateLimitHandler,
});
