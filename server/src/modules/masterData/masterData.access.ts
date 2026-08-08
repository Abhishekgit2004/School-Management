import type { FilterQuery } from 'mongoose';
import { ApiError } from '../../utils/apiError.js';
import {
  getResolvedAssignments,
  type ResolvedAssignment,
} from '../permissions/permission.service.js';
import type {
  ScopedMasterRecord,
  ScopeFieldMap,
} from './masterData.types.js';

export type TenantLevel = 'organisation' | 'school' | 'branch';

export interface MasterContext {
  organisationId?: string;
  schoolId?: string;
  branchId?: string;
  academicYearId?: string;
  standardId?: string;
  classId?: string;
  divisionId?: string;
}

type ScopeDimension =
  | 'organisation'
  | 'school'
  | 'branch'
  | 'academicYear'
  | 'standard'
  | 'class'
  | 'division';

const contextKeys: Record<ScopeDimension, keyof MasterContext> = {
  organisation: 'organisationId',
  school: 'schoolId',
  branch: 'branchId',
  academicYear: 'academicYearId',
  standard: 'standardId',
  class: 'classId',
  division: 'divisionId',
};

const defaultDatabaseFields: Record<ScopeDimension, string> = {
  organisation: 'organisationId',
  school: 'schoolId',
  branch: 'branchId',
  academicYear: 'academicYearId',
  standard: 'standardId',
  class: 'classId',
  division: 'divisionId',
};

const databaseField = (
  dimension: ScopeDimension,
  scopeFields: ScopeFieldMap,
): string => scopeFields[dimension] ?? defaultDatabaseFields[dimension];

const permissionScopes = (assignment: ResolvedAssignment, code: string) =>
  assignment.permissions.find((item) => item.code === code)?.scopes ?? [];

const tenantMatches = (
  assignment: ResolvedAssignment,
  context: MasterContext,
): boolean => {
  if (assignment.scopeType === 'platform') return true;

  if (
    assignment.organisationId &&
    assignment.organisationId !== context.organisationId
  ) {
    return false;
  }

  if (assignment.schoolId && assignment.schoolId !== context.schoolId) {
    return false;
  }

  if (assignment.branchId && assignment.branchId !== context.branchId) {
    return false;
  }

  if (
    assignment.academicYearId &&
    context.academicYearId &&
    assignment.academicYearId !== context.academicYearId
  ) {
    return false;
  }

  return true;
};

const matchesAssignedAcademicYear = (
  assignment: ResolvedAssignment,
  context: MasterContext,
): boolean =>
  Boolean(
    context.academicYearId &&
      assignment.academicYearId === context.academicYearId,
  );

const assignmentAllowsContext = (
  assignment: ResolvedAssignment,
  permissionCode: string,
  context: MasterContext,
): boolean => {
  if (!permissionScopes(assignment, permissionCode).includes(assignment.scopeType)) {
    return false;
  }

  if (!tenantMatches(assignment, context)) return false;

  switch (assignment.scopeType) {
    case 'platform':
      return true;

    case 'all_branches':
      return Boolean(
        context.organisationId &&
          assignment.organisationId === context.organisationId,
      );

    case 'complete_school':
      return Boolean(
        context.schoolId && assignment.schoolId === context.schoolId,
      );

    case 'complete_branch':
      if (context.branchId) return assignment.branchId === context.branchId;
      if (context.schoolId) return assignment.schoolId === context.schoolId;
      return Boolean(
        context.organisationId &&
          assignment.organisationId === context.organisationId,
      );

    case 'assigned_standards':
      if (context.standardId) {
        return assignment.standardIds.includes(context.standardId);
      }
      return matchesAssignedAcademicYear(assignment, context);

    case 'assigned_classes':
      if (context.classId) return assignment.classIds.includes(context.classId);
      if (context.standardId) {
        return assignment.standardIds.includes(context.standardId);
      }
      return matchesAssignedAcademicYear(assignment, context);

    case 'assigned_division':
      if (context.divisionId) {
        return assignment.divisionIds.includes(context.divisionId);
      }
      if (context.classId) return assignment.classIds.includes(context.classId);
      if (context.standardId) {
        return assignment.standardIds.includes(context.standardId);
      }
      return matchesAssignedAcademicYear(assignment, context);

    default:
      return false;
  }
};

export const assertMasterAccess = async (
  userId: string,
  permissionCode: string,
  context: MasterContext,
): Promise<void> => {
  const assignments = await getResolvedAssignments(userId);

  if (
    !assignments.some((assignment) =>
      assignmentAllowsContext(assignment, permissionCode, context),
    )
  ) {
    // Do not reveal whether an out-of-scope resource exists.
    throw new ApiError(404, 'Resource was not found');
  }
};

const requestedDimensions = (tenantLevel: TenantLevel): ScopeDimension[] => {
  if (tenantLevel === 'organisation') return ['organisation'];
  if (tenantLevel === 'school') return ['organisation', 'school'];

  return [
    'organisation',
    'school',
    'branch',
    'academicYear',
    'standard',
    'class',
    'division',
  ];
};

