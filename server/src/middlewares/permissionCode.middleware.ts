import type { RequestHandler } from 'express';
import { getPermissionGrants } from '../modules/permissions/permission.service.js';
import { ApiError } from '../utils/apiError.js';

export const requirePermissionCode = (permissionCode: string): RequestHandler => async (request, _response, next) => {
  if (!request.auth) return next(new ApiError(401, 'Authentication is required'));
  const grants = await getPermissionGrants(request.auth.userId);
  const grant = grants.find((item) => item.code === permissionCode);
  if (!grant) return next(new ApiError(403, 'You do not have permission to perform this action', [{ code: 'PERMISSION_DENIED', message: permissionCode }]));
  request.access = { grants, matchedPermission: grant };
  next();
};


export const requireAnyPermissionCode = (...permissionCodes: string[]): RequestHandler => async (request, _response, next) => {
  if (!request.auth) return next(new ApiError(401, 'Authentication is required'));
  const grants = await getPermissionGrants(request.auth.userId);
  const grant = grants.find((item) => permissionCodes.includes(item.code));
  if (!grant) return next(new ApiError(403, 'You do not have permission to perform this action', [{ code: 'PERMISSION_DENIED', message: permissionCodes.join(' | ') }]));
  request.access = { grants, matchedPermission: grant };
  next();
};
