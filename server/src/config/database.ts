import mongoose from 'mongoose';

import { env } from './env.js';
import { logger } from './logger.js';

export const connectDatabase = async (): Promise<void> => {
  mongoose.set('strictQuery', true);

  await mongoose.connect(env.MONGODB_URI, {
    dbName: env.MONGODB_DATABASE_NAME,

    // Important for local Node.js + MongoDB running inside Docker.
    // Prevents MongoDB driver from switching to Docker hostname "mongo".
    directConnection: env.NODE_ENV === 'development',
  });

  logger.info(
    {
      database: mongoose.connection.name,
      host: mongoose.connection.host,
      readyState: mongoose.connection.readyState,
    },
    'MongoDB connected',
  );
};

export const disconnectDatabase = async (): Promise<void> => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();

    logger.info('MongoDB disconnected');
  }
};

export const getDatabaseStatus = ():
  | 'connected'
  | 'connecting'
  | 'disconnected'
  | 'disconnecting' => {
  const state = mongoose.connection.readyState;

  switch (state) {
    case 1:
      return 'connected';

    case 2:
      return 'connecting';

    case 3:
      return 'disconnecting';

    default:
      return 'disconnected';
  }
};