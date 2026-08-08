import type { PermissionScope } from '../../enums/permission.enums.js';
import { ApiError } from '../../utils/apiError.js';
import { AcademicYearModel } from '../academicYears/academicYear.model.js';
import { ClassModel } from '../classes/class.model.js';
import { DivisionModel } from '../divisions/division.model.js';
import { PermissionDefinitionModel } from '../permissions/permission.model.js';
import { StandardModel } from '../standards/standard.model.js';
import { userRepository } from '../users/user.repository.js';
import { RoleModel, type RolePermissionRecord } from './role.model.js';
import { UserRoleAssignmentModel } from './userRoleAssignment.model.js';

const validateRolePermissions = async (
  permissions: RolePermissionRecord[],
): Promise<void> => {
  const definitions = await PermissionDefinitionModel.find({
    code: { $in: permissions.map((item) => item.code) },
  });
  const map = new Map(definitions.map((item) => [item.code, item]));

  for (const permission of permissions) {
    const definition = map.get(permission.code);
    if (!definition) {
      throw new ApiError(400, `Unknown permission: ${permission.code}`);
    }

    const invalid = permission.scopes.filter(
      (scope) => !definition.allowedScopes.includes(scope),
    );
    if (invalid.length) {
      throw new ApiError(
        400,
        `Permission ${permission.code} does not support scopes: ${invalid.join(', ')}`,
      );
    }
  }
};

export const listRoles = (tenantClauses: Record<string, unknown>[]) =>
  RoleModel.find({ isDeleted: false, $or: tenantClauses }).sort({
    isSystem: -1,
    name: 1,
  });

export const createRole = async (
  input: Record<string, unknown>,
  userId: string,
) => {
  await validateRolePermissions(input.permissions as RolePermissionRecord[]);
  return RoleModel.create({
    ...input,
    isSystem: false,
    isDeleted: false,
    createdBy: userId,
    updatedBy: userId,
  });
};

export const updateRole = async (
  roleId: string,
  input: Record<string, unknown>,
  userId: string,
) => {
  const role = await RoleModel.findOne({ _id: roleId, isDeleted: false });
  if (!role) throw new ApiError(404, 'Role was not found');
  if (role.isSystem) {
    throw new ApiError(403, 'System roles cannot be modified');
  }

  if (input.permissions) {
    await validateRolePermissions(input.permissions as RolePermissionRecord[]);
  }

  const {
    organisationId: _ignoredOrganisationId,
    schoolId: _ignoredSchoolId,
    ...safeInput
  } = input;
  Object.assign(role, safeInput, { updatedBy: userId });
  await role.save();
  return role;
};

const schoolScopes = new Set<PermissionScope>([
  'complete_school',
  'complete_branch',
  'assigned_standards',
  'assigned_classes',
  'assigned_division',
  'assigned_students',
]);

const branchScopes = new Set<PermissionScope>([
  'complete_branch',
  'assigned_standards',
  'assigned_classes',
  'assigned_division',
  'assigned_students',
]);

const academicAssignmentScopes = new Set<PermissionScope>([
  'assigned_standards',
  'assigned_classes',
  'assigned_division',
  'assigned_students',
]);

const uniqueStrings = (values: unknown): string[] => [
  ...new Set((Array.isArray(values) ? values : []).map(String)),
];

const assertAllRecordsFound = (
  requestedIds: string[],
  foundCount: number,
  resource: string,
): void => {
  if (requestedIds.length !== foundCount) {
    throw new ApiError(
      400,
      `One or more selected ${resource} records are outside the assignment scope`,
    );
  }
};

