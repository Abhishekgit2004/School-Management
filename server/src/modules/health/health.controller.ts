import type { RequestHandler } from 'express';
import { createSuccessResponse } from '../../utils/apiResponse.js';
import { getHealthData } from './health.service.js';

export const getLiveness: RequestHandler = (request, response) => {
  response.status(200).json(
    createSuccessResponse({
      message: 'API is alive',
      data: {
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptimeSeconds: Math.floor(process.uptime()),
      },
      requestId: request.id,
    }),
  );
};

export const getReadiness: RequestHandler = (request, response) => {
  const data = getHealthData();
  const statusCode = data.status === 'ok' ? 200 : 503;

  response.status(statusCode).json(
    createSuccessResponse({
      message: data.status === 'ok' ? 'All services are ready' : 'One or more services are unavailable',
      data,
      requestId: request.id,
    }),
  );
};
