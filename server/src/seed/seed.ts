import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { disconnectRedis } from '../config/redis.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { seedDevelopmentData } from './development.seed.js';
import { seedRoles } from './roles.seed.js';

await connectDatabase();
try {
  await seedRoles();
  if (env.ENABLE_DEV_SEED && env.NODE_ENV !== 'production') await seedDevelopmentData();
  logger.info('Seed completed');
} finally {
  await Promise.allSettled([disconnectRedis(), disconnectDatabase()]);
}
