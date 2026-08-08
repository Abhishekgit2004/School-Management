import type { Types } from 'mongoose';
import type { PermissionGrant } from '../../types/auth.types.js';
import type { PermissionScope } from '../../enums/permission.enums.js';
import { PermissionDefinitionModel } from './permission.model.js';
import { UserRoleAssignmentModel } from '../roles/userRoleAssignment.model.js';
import type { RoleRecord } from '../roles/role.model.js';

export interface ResolvedAssignment {
  id: string;
  roleId: string;
  roleCode: string;
  roleName: string;
  scopeType: PermissionScope;
  organisationId: string | null;
  schoolId: string | null;
  branchId: string | null;
  academicYearId: string | null;
  standardIds: string[];
  classIds: string[];
  divisionIds: string[];
  studentIds: string[];
  permissions: RoleRecord['permissions'];
}

const isCurrentlyActive = (assignment: { validFrom?: Date; validUntil?: Date; isActive: boolean }): boolean => {
  const now = Date.now();
  return assignment.isActive && (!assignment.validFrom || assignment.validFrom.getTime() <= now) && (!assignment.validUntil || assignment.validUntil.getTime() >= now);
};

export const getResolvedAssignments = async (userId: Types.ObjectId | string): Promise<ResolvedAssignment[]> => {
  const records = await UserRoleAssignmentModel.find({ userId, isActive: true }).populate<{ roleId: RoleRecord }>('roleId');
  return records.filter(isCurrentlyActive).filter((item) => item.roleId && !item.roleId.isDeleted).map((item) => ({
    id: item._id.toString(), roleId: item.roleId._id.toString(), roleCode: item.roleId.code, roleName: item.roleId.name,
    scopeType: item.scopeType,
    organisationId: item.organisationId?.toString() ?? null,
    schoolId: item.schoolId?.toString() ?? null,
    branchId: item.branchId?.toString() ?? null,
    academicYearId: item.academicYearId?.toString() ?? null,
    standardIds: item.standardIds.map(String), classIds: item.classIds.map(String), divisionIds: item.divisionIds.map(String), studentIds: item.studentIds.map(String),
    permissions: item.roleId.permissions,
  }));
};

export const getPermissionGrants = async (userId: Types.ObjectId | string): Promise<PermissionGrant[]> => {
  const assignments = await getResolvedAssignments(userId);
  const grantMap = new Map<string, Set<PermissionGrant['scopes'][number]>>();
  for (const assignment of assignments) {
    for (const permission of assignment.permissions) {
      const set = grantMap.get(permission.code) ?? new Set();
      for (const scope of permission.scopes) set.add(scope);
      grantMap.set(permission.code, set);
    }
  }
  return [...grantMap.entries()].map(([code, scopes]) => ({ code, scopes: [...scopes] }));
};

export const listPermissionDefinitions = () => PermissionDefinitionModel.find().sort({ module: 1, code: 1 });
