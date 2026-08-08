import type { Request, Response } from 'express';
import { createSuccessResponse } from '../../utils/apiResponse.js';
import { ApiError } from '../../utils/apiError.js';
import { recordAudit } from '../audit/audit.service.js';
import { toUserSummary } from './user.mapper.js';
import { changeUserStatus, createStaffUser, listUsers } from './user.service.js';
import { userRepository } from './user.repository.js';
import { assertAccessContext, buildAccessibleUserFilter } from '../permissions/accessPolicy.service.js';

export const createStaff = async (request: Request, response: Response) => {
  if (!request.auth) throw new ApiError(401, 'Authentication is required');
  await assertAccessContext(request.auth.userId.toString(), 'user.create', { organisationId: request.body.organisationId, schoolId: request.body.schoolId, branchId: request.body.branchId });
  const user = await createStaffUser(request.body, request.auth.userId.toString());
  await recordAudit(request, { action: 'user.create', resource: 'user', resourceId: user._id.toString() });
  response.status(201).json(createSuccessResponse({ message: 'Staff account created', data: toUserSummary(user), requestId: request.id }));
};
export const getUsers = async (request: Request, response: Response) => {
  const query = request.query as unknown as { page: number; limit: number; search?: string; status?: string };
  if (!request.auth) throw new ApiError(401, 'Authentication is required');
  const accessFilter = await buildAccessibleUserFilter(request.auth.userId.toString(), 'user.view');
  const result = await listUsers(query, accessFilter);
  response.json(createSuccessResponse({ message: 'Users loaded', data: result.items.map(toUserSummary), meta: { page: query.page, limit: query.limit, total: result.total, pages: Math.ceil(result.total/query.limit) }, requestId: request.id }));
};
export const getUser = async (request: Request, response: Response) => {
  if (!request.auth) throw new ApiError(401, 'Authentication is required');
  const user = await userRepository.findById(request.params.userId); if (!user) throw new ApiError(404, 'User was not found');
  await assertAccessContext(request.auth.userId.toString(), 'user.view', { organisationId: user.organisationId?.toString(), schoolId: user.schoolId?.toString(), branchId: user.branchId?.toString(), targetUserId: user._id.toString() });
  response.json(createSuccessResponse({ message: 'User loaded', data: toUserSummary(user), requestId: request.id }));
};
export const updateStatus = async (request: Request, response: Response) => {
  if (!request.auth) throw new ApiError(401, 'Authentication is required');
  const target = await userRepository.findById(request.params.userId); if (!target) throw new ApiError(404, 'User was not found');
  await assertAccessContext(request.auth.userId.toString(), 'user.status.manage', { organisationId: target.organisationId?.toString(), schoolId: target.schoolId?.toString(), branchId: target.branchId?.toString(), targetUserId: target._id.toString() });
  const user = await changeUserStatus(request.params.userId, request.body.status, request.auth.userId.toString());
  await recordAudit(request, { action: 'user.status.manage', resource: 'user', resourceId: user._id.toString(), metadata: { status: request.body.status, reason: request.body.reason } });
  response.json(createSuccessResponse({ message: 'User status updated', data: toUserSummary(user), requestId: request.id }));
};