const requestedTenantFilter = (
  context: MasterContext,
  tenantLevel: TenantLevel,
  scopeFields: ScopeFieldMap,
): FilterQuery<ScopedMasterRecord> => {
  const filter: Record<string, unknown> = {};

  for (const dimension of requestedDimensions(tenantLevel)) {
    const contextValue = context[contextKeys[dimension]];
    if (contextValue) {
      filter[databaseField(dimension, scopeFields)] = contextValue;
    }
  }

  return filter as FilterQuery<ScopedMasterRecord>;
};

const scopedClause = (
  requested: FilterQuery<ScopedMasterRecord>,
  field: string,
  value: string | string[],
): FilterQuery<ScopedMasterRecord> => ({
  ...requested,
  [field]: Array.isArray(value) ? { $in: value } : value,
});

const assignedResourceClause = (
  assignment: ResolvedAssignment,
  requested: FilterQuery<ScopedMasterRecord>,
  scopeFields: ScopeFieldMap,
): FilterQuery<ScopedMasterRecord> | null => {
  const academicYearClause = () =>
    assignment.academicYearId
      ? scopedClause(
          requested,
          databaseField('academicYear', scopeFields),
          assignment.academicYearId,
        )
      : null;

  const branchClause = () =>
    assignment.branchId
      ? scopedClause(
          requested,
          databaseField('branch', scopeFields),
          assignment.branchId,
        )
      : null;

  if (assignment.scopeType === 'assigned_standards') {
    if (assignment.standardIds.length && scopeFields.standard) {
      return scopedClause(
        requested,
        scopeFields.standard,
        assignment.standardIds,
      );
    }
    return academicYearClause() ?? branchClause();
  }

  if (assignment.scopeType === 'assigned_classes') {
    if (assignment.classIds.length && scopeFields.class) {
      return scopedClause(requested, scopeFields.class, assignment.classIds);
    }
    if (assignment.standardIds.length && scopeFields.standard) {
      return scopedClause(
        requested,
        scopeFields.standard,
        assignment.standardIds,
      );
    }
    return academicYearClause() ?? branchClause();
  }

  if (assignment.scopeType === 'assigned_division') {
    if (assignment.divisionIds.length && scopeFields.division) {
      return scopedClause(
        requested,
        scopeFields.division,
        assignment.divisionIds,
      );
    }
    if (assignment.classIds.length && scopeFields.class) {
      return scopedClause(requested, scopeFields.class, assignment.classIds);
    }
    if (assignment.standardIds.length && scopeFields.standard) {
      return scopedClause(
        requested,
        scopeFields.standard,
        assignment.standardIds,
      );
    }
    return academicYearClause() ?? branchClause();
  }

  return null;
};

export const buildMasterAccessFilter = async (
  userId: string,
  permissionCode: string,
  context: MasterContext,
  scopeFields: ScopeFieldMap = {},
  tenantLevel: TenantLevel = 'branch',
): Promise<FilterQuery<ScopedMasterRecord>> => {
  const assignments = await getResolvedAssignments(userId);
  const clauses: FilterQuery<ScopedMasterRecord>[] = [];

  for (const assignment of assignments) {
    if (!permissionScopes(assignment, permissionCode).includes(assignment.scopeType)) {
      continue;
    }

    const requested = requestedTenantFilter(context, tenantLevel, scopeFields);

    if (assignment.scopeType === 'platform') {
      clauses.push(requested);
      continue;
    }

    if (assignment.scopeType === 'all_branches' && assignment.organisationId) {
      clauses.push(
        scopedClause(
          requested,
          databaseField('organisation', scopeFields),
          assignment.organisationId,
        ),
      );
      continue;
    }

    if (assignment.scopeType === 'complete_school' && assignment.schoolId) {
      clauses.push(
        scopedClause(
          requested,
          databaseField('school', scopeFields),
          assignment.schoolId,
        ),
      );
      continue;
    }

    if (assignment.scopeType === 'complete_branch') {
      if (tenantLevel === 'organisation' && assignment.organisationId) {
        clauses.push(
          scopedClause(
            requested,
            databaseField('organisation', scopeFields),
            assignment.organisationId,
          ),
        );
      } else if (tenantLevel === 'school' && assignment.schoolId) {
        clauses.push(
          scopedClause(
            requested,
            databaseField('school', scopeFields),
            assignment.schoolId,
          ),
        );
      } else if (assignment.branchId) {
        clauses.push(
          scopedClause(
            requested,
            databaseField('branch', scopeFields),
            assignment.branchId,
          ),
        );
      }
      continue;
    }

    const assignedClause = assignedResourceClause(
      assignment,
      requested,
      scopeFields,
    );
    if (assignedClause) clauses.push(assignedClause);
  }

  if (!clauses.length) {
    throw new ApiError(403, 'No accessible scope is assigned for this module');
  }

  return clauses.length === 1 ? clauses[0]! : { $or: clauses };
};

export const contextFromRecord = (
  record: ScopedMasterRecord,
): MasterContext => ({
  ...(record.organisationId
    ? { organisationId: record.organisationId.toString() }
    : {}),
  ...(record.schoolId ? { schoolId: record.schoolId.toString() } : {}),
  ...(record.branchId ? { branchId: record.branchId.toString() } : {}),
  ...(record.academicYearId
    ? { academicYearId: record.academicYearId.toString() }
    : {}),
  ...(record.standardId ? { standardId: record.standardId.toString() } : {}),
  ...(record.classId ? { classId: record.classId.toString() } : {}),
  ...(record.divisionId ? { divisionId: record.divisionId.toString() } : {}),
});
