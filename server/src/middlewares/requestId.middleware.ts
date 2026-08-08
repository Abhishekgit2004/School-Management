import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';

export const requestIdMiddleware: RequestHandler = (request, response, next) => {
  const incomingRequestId = request.header('x-request-id')?.trim();
  const requestId = incomingRequestId || randomUUID();

  request.id = requestId;
  request.headers['x-request-id'] = requestId;
  response.setHeader('x-request-id', requestId);
  next();
};
