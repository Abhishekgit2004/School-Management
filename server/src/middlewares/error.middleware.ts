import type { ErrorRequestHandler } from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import type { ApiErrorItem, ApiErrorResponse } from '../types/api.types.js';
import { ApiError } from '../utils/apiError.js';

interface MongoDuplicateError extends Error {
  code?: number;
  keyValue?: Record<string, unknown>;
}

const toZodErrors = (error: ZodError): ApiErrorItem[] =>
  error.issues.map((issue) => {
    const field = issue.path.join('.');
    return {
      code: 'VALIDATION_ERROR',
      ...(field ? { field } : {}),
      message: issue.message,
    };
  });

export const errorMiddleware: ErrorRequestHandler = (error, request, response, _next) => {
  let statusCode = 500;
  let message = 'An unexpected error occurred';
  let errors: ApiErrorItem[] = [];

  if (error instanceof ApiError) {
    statusCode = error.statusCode;
    message = error.message;
    errors = error.errors;
  } else if (error instanceof ZodError) {
    statusCode = 400;
    message = 'Request validation failed';
    errors = toZodErrors(error);
  } else if (error instanceof multer.MulterError) {
    statusCode = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    message = error.code === 'LIMIT_FILE_SIZE' ? 'Uploaded file exceeds the allowed size' : 'File upload failed';
    errors = [{ code: error.code, field: error.field, message: error.message }];
  } else if (error instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    message = 'Database validation failed';
    errors = Object.entries(error.errors).map(([field, validationError]) => ({
      code: 'DATABASE_VALIDATION_ERROR',
      field,
      message: validationError.message,
    }));
  } else if (error instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = 'Invalid resource identifier';
    errors = [{
      code: 'INVALID_IDENTIFIER',
      field: error.path,
      message: `Invalid value for ${error.path}`,
    }];
  } else {
    const possibleDuplicateError = error as MongoDuplicateError;
    if (possibleDuplicateError.code === 11000) {
      statusCode = 409;
      message = 'A record with the same unique value already exists';
      errors = Object.keys(possibleDuplicateError.keyValue ?? {}).map((field) => ({
        code: 'DUPLICATE_VALUE',
        field,
        message: `${field} already exists`,
      }));
    }
  }

  const logPayload = {
    requestId: request.id,
    statusCode,
    method: request.method,
    path: request.originalUrl,
    error,
  };

  if (statusCode >= 500) {
    request.log.error(logPayload, message);
  } else {
    request.log.warn(logPayload, message);
  }

  const payload: ApiErrorResponse = {
    success: false,
    message,
    errors,
    requestId: request.id,
  };

  if (env.NODE_ENV !== 'production' && statusCode >= 500 && error instanceof Error) {
    response.status(statusCode).json({ ...payload, stack: error.stack });
    return;
  }

  response.status(statusCode).json(payload);
};
