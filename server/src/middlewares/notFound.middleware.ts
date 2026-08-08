import type { RequestHandler } from 'express';
import { ApiError } from '../utils/apiError.js';

export const notFoundMiddleware: RequestHandler = (request, _response, next) => {
  next(new ApiError(404, `Route not found: ${request.method} ${request.originalUrl}`, [
    {
      code: 'ROUTE_NOT_FOUND',
      message: 'The requested route does not exist',
    },
  ]));
};
