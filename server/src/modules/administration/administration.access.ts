import { Types, type FilterQuery } from 'mongoose';
import { ApiError } from '../../utils/apiError.js';
import { AcademicYearModel } from '../academicYears/academicYear.model.js';
import { EmployeeModel } from '../employees/employee.model.js';
import { assertMasterAccess, buildMasterAccessFilter, contextFromRecord, type MasterContext } from '../masterData/masterData.access.js';
import { getResolvedAssignments } from '../permissions/permission.service.js';

export const oid = (value: unknown) => new Types.ObjectId(String(value));

export const assertOpenYear = async (context: MasterContext): Promise<void> => {
  if (!context.academicYearId) return;
  const item = await AcademicYearModel.findOne({
    _id: context.academicYearId,
    ...(context.organisationId ? { organisationId: context.organisationId } : {}),
    ...(context.schoolId ? { schoolId: context.schoolId } : {}),
    ...(context.branchId ? { branchId: context.branchId } : {}),
    isDeleted: false,
  });
  if (!item) throw new ApiError(404, 'Academic year was not found');
  if (['closed', 'archived'].includes(item.status)) throw new ApiError(409, 'Academic year is closed and read-only');
};

export const currentEmployee = async (userId: string) => {
  const item = await EmployeeModel.findOne({ userId: oid(userId), status: 'active', isDeleted: false });
  if (!item) throw new ApiError(404, 'Employee profile was not found');
  return item;
};

export const hasAdministrativeScope = async (userId: string, permission: string): Promise<boolean> => {
  const assignments = await getResolvedAssignments(userId);
  return assignments.some((assignment) =>
    assignment.permissions.some((grant) => grant.code === permission && grant.scopes.includes(assignment.scopeType)) &&
    ['complete_branch', 'complete_school', 'all_branches', 'platform'].includes(assignment.scopeType),
  );
};

export const employeeScopedFilter = async (
  userId: string,
  permission: string,
  query: MasterContext,
  employeeField = 'employeeId',
): Promise<FilterQuery<Record<string, unknown>>> => {
  if (await hasAdministrativeScope(userId, permission)) return buildMasterAccessFilter(userId, permission, query);
  const employee = await currentEmployee(userId);
  return {
    [employeeField]: employee._id,
    organisationId: employee.organisationId,
    schoolId: employee.schoolId,
    branchId: employee.branchId,
  };
};

export const assertEmployeeResourceAccess = async (userId: string, permission: string, record: Record<string, any>): Promise<void> => {
  if (await EmployeeModel.exists({ _id: record.employeeId, userId: oid(userId), isDeleted: false })) return;
  await assertMasterAccess(userId, permission, contextFromRecord(record));
};
