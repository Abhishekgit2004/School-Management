import type { FilterQuery } from 'mongoose';
import type { PermissionScope } from '../../enums/permission.enums.js';
import { ApiError } from '../../utils/apiError.js';
import type { UserRecord } from '../users/user.types.js';
import { getResolvedAssignments, type ResolvedAssignment } from './permission.service.js';
import { scopeMatches, type RequestedResourceScope } from './permissionScope.js';

const permissionScopes = (assignment: ResolvedAssignment, code: string): PermissionScope[] =>
  assignment.permissions.find((item) => item.code === code)?.scopes ?? [];

export const assertAccessContext = async (
  userId: string,
  permissionCode: string,
  context: Omit<RequestedResourceScope, 'authenticatedUserId'>,
): Promise<void> => {
  const assignments = await getResolvedAssignments(userId);
  const allowed = assignments.some((assignment) =>
    permissionScopes(assignment, permissionCode).some((scope) =>
      scopeMatches(assignment, scope, { ...context, authenticatedUserId: userId }),
    ),
  );
  if (!allowed) throw new ApiError(404, 'Resource was not found');
};

export const buildAccessibleUserFilter = async (
  userId: string,
  permissionCode: string,
): Promise<FilterQuery<UserRecord>> => {
  const assignments = await getResolvedAssignments(userId);
  const clauses: FilterQuery<UserRecord>[] = [];

  for (const assignment of assignments) {
    for (const scope of permissionScopes(assignment, permissionCode)) {
      if (assignment.scopeType !== scope) continue;
      if (scope === 'platform') return {};
      if (scope === 'all_branches' && assignment.organisationId) {
        clauses.push({ organisationId: assignment.organisationId });
      } else if (scope === 'complete_school' && assignment.schoolId) {
        clauses.push({ schoolId: assignment.schoolId });
      } else if (scope === 'complete_branch' && assignment.branchId) {
        clauses.push({ branchId: assignment.branchId });
      } else if (scope === 'own') {
        clauses.push({ _id: userId });
      }
    }
  }

  if (!clauses.length) throw new ApiError(403, 'No accessible user scope is assigned');
  return clauses.length === 1 ? clauses.at(0)! : { $or: clauses };
};

export const getAccessibleRoleTenantClauses = async (
  userId: string,
  permissionCode: string,
): Promise<Record<string, unknown>[]> => {
  const assignments = await getResolvedAssignments(userId);
  const clauses: Record<string, unknown>[] = [{ isSystem: true }];
  for (const assignment of assignments) {
    for (const scope of permissionScopes(assignment, permissionCode)) {
      if (assignment.scopeType !== scope) continue;
      if (scope === 'platform') return [{}];
      if (scope === 'all_branches' && assignment.organisationId) clauses.push({ organisationId: assignment.organisationId });
      if (scope === 'complete_school' && assignment.schoolId) clauses.push({ schoolId: assignment.schoolId });
      if (scope === 'complete_branch' && assignment.schoolId) clauses.push({ schoolId: assignment.schoolId });
    }
  }
  return clauses;
};

const delegatedScopeCoverage: Record<PermissionScope, PermissionScope[]> = {
  platform: ['platform', 'all_branches', 'complete_school', 'complete_branch', 'assigned_standards', 'assigned_classes', 'assigned_division', 'assigned_students', 'own'],
  all_branches: ['all_branches', 'complete_school', 'complete_branch', 'assigned_standards', 'assigned_classes', 'assigned_division', 'assigned_students', 'own'],
  complete_school: ['complete_school', 'complete_branch', 'assigned_standards', 'assigned_classes', 'assigned_division', 'assigned_students', 'own'],
  complete_branch: ['complete_branch', 'assigned_standards', 'assigned_classes', 'assigned_division', 'assigned_students', 'own'],
  assigned_standards: ['assigned_standards'],
  assigned_classes: ['assigned_classes'],
  assigned_division: ['assigned_division'],
  assigned_students: ['assigned_students'],
  own: ['own'],
};

const assignmentTenantCovers = (assignment: ResolvedAssignment, context: Omit<RequestedResourceScope, 'authenticatedUserId'>): boolean => {
  if (assignment.scopeType === 'platform') return true;
  if (assignment.organisationId && assignment.organisationId !== context.organisationId) return false;
  if (assignment.scopeType === 'all_branches') return Boolean(context.organisationId);
  if (assignment.schoolId && assignment.schoolId !== context.schoolId) return false;
  if (assignment.scopeType === 'complete_school') return Boolean(context.schoolId);
  if (assignment.branchId && assignment.branchId !== context.branchId) return false;
  if (assignment.scopeType === 'complete_branch') return Boolean(context.branchId);
  return true;
};

export const assertCanDelegateScope = async (
  userId: string,
  permissionCode: string,
  proposedScope: PermissionScope,
  context: Omit<RequestedResourceScope, 'authenticatedUserId'>,
): Promise<void> => {
  const assignments = await getResolvedAssignments(userId);
  const allowed = assignments.some((assignment) => assignmentTenantCovers(assignment, context)
    && permissionScopes(assignment, permissionCode).some((grantScope) =>
      assignment.scopeType === grantScope && delegatedScopeCoverage[grantScope].includes(proposedScope)));
  if (!allowed) throw new ApiError(403, 'The requested permission scope cannot be delegated');
};

export const assertCanGrantRolePermissions = async (
  userId: string,
  permissions: Array<{ code: string; scopes: PermissionScope[] }>,
  context: Omit<RequestedResourceScope, 'authenticatedUserId'>,
): Promise<void> => {
  const assignments = await getResolvedAssignments(userId);
  for (const permission of permissions) {
    for (const proposedScope of permission.scopes) {
      const allowed = assignments.some((assignment) => assignmentTenantCovers(assignment, context)
        && permissionScopes(assignment, permission.code).some((grantScope) =>
          assignment.scopeType === grantScope && delegatedScopeCoverage[grantScope].includes(proposedScope)));
      if (!allowed) throw new ApiError(403, `Permission ${permission.code} with scope ${proposedScope} cannot be delegated`);
    }
  }
};
