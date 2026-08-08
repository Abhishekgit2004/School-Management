import { createClient } from 'redis';
import { env } from './env.js';
import { logger } from './logger.js';

export const redisClient = createClient({
  url: env.REDIS_URL,
  socket: {
    reconnectStrategy: (retries) => Math.min(retries * 100, 3000),
  },
});

redisClient.on('error', (error) => {
  logger.error({ error }, 'Redis client error');
});

redisClient.on('reconnecting', () => {
  logger.warn('Redis reconnecting');
});

export const connectRedis = async (): Promise<void> => {
  if (!redisClient.isOpen) {
    await redisClient.connect();
    logger.info('Redis connected');
  }
};

export const disconnectRedis = async (): Promise<void> => {
  if (redisClient.isOpen) {
    await redisClient.quit();
    logger.info('Redis disconnected');
  }
};

export const getRedisStatus = (): 'connected' | 'connecting' | 'disconnected' => {
  if (redisClient.isReady) return 'connected';
  if (redisClient.isOpen) return 'connecting';
  return 'disconnected';
};