const validateAndNormaliseAcademicScope = async (
  input: Record<string, unknown>,
): Promise<Record<string, unknown>> => {
  const scopeType = input.scopeType as PermissionScope;
  const organisationId = String(input.organisationId ?? '');
  const schoolId = String(input.schoolId ?? '');
  const branchId = String(input.branchId ?? '');
  const academicYearId = input.academicYearId
    ? String(input.academicYearId)
    : '';

  if (academicAssignmentScopes.has(scopeType) && !academicYearId) {
    throw new ApiError(
      400,
      'academicYearId is required for assigned academic scopes',
    );
  }

  if (academicYearId) {
    const academicYear = await AcademicYearModel.exists({
      _id: academicYearId,
      organisationId,
      schoolId,
      branchId,
      isDeleted: false,
    });
    if (!academicYear) {
      throw new ApiError(
        400,
        'Academic year does not belong to the assignment branch',
      );
    }
  }

  const divisionIds = uniqueStrings(input.divisionIds);
  const divisions = divisionIds.length
    ? await DivisionModel.find({
        _id: { $in: divisionIds },
        organisationId,
        schoolId,
        branchId,
        academicYearId,
        isDeleted: false,
      }).select({ _id: 1, classId: 1, standardId: 1 })
    : [];
  assertAllRecordsFound(divisionIds, divisions.length, 'division');

  const classIds = new Set(uniqueStrings(input.classIds));
  for (const division of divisions) classIds.add(division.classId.toString());

  const classIdList = [...classIds];
  const classes = classIdList.length
    ? await ClassModel.find({
        _id: { $in: classIdList },
        organisationId,
        schoolId,
        branchId,
        academicYearId,
        isDeleted: false,
      }).select({ _id: 1, standardId: 1 })
    : [];
  assertAllRecordsFound(classIdList, classes.length, 'class');

  const standardIds = new Set(uniqueStrings(input.standardIds));
  for (const item of classes) standardIds.add(item.standardId.toString());
  for (const division of divisions) {
    standardIds.add(division.standardId.toString());
  }

  const standardIdList = [...standardIds];
  const standardCount = standardIdList.length
    ? await StandardModel.countDocuments({
        _id: { $in: standardIdList },
        organisationId,
        schoolId,
        branchId,
        academicYearId,
        isDeleted: false,
      })
    : 0;
  assertAllRecordsFound(standardIdList, standardCount, 'standard');

  if (scopeType === 'assigned_standards' && !standardIdList.length) {
    throw new ApiError(400, 'At least one standard is required');
  }
  if (scopeType === 'assigned_classes' && !classIdList.length) {
    throw new ApiError(400, 'At least one class is required');
  }
  if (scopeType === 'assigned_division' && !divisionIds.length) {
    throw new ApiError(400, 'At least one division is required');
  }
  if (
    scopeType === 'assigned_students' &&
    !uniqueStrings(input.studentIds).length
  ) {
    throw new ApiError(400, 'At least one student is required');
  }

  return {
    ...input,
    standardIds: standardIdList,
    classIds: classIdList,
    divisionIds,
    studentIds: uniqueStrings(input.studentIds),
  };
};

export const assignRole = async (
  input: Record<string, unknown>,
  assignedBy: string,
) => {
  const [user, role] = await Promise.all([
    userRepository.findById(input.userId as string),
    RoleModel.findOne({ _id: input.roleId, isDeleted: false }),
  ]);
  if (!user || !role) throw new ApiError(404, 'User or role was not found');

  if (!role.accountTypes.includes(user.accountType)) {
    throw new ApiError(400, 'Role cannot be assigned to this account type');
  }

  const scopeType = input.scopeType as PermissionScope;
  const organisationId = input.organisationId as string | undefined;
  const schoolId = input.schoolId as string | undefined;
  const branchId = input.branchId as string | undefined;

  if (scopeType !== 'platform' && !organisationId) {
    throw new ApiError(
      400,
      'organisationId is required for this assignment scope',
    );
  }
  if (schoolScopes.has(scopeType) && !schoolId) {
    throw new ApiError(400, 'schoolId is required for this assignment scope');
  }
  if (branchScopes.has(scopeType) && !branchId) {
    throw new ApiError(400, 'branchId is required for this assignment scope');
  }

  if (
    !role.permissions.some((permission) =>
      permission.scopes.includes(scopeType),
    )
  ) {
    throw new ApiError(
      400,
      'The role has no permission grants for the requested assignment scope',
    );
  }

  if (
    role.organisationId &&
    role.organisationId.toString() !== organisationId
  ) {
    throw new ApiError(400, 'Role belongs to a different organisation');
  }
  if (role.schoolId && role.schoolId.toString() !== schoolId) {
    throw new ApiError(400, 'Role belongs to a different school');
  }
  if (
    user.organisationId &&
    organisationId &&
    user.organisationId.toString() !== organisationId
  ) {
    throw new ApiError(400, 'User belongs to a different organisation');
  }
  if (
    schoolScopes.has(scopeType) &&
    user.schoolId &&
    user.schoolId.toString() !== schoolId
  ) {
    throw new ApiError(400, 'User belongs to a different school');
  }
  if (
    branchScopes.has(scopeType) &&
    user.branchId &&
    user.branchId.toString() !== branchId
  ) {
    throw new ApiError(400, 'User belongs to a different branch');
  }

  const normalisedInput = await validateAndNormaliseAcademicScope(input);

  return UserRoleAssignmentModel.findOneAndUpdate(
    {
      userId: normalisedInput.userId,
      roleId: normalisedInput.roleId,
      organisationId: normalisedInput.organisationId,
      schoolId: normalisedInput.schoolId,
      branchId: normalisedInput.branchId,
      scopeType: normalisedInput.scopeType,
    },
    {
      ...normalisedInput,
      isActive: true,
      createdBy: assignedBy,
      updatedBy: assignedBy,
    },
    {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    },
  );
};

export const revokeRoleAssignment = async (
  assignmentId: string,
  updatedBy: string,
) => {
  const assignment = await UserRoleAssignmentModel.findByIdAndUpdate(
    assignmentId,
    { isActive: false, updatedBy },
    { new: true },
  );
  if (!assignment) throw new ApiError(404, 'Role assignment was not found');
  return assignment;
};

export const getUserRoleAssignments = (userId: string) =>
  UserRoleAssignmentModel.find({ userId, isActive: true })
    .populate('roleId')
    .sort({ createdAt: -1 });
