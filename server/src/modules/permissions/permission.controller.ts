import type { Request, Response } from 'express';
import { ApiError } from '../../utils/apiError.js';
import { createSuccessResponse } from '../../utils/apiResponse.js';
import { getPermissionGrants, getResolvedAssignments, listPermissionDefinitions } from './permission.service.js';
export const getPermissions = async (request: Request, response: Response) => response.json(createSuccessResponse({ message: 'Permission definitions loaded', data: await listPermissionDefinitions(), requestId: request.id }));
export const getMyAccess = async (request: Request, response: Response) => {
 if (!request.auth) throw new ApiError(401, 'Authentication is required');
 response.json(createSuccessResponse({ message: 'Effective access loaded', data: { permissions: await getPermissionGrants(request.auth.userId), roleAssignments: await getResolvedAssignments(request.auth.userId) }, requestId: request.id }));
};
