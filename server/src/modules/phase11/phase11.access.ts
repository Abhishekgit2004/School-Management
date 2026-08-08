import type { FilterQuery } from 'mongoose';
import { ApiError } from '../../utils/apiError.js';
import { getResolvedAssignments } from '../permissions/permission.service.js';

export interface ActivityContext {
  organisationId?: string;
  schoolId?: string;
  branchId?: string;
  academicYearId?: string;
  standardId?: string;
  classId?: string;
  divisionId?: string;
  studentId?: string;
}

const permissionScopes = (assignment: Awaited<ReturnType<typeof getResolvedAssignments>>[number], code: string) =>
  assignment.permissions.find((item) => item.code === code)?.scopes ?? [];

const requested = (context: ActivityContext): Record<string, unknown> => ({
  ...(context.organisationId ? { organisationId: context.organisationId } : {}),
  ...(context.schoolId ? { schoolId: context.schoolId } : {}),
  ...(context.branchId ? { branchId: context.branchId } : {}),
  ...(context.academicYearId ? { academicYearId: context.academicYearId } : {}),
  ...(context.standardId ? { standardId: context.standardId } : {}),
  ...(context.classId ? { classId: context.classId } : {}),
  ...(context.divisionId ? { divisionId: context.divisionId } : {}),
  ...(context.studentId ? { studentId: context.studentId } : {}),
});

export const buildActivityAccessFilter = async <T>(
  userId: string,
  permissionCode: string,
  context: ActivityContext,
): Promise<FilterQuery<T>> => {
  const assignments = await getResolvedAssignments(userId);
  const clauses: Record<string, unknown>[] = [];
  const base = requested(context);

  for (const assignment of assignments) {
    if (!permissionScopes(assignment, permissionCode).includes(assignment.scopeType)) continue;
    if (assignment.scopeType === 'platform') clauses.push(base);
    else if (assignment.scopeType === 'all_branches' && assignment.organisationId) clauses.push({ ...base, organisationId: assignment.organisationId });
    else if (assignment.scopeType === 'complete_school' && assignment.schoolId) clauses.push({ ...base, schoolId: assignment.schoolId });
    else if (assignment.scopeType === 'complete_branch' && assignment.branchId) clauses.push({ ...base, branchId: assignment.branchId });
    else if (assignment.scopeType === 'assigned_standards' && assignment.standardIds.length) clauses.push({ ...base, standardId: { $in: assignment.standardIds } });
    else if (assignment.scopeType === 'assigned_classes' && assignment.classIds.length) clauses.push({ ...base, classId: { $in: assignment.classIds } });
    else if (assignment.scopeType === 'assigned_division' && assignment.divisionIds.length) clauses.push({ ...base, divisionId: { $in: assignment.divisionIds } });
    else if (assignment.scopeType === 'assigned_students' && assignment.studentIds.length) clauses.push({ ...base, studentId: { $in: assignment.studentIds } });
    else if (assignment.scopeType === 'own') clauses.push({ ...base, createdBy: userId });
  }

  if (!clauses.length) throw new ApiError(403, 'No accessible scope is assigned for this module');
  return (clauses.length === 1 ? clauses[0] : { $or: clauses }) as FilterQuery<T>;
};

export const assertActivityAccess = async (
  userId: string,
  permissionCode: string,
  record: ActivityContext,
): Promise<void> => {
  const filter = await buildActivityAccessFilter<Record<string, unknown>>(userId, permissionCode, record);
  const clauses = '$or' in filter ? (filter.$or as Record<string, unknown>[]) : [filter as Record<string, unknown>];
  const value = (item: unknown) => String(item ?? '');
  const matches = clauses.some((clause) => Object.entries(clause).every(([field, expected]) => {
    const actual = (record as Record<string, unknown>)[field];
    if (expected && typeof expected === 'object' && '$in' in expected) {
      return (expected.$in as unknown[]).some((candidate) => value(candidate) === value(actual));
    }
    return value(expected) === value(actual);
  }));
  if (!matches) throw new ApiError(404, 'Resource was not found');
};

export const assignedStudentIdsForPermission = async (
  userId: string,
  permissionCode: string,
): Promise<string[]> => {
  const assignments = await getResolvedAssignments(userId);
  return [...new Set(assignments
    .filter((assignment) => assignment.scopeType === 'assigned_students' && permissionScopes(assignment, permissionCode).includes('assigned_students'))
    .flatMap((assignment) => assignment.studentIds))];
};

export const hasAssignedStudentScope = async (
  userId: string,
  permissionCode: string,
): Promise<boolean> => (await assignedStudentIdsForPermission(userId, permissionCode)).length > 0;
