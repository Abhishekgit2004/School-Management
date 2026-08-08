import { createServer } from 'node:http';

import {
  connectDatabase,
  disconnectDatabase,
} from './config/database.js';

import { env } from './config/env.js';
import { logger } from './config/logger.js';

import {
  connectRedis,
  disconnectRedis,
} from './config/redis.js';

import {
  closeSocketServer,
  initializeSocketServer,
} from './config/socket.js';

import {
  markApplicationDraining,
  markApplicationReady,
} from './observability/lifecycle.js';

const startServer = async (): Promise<void> => {
  // 1. Connect infrastructure FIRST
  await connectDatabase();
  await connectRedis();

  logger.info('Database and Redis connections established');

  // 2. Load Express app only AFTER Redis is ready.
  // app.ts imports rateLimit.middleware.ts, which creates RedisStore.
  const { createApp } = await import('./app.js');

  const app = createApp();

  const httpServer = createServer(app);

  await initializeSocketServer(httpServer);

  httpServer.listen(env.PORT, () => {
    markApplicationReady();

    logger.info(
      {
        port: env.PORT,
        apiPrefix: env.API_PREFIX,
        serverUrl: env.SERVER_URL,
        environment: env.NODE_ENV,
      },
      'School ERP API started',
    );
  });

  let isShuttingDown = false;

  const shutdown = async (
    signal: NodeJS.Signals,
  ): Promise<void> => {
    if (isShuttingDown) {
      return;
    }

    isShuttingDown = true;

    markApplicationDraining();

    logger.info(
      { signal },
      'Graceful shutdown started',
    );

    const forceExitTimer = setTimeout(() => {
      logger.fatal(
        'Graceful shutdown timed out',
      );

      process.exit(1);
    }, 15_000);

    forceExitTimer.unref();

    try {
      await closeSocketServer();

      await new Promise<void>(
        (resolve, reject) => {
          httpServer.close((error) => {
            if (error) {
              reject(error);
              return;
            }

            resolve();
          });
        },
      );

      await Promise.allSettled([
        disconnectRedis(),
        disconnectDatabase(),
      ]);

      clearTimeout(forceExitTimer);

      logger.info(
        'Graceful shutdown completed',
      );

      process.exit(0);
    } catch (error) {
      logger.error(
        {
          err:
            error instanceof Error
              ? error
              : new Error(String(error)),
        },
        'Graceful shutdown failed',
      );

      process.exit(1);
    }
  };

  process.on(
    'SIGINT',
    () => void shutdown('SIGINT'),
  );

  process.on(
    'SIGTERM',
    () => void shutdown('SIGTERM'),
  );
};

process.on(
  'unhandledRejection',
  (reason) => {
    const error =
      reason instanceof Error
        ? reason
        : new Error(String(reason));

    console.error(
      '\n========== UNHANDLED REJECTION ==========',
    );

    console.error(error);

    logger.fatal(
      {
        err: error,
      },
      'Unhandled promise rejection',
    );

    process.exit(1);
  },
);

process.on(
  'uncaughtException',
  (error) => {
    console.error(
      '\n========== UNCAUGHT EXCEPTION ==========',
    );

    console.error(error);

    logger.fatal(
      {
        err: error,
      },
      'Uncaught exception',
    );

    process.exit(1);
  },
);

void startServer().catch((error) => {
  console.error(
    '\n========== SERVER STARTUP FAILED ==========',
  );

  console.error(error);

  logger.fatal(
    {
      err:
        error instanceof Error
          ? error
          : new Error(String(error)),
    },
    'Server startup failed',
  );

  process.exit(1);
});