import type { ApiSuccessResponse } from '../types/api.types.js';

interface SuccessResponseOptions<T> {
  message: string;
  data: T;
  requestId: string;
  meta?: Record<string, unknown>;
}

export const createSuccessResponse = <T>({
  message,
  data,
  requestId,
  meta = {},
}: SuccessResponseOptions<T>): ApiSuccessResponse<T> => ({
  success: true,
  message,
  data,
  meta,
  requestId,
});
