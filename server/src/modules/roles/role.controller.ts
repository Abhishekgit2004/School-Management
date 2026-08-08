import type { Request, Response } from 'express';
import { ApiError } from '../../utils/apiError.js';
import { createSuccessResponse } from '../../utils/apiResponse.js';
import { recordAudit } from '../audit/audit.service.js';
import { assignRole, createRole, getUserRoleAssignments, listRoles, revokeRoleAssignment, updateRole } from './role.service.js';
import { assertAccessContext, assertCanDelegateScope, assertCanGrantRolePermissions, getAccessibleRoleTenantClauses } from '../permissions/accessPolicy.service.js';
import { RoleModel } from './role.model.js';
import { UserRoleAssignmentModel } from './userRoleAssignment.model.js';
import { userRepository } from '../users/user.repository.js';

export const getRoles = async (request: Request, response: Response) => {
  if (!request.auth) throw new ApiError(401, 'Authentication is required');
  const clauses = await getAccessibleRoleTenantClauses(request.auth.userId.toString(), 'role.view');
  response.json(createSuccessResponse({ message: 'Roles loaded', data: await listRoles(clauses), requestId: request.id }));
};
export const postRole = async (request: Request, response: Response) => {
  if (!request.auth) throw new ApiError(401, 'Authentication is required');
  if (request.auth.accountType !== 'super_admin' && !request.body.organisationId) throw new ApiError(400, 'organisationId is required for a custom role');
  if (request.auth.user.schoolId && !request.body.schoolId) throw new ApiError(400, 'schoolId is required for a branch staff custom role');
  const roleContext = { organisationId: request.body.organisationId, schoolId: request.body.schoolId, branchId: request.auth.user.branchId ?? undefined };
  await assertAccessContext(request.auth.userId.toString(), 'role.manage', roleContext);
  await assertCanGrantRolePermissions(request.auth.userId.toString(), request.body.permissions, roleContext);
  const role = await createRole(request.body, request.auth.userId.toString());
  await recordAudit(request, { action: 'role.create', resource: 'role', resourceId: role._id.toString() });
  response.status(201).json(createSuccessResponse({ message: 'Role created', data: role, requestId: request.id }));
};
export const patchRole = async (request: Request, response: Response) => {
  if (!request.auth) throw new ApiError(401, 'Authentication is required');
  const existing = await RoleModel.findOne({ _id: request.params.roleId, isDeleted: false }); if (!existing) throw new ApiError(404, 'Role was not found');
  const roleContext = { organisationId: existing.organisationId?.toString(), schoolId: existing.schoolId?.toString(), branchId: request.auth.user.branchId ?? undefined };
  await assertAccessContext(request.auth.userId.toString(), 'role.manage', roleContext);
  if (request.body.permissions) await assertCanGrantRolePermissions(request.auth.userId.toString(), request.body.permissions, roleContext);
  const role = await updateRole(request.params.roleId, request.body, request.auth.userId.toString());
  await recordAudit(request, { action: 'role.update', resource: 'role', resourceId: role._id.toString() });
  response.json(createSuccessResponse({ message: 'Role updated', data: role, requestId: request.id }));
};
export const postAssignment = async (request: Request, response: Response) => {
  if (!request.auth) throw new ApiError(401, 'Authentication is required');
  const target = await userRepository.findById(request.body.userId); if (!target) throw new ApiError(404, 'User was not found');
  const role = await RoleModel.findOne({ _id: request.body.roleId, isDeleted: false }); if (!role) throw new ApiError(404, 'Role was not found');
  const assignmentContext = { organisationId: request.body.organisationId ?? target.organisationId?.toString(), schoolId: request.body.schoolId ?? target.schoolId?.toString(), branchId: request.body.branchId ?? target.branchId?.toString(), academicYearId: request.body.academicYearId, targetUserId: target._id.toString() };
  await assertAccessContext(request.auth.userId.toString(), 'role.assign', assignmentContext);
  await assertCanDelegateScope(request.auth.userId.toString(), 'role.assign', request.body.scopeType, assignmentContext);
  await assertCanGrantRolePermissions(request.auth.userId.toString(), role.permissions.filter((permission) => permission.scopes.includes(request.body.scopeType)), assignmentContext);
  const assignment = await assignRole(request.body, request.auth.userId.toString());
  await recordAudit(request, { action: 'role.assign', resource: 'userRoleAssignment', resourceId: assignment._id.toString() });
  response.status(201).json(createSuccessResponse({ message: 'Role assigned', data: assignment, requestId: request.id }));
};
export const deleteAssignment = async (request: Request, response: Response) => {
  if (!request.auth) throw new ApiError(401, 'Authentication is required');
  const existing = await UserRoleAssignmentModel.findById(request.params.assignmentId); if (!existing) throw new ApiError(404, 'Role assignment was not found');
  await assertAccessContext(request.auth.userId.toString(), 'role.assign', { organisationId: existing.organisationId?.toString(), schoolId: existing.schoolId?.toString(), branchId: existing.branchId?.toString(), targetUserId: existing.userId.toString() });
  const assignment = await revokeRoleAssignment(request.params.assignmentId, request.auth.userId.toString());
  await recordAudit(request, { action: 'role.assignment.revoke', resource: 'userRoleAssignment', resourceId: assignment._id.toString() });
  response.json(createSuccessResponse({ message: 'Role assignment revoked', data: {}, requestId: request.id }));
};
export const getAssignmentsForUser = async (request: Request, response: Response) => {
  if (!request.auth) throw new ApiError(401, 'Authentication is required');
  const target = await userRepository.findById(request.params.userId); if (!target) throw new ApiError(404, 'User was not found');
  await assertAccessContext(request.auth.userId.toString(), 'role.view', { organisationId: target.organisationId?.toString(), schoolId: target.schoolId?.toString(), branchId: target.branchId?.toString(), targetUserId: target._id.toString() });
  response.json(createSuccessResponse({ message: 'Role assignments loaded', data: await getUserRoleAssignments(request.params.userId), requestId: request.id }));
};
