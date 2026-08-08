import pinoHttp from 'pino-http';
import { logger } from '../config/logger.js';

export const httpLoggerMiddleware = pinoHttp({
  logger,
  quietReqLogger: true,
  genReqId: (request) => {
    const headerValue = request.headers['x-request-id'];
    if (Array.isArray(headerValue)) return headerValue[0] ?? 'unknown-request-id';
    return headerValue ?? 'unknown-request-id';
  },
  customProps: (request) => ({ requestId: request.id }),
  customLogLevel: (_request, response, error) => {
    if (error || response.statusCode >= 500) return 'error';
    if (response.statusCode >= 400) return 'warn';
    return 'info';
  },
  customSuccessMessage: (request, response) =>
    `${request.method ?? 'UNKNOWN'} ${request.url ?? '/'} completed with ${response.statusCode}`,
  customErrorMessage: (request, response) =>
    `${request.method ?? 'UNKNOWN'} ${request.url ?? '/'} failed with ${response.statusCode}`,
});
