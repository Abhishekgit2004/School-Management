import { Types, type FilterQuery } from 'mongoose';
import { ApiError } from '../../utils/apiError.js';
import { AcademicYearModel } from '../academicYears/academicYear.model.js';
import { EmployeeModel } from '../employees/employee.model.js';
import { GuardianModel } from '../guardians/guardian.model.js';
import { StudentGuardianLinkModel } from '../guardians/studentGuardianLink.model.js';
import { assertMasterAccess, buildMasterAccessFilter } from '../masterData/masterData.access.js';
import { StudentEnrollmentModel } from '../studentEnrollments/studentEnrollment.model.js';
import { UserModel } from '../users/user.model.js';
import { StudyMaterialModel, type StudyMaterialRecord } from './studyMaterial.model.js';

interface ListQuery {
  page: number;
  limit: number;
  organisationId?: string;
  schoolId?: string;
  branchId?: string;
  academicYearId?: string;
  standardId?: string;
  classId?: string;
  divisionId?: string;
  subjectId?: string;
  materialType?: string;
  status?: string;
  search?: string;
}

const employeeForUser = async (userId: string) =>
  EmployeeModel.findOne({ userId: new Types.ObjectId(userId), isDeleted: false });

const contextOf = (record: StudyMaterialRecord) => ({
  organisationId: String(record.organisationId),
  schoolId: String(record.schoolId),
  branchId: String(record.branchId),
  academicYearId: String(record.academicYearId),
  standardId: String(record.standardId),
  ...(record.classId ? { classId: String(record.classId) } : {}),
  ...(record.divisionId ? { divisionId: String(record.divisionId) } : {}),
});

const guardianAcademicEnrollments = async (userId: string, query?: ListQuery) => {
  const guardian = await GuardianModel.findOne({
    userId: new Types.ObjectId(userId),
    status: 'active',
    isDeleted: false,
  });
  if (!guardian) return [];

  const links = await StudentGuardianLinkModel.find({
    guardianId: guardian._id,
    status: 'active',
    'permissions.viewAcademics': true,
    $or: [{ endDate: { $exists: false } }, { endDate: { $gte: new Date() } }],
  }).select('studentId');
  if (!links.length) return [];

  const enrollmentFilter: Record<string, unknown> = {
    studentId: { $in: links.map((link) => link.studentId) },
    status: 'active',
    isDeleted: false,
  };
  if (query?.organisationId) enrollmentFilter.organisationId = new Types.ObjectId(query.organisationId);
  if (query?.schoolId) enrollmentFilter.schoolId = new Types.ObjectId(query.schoolId);
  if (query?.branchId) enrollmentFilter.branchId = new Types.ObjectId(query.branchId);
  if (query?.academicYearId) enrollmentFilter.academicYearId = new Types.ObjectId(query.academicYearId);
  return StudentEnrollmentModel.find(enrollmentFilter).select(
    'organisationId schoolId branchId academicYearId standardId classId divisionId studentId',
  );
};

const enrollmentMaterialClause = (enrollment: {
  organisationId: Types.ObjectId;
  schoolId: Types.ObjectId;
  branchId: Types.ObjectId;
  academicYearId: Types.ObjectId;
  standardId: Types.ObjectId;
  classId: Types.ObjectId;
  divisionId: Types.ObjectId;
}) => ({
  organisationId: enrollment.organisationId,
  schoolId: enrollment.schoolId,
  branchId: enrollment.branchId,
  academicYearId: enrollment.academicYearId,
  standardId: enrollment.standardId,
  $and: [
    { $or: [{ classId: { $exists: false } }, { classId: null }, { classId: enrollment.classId }] },
    { $or: [{ divisionId: { $exists: false } }, { divisionId: null }, { divisionId: enrollment.divisionId }] },
  ],
});

export const assertStudyMaterialAccess = async (
  userId: string,
  material: StudyMaterialRecord,
  permission = 'studyMaterial.view',
): Promise<void> => {
  const user = await UserModel.findOne({ _id: userId, isDeleted: false }).select('accountType');
  if (!user) throw new ApiError(404, 'Resource was not found');

  if (user.accountType !== 'parent') {
    await assertMasterAccess(userId, permission, contextOf(material));
    return;
  }

  if (permission !== 'studyMaterial.view' || material.status !== 'published') {
    throw new ApiError(404, 'Resource was not found');
  }

  const enrollments = await guardianAcademicEnrollments(userId);
  const accessible = enrollments.some(
    (enrollment) =>
      String(enrollment.organisationId) === String(material.organisationId) &&
      String(enrollment.schoolId) === String(material.schoolId) &&
      String(enrollment.branchId) === String(material.branchId) &&
      String(enrollment.academicYearId) === String(material.academicYearId) &&
      String(enrollment.standardId) === String(material.standardId) &&
      (!material.classId || String(enrollment.classId) === String(material.classId)) &&
      (!material.divisionId || String(enrollment.divisionId) === String(material.divisionId)),
  );
  if (!accessible) throw new ApiError(404, 'Resource was not found');
};

