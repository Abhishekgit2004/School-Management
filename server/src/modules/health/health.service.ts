import { getDatabaseStatus } from '../../config/database.js';
import { env } from '../../config/env.js';
import { getRedisStatus } from '../../config/redis.js';
import type { HealthData } from './health.types.js';

export const getHealthData = (): HealthData => {
  const mongodb = getDatabaseStatus();
  const redis = getRedisStatus();
  const isHealthy = mongodb === 'connected' && redis === 'connected';

  return {
    status: isHealthy ? 'ok' : 'degraded',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    environment: env.NODE_ENV,
    version: env.APP_VERSION,
    services: {
      api: 'connected',
      mongodb,
      redis,
    },
  };
};
