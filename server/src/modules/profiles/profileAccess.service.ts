import type { FilterQuery } from 'mongoose';
import { ApiError } from '../../utils/apiError.js';
import { getResolvedAssignments, type ResolvedAssignment } from '../permissions/permission.service.js';
import type { ProfileScopeRecord } from './profile.types.js';

const permissionScopes = (assignment: ResolvedAssignment, code: string) =>
  assignment.permissions.find((item) => item.code === code)?.scopes ?? [];

const assignmentClause = (
  assignment: ResolvedAssignment,
  permissionCode: string,
  studentResource: boolean,
  authenticatedUserId: string,
): FilterQuery<ProfileScopeRecord> | null => {
  if (!permissionScopes(assignment, permissionCode).includes(assignment.scopeType)) return null;
  switch (assignment.scopeType) {
    case 'platform': return {};
    case 'all_branches': return assignment.organisationId ? { organisationId: assignment.organisationId } : null;
    case 'complete_school': return assignment.schoolId ? { schoolId: assignment.schoolId } : null;
    case 'complete_branch': return assignment.branchId ? { branchId: assignment.branchId } : null;
    case 'assigned_standards': return assignment.standardIds.length ? { currentStandardId: { $in: assignment.standardIds } } : null;
    case 'assigned_classes': return assignment.classIds.length ? { currentClassId: { $in: assignment.classIds } } : null;
    case 'assigned_division': return assignment.divisionIds.length ? { currentDivisionId: { $in: assignment.divisionIds } } : null;
    case 'assigned_students': return studentResource && assignment.studentIds.length ? { _id: { $in: assignment.studentIds } } : null;
    case 'own': return { userId: authenticatedUserId };
    default: return null;
  }
};

export const buildProfileAccessFilter = async <T extends ProfileScopeRecord>(
  userId: string,
  permissionCode: string,
  studentResource = false,
): Promise<FilterQuery<T>> => {
  const assignments = await getResolvedAssignments(userId);
  const clauses = assignments
    .map((assignment) => assignmentClause(assignment, permissionCode, studentResource, userId))
    .filter((item): item is FilterQuery<ProfileScopeRecord> => item !== null);
  if (!clauses.length) throw new ApiError(403, 'No accessible profile scope is assigned');
  if (clauses.some((clause) => Object.keys(clause).length === 0)) return {} as FilterQuery<T>;
  return { $or: clauses } as FilterQuery<T>;
};

export const assertProfileAccess = async <T extends ProfileScopeRecord>(
  userId: string,
  permissionCode: string,
  record: T,
  studentResource = false,
): Promise<void> => {
  const access = await buildProfileAccessFilter<T>(userId, permissionCode, studentResource);
  const clauses = '$or' in access ? (access.$or as FilterQuery<T>[]) : [access];
  const value = (candidate: unknown): string => candidate && typeof candidate === 'object' && 'toString' in candidate ? String(candidate) : String(candidate ?? '');
  const matches = clauses.some((clause) => Object.entries(clause).every(([field, expected]) => {
    const actual = (record as unknown as Record<string, unknown>)[field];
    if (expected && typeof expected === 'object' && '$in' in expected) {
      return (expected.$in as unknown[]).some((item) => value(item) === value(actual));
    }
    return value(expected) === value(actual);
  }));
  if (!matches) throw new ApiError(404, 'Resource was not found');
};