export const listMaterials = async (userId: string, query: ListQuery) => {
  const user = await UserModel.findOne({ _id: userId, isDeleted: false }).select('accountType');
  if (!user) throw new ApiError(401, 'Authentication is required');

  let access: FilterQuery<StudyMaterialRecord>;
  if (user.accountType === 'parent') {
    const enrollments = await guardianAcademicEnrollments(userId, query);
    if (!enrollments.length) return { items: [], total: 0, page: query.page, limit: query.limit, pages: 0 };
    access = {
      status: 'published',
      $or: enrollments.map(enrollmentMaterialClause),
    } as FilterQuery<StudyMaterialRecord>;
  } else {
    access = (await buildMasterAccessFilter(
      userId,
      'studyMaterial.view',
      query,
      { standard: 'standardId', class: 'classId', division: 'divisionId' },
      'branch',
    )) as FilterQuery<StudyMaterialRecord>;
  }

  const filters: FilterQuery<StudyMaterialRecord> = { $and: [access, { isDeleted: false }] };
  if (query.subjectId) filters.subjectId = new Types.ObjectId(query.subjectId);
  if (query.materialType) filters.materialType = query.materialType;
  if (query.status && user.accountType !== 'parent') filters.status = query.status;
  if (query.search) {
    filters.$or = [
      { title: { $regex: query.search, $options: 'i' } },
      { description: { $regex: query.search, $options: 'i' } },
    ];
  }

  const [items, total] = await Promise.all([
    StudyMaterialModel.find(filters)
      .sort({ publishedAt: -1, createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
    StudyMaterialModel.countDocuments(filters),
  ]);
  return { items, total, page: query.page, limit: query.limit, pages: Math.ceil(total / query.limit) };
};

export const createMaterial = async (userId: string, input: Record<string, unknown>) => {
  await assertMasterAccess(userId, 'studyMaterial.create', input as never);
  const year = await AcademicYearModel.findOne({
    _id: input.academicYearId,
    status: { $in: ['draft', 'active'] },
    isDeleted: false,
  });
  if (!year) throw new ApiError(409, 'Academic year is closed or read-only');
  const employee = await employeeForUser(userId);
  if (!employee) throw new ApiError(422, 'Teacher employee profile is required');
  return StudyMaterialModel.create({
    ...input,
    teacherEmployeeId: employee._id,
    createdBy: new Types.ObjectId(userId),
    isDeleted: false,
    status: 'draft',
  });
};

export const getMaterial = async (userId: string, id: string) => {
  const material = await StudyMaterialModel.findOne({ _id: id, isDeleted: false });
  if (!material) throw new ApiError(404, 'Study material was not found');
  await assertStudyMaterialAccess(userId, material);
  return material;
};

export const updateMaterial = async (
  userId: string,
  id: string,
  input: Record<string, unknown>,
) => {
  const material = await StudyMaterialModel.findOne({ _id: id, isDeleted: false });
  if (!material) throw new ApiError(404, 'Study material was not found');
  await assertStudyMaterialAccess(userId, material, 'studyMaterial.update');
  if (material.status !== 'draft') throw new ApiError(409, 'Only draft material can be edited');
  if (input.version !== undefined && material.version !== input.version) {
    throw new ApiError(409, 'Study material changed since it was loaded');
  }
  Object.assign(material, input, { updatedBy: new Types.ObjectId(userId) });
  await material.save();
  return material;
};

export const publishMaterial = async (userId: string, id: string) => {
  const material = await StudyMaterialModel.findOne({ _id: id, isDeleted: false });
  if (!material) throw new ApiError(404, 'Study material was not found');
  await assertStudyMaterialAccess(userId, material, 'studyMaterial.publish');
  if (material.status !== 'draft') throw new ApiError(409, 'Only draft material can be published');
  if (!material.attachmentFileIds.length && !material.externalLinks.length) {
    throw new ApiError(422, 'Add at least one file or external link before publishing');
  }
  material.status = 'published';
  material.publishedAt = new Date();
  material.updatedBy = new Types.ObjectId(userId);
  await material.save();
  return material;
};

export const archiveMaterial = async (userId: string, id: string) => {
  const material = await StudyMaterialModel.findOne({ _id: id, isDeleted: false });
  if (!material) throw new ApiError(404, 'Study material was not found');
  await assertStudyMaterialAccess(userId, material, 'studyMaterial.manage');
  material.status = 'archived';
  material.isDeleted = true;
  material.deletedAt = new Date();
  material.deletedBy = new Types.ObjectId(userId);
  await material.save();
  return material;
};
