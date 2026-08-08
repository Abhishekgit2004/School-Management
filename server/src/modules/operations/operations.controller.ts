import type { RequestHandler } from 'express';
import { renderPrometheusMetrics } from '../../observability/metrics.js';
import { createSuccessResponse } from '../../utils/apiResponse.js';
import { getOperationalReadiness, getReleaseInformation } from './operations.service.js';

export const getRelease: RequestHandler = (request, response) => {
  response.status(200).json(createSuccessResponse({
    message: 'Release information retrieved',
    data: getReleaseInformation(),
    requestId: request.id,
  }));
};

export const getReadiness: RequestHandler = (request, response) => {
  const data = getOperationalReadiness();
  response.status(data.status === 'ready' ? 200 : 503).json(createSuccessResponse({
    message: data.status === 'ready' ? 'Application is ready' : 'Application is not ready',
    data,
    requestId: request.id,
  }));
};

export const getMetrics: RequestHandler = (_request, response) => {
  response.setHeader('content-type', 'text/plain; version=0.0.4; charset=utf-8');
  response.status(200).send(renderPrometheusMetrics());
};
