import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { corsOptions } from './config/cors.js';
import { env } from './config/env.js';
import { errorMiddleware } from './middlewares/error.middleware.js';
import { httpLoggerMiddleware } from './middlewares/httpLogger.middleware.js';
import { notFoundMiddleware } from './middlewares/notFound.middleware.js';
import { apiRateLimiter } from './middlewares/rateLimit.middleware.js';
import { requestIdMiddleware } from './middlewares/requestId.middleware.js';
import { requestTimeoutMiddleware } from './middlewares/requestTimeout.middleware.js';
import { httpMetricsMiddleware } from './observability/metrics.js';
import { getLiveness } from './modules/health/health.controller.js';
import { v1Router } from './routes/index.js';

export const createApp = (): express.Express => {
  const app = express();

  if (env.TRUST_PROXY !== 'false') {
    const numericTrustProxy = Number(env.TRUST_PROXY);
    app.set('trust proxy', Number.isNaN(numericTrustProxy) ? env.TRUST_PROXY : numericTrustProxy);
  }

  app.disable('x-powered-by');
  app.use(requestIdMiddleware);
  app.use(httpMetricsMiddleware);
  app.use(requestTimeoutMiddleware);
  app.use(httpLoggerMiddleware);
  app.use(helmet({crossOriginResourcePolicy:{policy:'cross-origin'},contentSecurityPolicy:env.NODE_ENV==='production'?{directives:{defaultSrc:["'self'"],scriptSrc:["'self'"],styleSrc:["'self'","'unsafe-inline'"],imgSrc:["'self'",'data:','blob:'],connectSrc:["'self'",...env.CORS_ALLOWED_ORIGINS],objectSrc:["'none'"],frameAncestors:["'none'"]}}:false,referrerPolicy:{policy:'no-referrer'},hsts:env.NODE_ENV==='production'?{maxAge:31536000,includeSubDomains:true,preload:true}:false}));
  app.use(cors(corsOptions));
  app.use(compression());
  app.use(cookieParser());
  app.use(express.json({ limit: env.REQUEST_BODY_LIMIT }));
  app.use(express.urlencoded({ extended: true, limit: env.REQUEST_BODY_LIMIT }));

  app.get('/health', getLiveness);
  app.use(env.API_PREFIX, apiRateLimiter, v1Router);

  app.use(notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
};
