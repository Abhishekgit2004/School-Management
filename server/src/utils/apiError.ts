import type { ApiErrorItem } from '../types/api.types.js';

export class ApiError extends Error {
  readonly statusCode: number;
  readonly errors: ApiErrorItem[];
  readonly isOperational: boolean;

  constructor(
    statusCode: number,
    message: string,
    errors: ApiErrorItem[] = [],
    isOperational = true,
  ) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.errors = errors;
    this.isOperational = isOperational;
    Error.captureStackTrace(this, this.constructor);
  }
}
