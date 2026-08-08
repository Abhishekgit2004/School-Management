import { getDatabaseStatus } from '../../config/database.js';
import { env } from '../../config/env.js';
import { getRedisStatus } from '../../config/redis.js';
import { getLifecycleState } from '../../observability/lifecycle.js';
import type { ReleaseInformation } from './operations.types.js';

export const getReleaseInformation = (): ReleaseInformation => ({
  application: env.APP_NAME,
  version: env.APP_VERSION,
  environment: env.NODE_ENV,
  channel: env.RELEASE_CHANNEL,
  commitSha: env.RELEASE_SHA,
  buildTime: env.RELEASE_BUILD_TIME,
  nodeVersion: process.version,
});

export const getOperationalReadiness = () => {
  const lifecycle = getLifecycleState();
  const mongodb = getDatabaseStatus();
  const redis = getRedisStatus();
  const ready = lifecycle.state === 'ready' && mongodb === 'connected' && redis === 'connected';
  return {
    status: ready ? 'ready' : 'not_ready',
    timestamp: new Date().toISOString(),
    lifecycle,
    dependencies: { mongodb, redis },
    release: getReleaseInformation(),
  };
};
