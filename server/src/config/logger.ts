import pino, { type LoggerOptions } from 'pino';
import { env } from './env.js';

const loggerOptions: LoggerOptions = {
  name: env.APP_NAME,
  level: env.LOG_LEVEL,
  base: {
    environment: env.NODE_ENV,
    version: env.APP_VERSION,
  },
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers.set-cookie',
      '*.password',
      '*.accessToken',
      '*.refreshToken',
      '*.otp',
    ],
    censor: '[REDACTED]',
  },
};

export const logger = env.LOG_PRETTY
  ? pino(
      loggerOptions,
      pino.transport({
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
        },
      }),
    )
  : pino(loggerOptions);
