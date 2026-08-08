import { Types, type FilterQuery } from 'mongoose';
import { ApiError } from '../../utils/apiError.js';
import { AcademicYearModel } from '../academicYears/academicYear.model.js';
import { EmployeeModel } from '../employees/employee.model.js';
import { GuardianModel } from '../guardians/guardian.model.js';
import { StudentGuardianLinkModel } from '../guardians/studentGuardianLink.model.js';
import { assertMasterAccess, buildMasterAccessFilter } from '../masterData/masterData.access.js';
import { enqueueOutboxEvent } from '../outboxEvents/outboxEvent.service.js';
import { assertProfileAccess } from '../profiles/profileAccess.service.js';
import { StudentEnrollmentModel } from '../studentEnrollments/studentEnrollment.model.js';
import { StudentModel } from '../students/student.model.js';
import { TeacherAssignmentModel } from '../teacherAssignments/teacherAssignment.model.js';
import { UserModel } from '../users/user.model.js';
import {
  HomeworkModel,
  HomeworkStudentStatusModel,
  type HomeworkRecord,
  type HomeworkStudentStatusRecord,
} from './homework.model.js';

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
  teacherEmployeeId?: string;
  studentId?: string;
  type?: string;
  status?: string;
  fromDate?: Date;
  toDate?: Date;
  search?: string;
}

const employeeForUser = async (userId: string) =>
  EmployeeModel.findOne({ userId: new Types.ObjectId(userId), isDeleted: false });

const assertEditableYear = async (id: Types.ObjectId) => {
  const year = await AcademicYearModel.findOne({
    _id: id,
    status: { $in: ['draft', 'active'] },
    isDeleted: false,
  });
  if (!year) throw new ApiError(409, 'Academic year is closed or read-only');
};

const contextOf = (record: HomeworkRecord) => ({
  organisationId: String(record.organisationId),
  schoolId: String(record.schoolId),
  branchId: String(record.branchId),
  academicYearId: String(record.academicYearId),
  standardId: String(record.standardId),
  classId: String(record.classId),
  divisionId: String(record.divisionId),
});

const guardianForUser = async (userId: string) =>
  GuardianModel.findOne({
    userId: new Types.ObjectId(userId),
    status: 'active',
    isDeleted: false,
  });

const mappedAcademicStudentIds = async (userId: string): Promise<Types.ObjectId[]> => {
  const guardian = await guardianForUser(userId);
  if (!guardian) return [];
  const links = await StudentGuardianLinkModel.find({
    guardianId: guardian._id,
    status: 'active',
    'permissions.viewAcademics': true,
    $or: [{ endDate: { $exists: false } }, { endDate: { $gte: new Date() } }],
  }).select('studentId');
  return links.map((link) => link.studentId);
};

const parentHomeworkFilter = async (
  userId: string,
  query: ListQuery,
): Promise<FilterQuery<HomeworkRecord> | null> => {
  const studentIds = await mappedAcademicStudentIds(userId);
  if (!studentIds.length) return null;

  if (query.studentId && !studentIds.some((id) => String(id) === query.studentId)) {
    throw new ApiError(404, 'Student was not found');
  }

  const enrollmentFilter: Record<string, unknown> = {
    studentId: query.studentId ? new Types.ObjectId(query.studentId) : { $in: studentIds },
    status: 'active',
    isDeleted: false,
  };
  if (query.academicYearId) enrollmentFilter.academicYearId = new Types.ObjectId(query.academicYearId);
  if (query.branchId) enrollmentFilter.branchId = new Types.ObjectId(query.branchId);

  const enrollments = await StudentEnrollmentModel.find(enrollmentFilter).select(
    'organisationId schoolId branchId academicYearId standardId classId divisionId studentId',
  );
  if (!enrollments.length) return null;

  return {
    status: { $in: ['published', 'closed'] },
    $or: enrollments.map((enrollment) => ({
      organisationId: enrollment.organisationId,
      schoolId: enrollment.schoolId,
      branchId: enrollment.branchId,
      academicYearId: enrollment.academicYearId,
      standardId: enrollment.standardId,
      classId: enrollment.classId,
      divisionId: enrollment.divisionId,
    })),
  };
};

export const assertHomeworkAccess = async (
  userId: string,
  homework: HomeworkRecord,
  permission = 'homework.view',
): Promise<void> => {
  const user = await UserModel.findOne({ _id: userId, isDeleted: false }).select('accountType');
  if (!user) throw new ApiError(404, 'Resource was not found');

  if (user.accountType !== 'parent') {
    await assertMasterAccess(userId, permission, contextOf(homework));
    return;
  }

  if (permission !== 'homework.view' || !['published', 'closed'].includes(homework.status)) {
    throw new ApiError(404, 'Resource was not found');
  }

  const studentIds = await mappedAcademicStudentIds(userId);
  if (!studentIds.length) throw new ApiError(404, 'Resource was not found');

  const enrollment = await StudentEnrollmentModel.exists({
    studentId: { $in: studentIds },
    organisationId: homework.organisationId,
    schoolId: homework.schoolId,
    branchId: homework.branchId,
    academicYearId: homework.academicYearId,
    standardId: homework.standardId,
    classId: homework.classId,
    divisionId: homework.divisionId,
    status: 'active',
    isDeleted: false,
  });
  if (!enrollment) throw new ApiError(404, 'Resource was not found');
};

const validateAssignment = async (
  userId: string,
  input: Record<string, unknown>,
  existing?: HomeworkRecord,
) => {
  const assignmentId = input.teacherAssignmentId ?? existing?.teacherAssignmentId;
  const assignment = assignmentId
    ? await TeacherAssignmentModel.findOne({ _id: assignmentId, isDeleted: false, status: 'active' })
    : null;
  const employee = await employeeForUser(userId);
  const teacherEmployeeId = assignment?.teacherEmployeeId ?? employee?._id ?? existing?.teacherEmployeeId;
  if (!teacherEmployeeId) throw new ApiError(422, 'Teacher assignment is required');

  const ids = {
    organisationId: String(input.organisationId ?? existing?.organisationId),
    schoolId: String(input.schoolId ?? existing?.schoolId),
    branchId: String(input.branchId ?? existing?.branchId),
    academicYearId: String(input.academicYearId ?? existing?.academicYearId),
    standardId: String(input.standardId ?? existing?.standardId),
    classId: String(input.classId ?? existing?.classId),
    divisionId: String(input.divisionId ?? existing?.divisionId),
    subjectId: String(input.subjectId ?? existing?.subjectId),
  };

  await assertMasterAccess(userId, existing ? 'homework.update' : 'homework.create', ids);

  if (assignment) {
    const actual = [
      assignment.organisationId,
      assignment.schoolId,
      assignment.branchId,
      assignment.academicYearId,
      assignment.standardId,
      assignment.classId,
      assignment.divisionId,
      assignment.subjectId,
    ].map(String);
    const expected = [
      ids.organisationId,
      ids.schoolId,
      ids.branchId,
      ids.academicYearId,
      ids.standardId,
      ids.classId,
      ids.divisionId,
      ids.subjectId,
    ];
    if (actual.some((value, index) => value !== expected[index])) {
      throw new ApiError(422, 'Teacher assignment does not match homework context');
    }
  }

  if (employee && String(employee._id) !== String(teacherEmployeeId)) {
    try {
      await assertMasterAccess(userId, 'homework.manage', ids);
    } catch {
      throw new ApiError(
        403,
        'Only the assigned teacher or an academic administrator can manage this homework',
      );
    }
  }

  return { teacherEmployeeId: new Types.ObjectId(String(teacherEmployeeId)) };
};

export const listHomework = async (userId: string, query: ListQuery) => {
  const user = await UserModel.findOne({ _id: userId, isDeleted: false }).select('accountType');
  if (!user) throw new ApiError(401, 'Authentication is required');

  let access: FilterQuery<HomeworkRecord>;
  if (user.accountType === 'parent') {
    const parentAccess = await parentHomeworkFilter(userId, query);
    if (!parentAccess) return { items: [], total: 0, page: query.page, limit: query.limit, pages: 0 };
    access = parentAccess;
  } else {
    access = (await buildMasterAccessFilter(
      userId,
      'homework.view',
      query,
      { standard: 'standardId', class: 'classId', division: 'divisionId' },
      'branch',
    )) as FilterQuery<HomeworkRecord>;
  }

  const filters: FilterQuery<HomeworkRecord> = { $and: [access, { isDeleted: false }] };
  if (query.subjectId) filters.subjectId = new Types.ObjectId(query.subjectId);
  if (query.teacherEmployeeId) filters.teacherEmployeeId = new Types.ObjectId(query.teacherEmployeeId);
  if (query.type) filters.type = query.type;
  if (query.status && user.accountType !== 'parent') filters.status = query.status;
  if (query.fromDate || query.toDate) {
    filters.assignedDate = {
      ...(query.fromDate ? { $gte: query.fromDate } : {}),
      ...(query.toDate ? { $lte: query.toDate } : {}),
    };
  }
  if (query.search) {
    filters.$or = [
      { title: { $regex: query.search, $options: 'i' } },
      { instructions: { $regex: query.search, $options: 'i' } },
    ];
  }

  if (query.studentId && user.accountType !== 'parent') {
    const student = await StudentModel.findOne({ _id: query.studentId, isDeleted: false });
    if (!student) return { items: [], total: 0, page: query.page, limit: query.limit, pages: 0 };
    await assertProfileAccess(userId, 'homework.view', student, true);
    const enrollment = await StudentEnrollmentModel.findOne({
      studentId: query.studentId,
      ...(query.academicYearId ? { academicYearId: query.academicYearId } : {}),
      status: 'active',
      isDeleted: false,
    });
    if (!enrollment) return { items: [], total: 0, page: query.page, limit: query.limit, pages: 0 };
    filters.divisionId = enrollment.divisionId;
    filters.status = { $in: ['published', 'closed'] };
  }

  const [items, total] = await Promise.all([
    HomeworkModel.find(filters)
      .sort({ assignedDate: -1, createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
    HomeworkModel.countDocuments(filters),
  ]);
  return { items, total, page: query.page, limit: query.limit, pages: Math.ceil(total / query.limit) };
};

export const getHomework = async (userId: string, id: string) => {
  const homework = await HomeworkModel.findOne({ _id: id, isDeleted: false });
  if (!homework) throw new ApiError(404, 'Homework was not found');
  await assertHomeworkAccess(userId, homework);
  return homework;
};

export const createHomework = async (userId: string, input: Record<string, unknown>) => {
  const { teacherEmployeeId } = await validateAssignment(userId, input);
  await assertEditableYear(new Types.ObjectId(String(input.academicYearId)));
  return HomeworkModel.create({
    ...input,
    teacherEmployeeId,
    createdBy: new Types.ObjectId(userId),
    isDeleted: false,
    status: 'draft',
  });
};

export const updateHomework = async (
  userId: string,
  id: string,
  input: Record<string, unknown>,
) => {
  const homework = await HomeworkModel.findOne({ _id: id, isDeleted: false });
  if (!homework) throw new ApiError(404, 'Homework was not found');
  if (homework.status !== 'draft') throw new ApiError(409, 'Only draft homework can be edited');
  await assertEditableYear(homework.academicYearId);
  await validateAssignment(userId, input, homework);
  if (input.version !== undefined && homework.version !== input.version) {
    throw new ApiError(409, 'Homework changed since it was loaded');
  }
  Object.assign(homework, input, { updatedBy: new Types.ObjectId(userId) });
  await homework.save();
  return homework;
};

export const publishHomework = async (userId: string, id: string) => {
  const homework = await HomeworkModel.findOne({ _id: id, isDeleted: false });
  if (!homework) throw new ApiError(404, 'Homework was not found');
  await assertMasterAccess(userId, 'homework.publish', contextOf(homework));
  await assertEditableYear(homework.academicYearId);
  if (homework.status !== 'draft') throw new ApiError(409, 'Only draft homework can be published');

  const enrollments = await StudentEnrollmentModel.find({
    academicYearId: homework.academicYearId,
    divisionId: homework.divisionId,
    status: 'active',
    isDeleted: false,
  });
  if (!enrollments.length) throw new ApiError(422, 'No active students are enrolled in this division');

  homework.status = 'published';
  homework.publishedAt = new Date();
  homework.updatedBy = new Types.ObjectId(userId);
  await homework.save();

  await HomeworkStudentStatusModel.bulkWrite(
    enrollments.map((enrollment) => ({
      updateOne: {
        filter: { homeworkId: homework._id, studentId: enrollment.studentId },
        update: {
          $setOnInsert: {
            organisationId: homework.organisationId,
            schoolId: homework.schoolId,
            branchId: homework.branchId,
            academicYearId: homework.academicYearId,
            homeworkId: homework._id,
            studentId: enrollment.studentId,
            enrollmentId: enrollment._id,
            status: 'pending',
          },
        },
        upsert: true,
      },
    })),
  );

  if (homework.notifyParents) {
    await enqueueOutboxEvent({
      organisationId: homework.organisationId,
      schoolId: homework.schoolId,
      branchId: homework.branchId,
      academicYearId: homework.academicYearId,
      eventType: 'homework.published',
      aggregateType: 'homework',
      aggregateId: homework._id,
      payload: {
        homeworkId: String(homework._id),
        divisionId: String(homework.divisionId),
        studentIds: enrollments.map((enrollment) => String(enrollment.studentId)),
        title: homework.title,
        ...(homework.dueDate ? { dueDate: homework.dueDate.toISOString() } : {}),
      },
    });
  }
  return homework;
};

export const closeHomework = async (userId: string, id: string) => {
  const homework = await HomeworkModel.findOne({ _id: id, isDeleted: false });
  if (!homework) throw new ApiError(404, 'Homework was not found');
  await assertMasterAccess(userId, 'homework.publish', contextOf(homework));
  if (homework.status !== 'published') throw new ApiError(409, 'Only published homework can be closed');
  homework.status = 'closed';
  homework.closedAt = new Date();
  homework.updatedBy = new Types.ObjectId(userId);
  await homework.save();
  return homework;
};

export const archiveHomework = async (userId: string, id: string) => {
  const homework = await HomeworkModel.findOne({ _id: id, isDeleted: false });
  if (!homework) throw new ApiError(404, 'Homework was not found');
  await assertMasterAccess(userId, 'homework.manage', contextOf(homework));
  if (homework.status === 'published') throw new ApiError(409, 'Close published homework before archiving');
  homework.status = 'archived';
  homework.isDeleted = true;
  homework.deletedAt = new Date();
  homework.deletedBy = new Types.ObjectId(userId);
  await homework.save();
  return homework;
};

export const getHomeworkStatuses = async (userId: string, id: string) => {
  const homework = await getHomework(userId, id);
  const user = await UserModel.findOne({ _id: userId, status: 'active', isDeleted: false }).select('accountType');
  if (!user) throw new ApiError(401, 'Authentication is required');

  const filters: FilterQuery<HomeworkStudentStatusRecord> = {
    homeworkId: homework._id,
  };
  if (user.accountType === 'parent') {
    const studentIds = await mappedAcademicStudentIds(userId);
    filters.studentId = { $in: studentIds };
  }
  return HomeworkStudentStatusModel.find(filters).sort({ status: 1, studentId: 1 });
};

export const bulkUpdateHomeworkStatuses = async (
  userId: string,
  id: string,
  entries: Array<{ studentId: string; status: string; submittedAt?: Date; teacherRemarks?: string }>,
) => {
  const homework = await HomeworkModel.findOne({ _id: id, isDeleted: false });
  if (!homework) throw new ApiError(404, 'Homework was not found');
  await assertMasterAccess(userId, 'homework.status.manage', contextOf(homework));
  if (!['published', 'closed'].includes(homework.status)) throw new ApiError(409, 'Homework must be published');

  const studentIds = entries.map((entry) => new Types.ObjectId(entry.studentId));
  const validCount = await HomeworkStudentStatusModel.countDocuments({
    homeworkId: homework._id,
    studentId: { $in: studentIds },
  });
  if (validCount !== entries.length) throw new ApiError(422, 'One or more students are not assigned this homework');

  await Promise.all(
    entries.map((entry) =>
      HomeworkStudentStatusModel.updateOne(
        { homeworkId: homework._id, studentId: entry.studentId },
        {
          $set: {
            status: entry.status,
            ...(entry.submittedAt ? { submittedAt: entry.submittedAt } : {}),
            ...(entry.teacherRemarks !== undefined ? { teacherRemarks: entry.teacherRemarks } : {}),
            updatedBy: new Types.ObjectId(userId),
          },
        },
      ),
    ),
  );
  return getHomeworkStatuses(userId, id);
};

export const getStudentHomework = async (userId: string, studentId: string, query: ListQuery) => {
  const result = await listHomework(userId, { ...query, studentId });
  const statuses = await HomeworkStudentStatusModel.find({
    studentId,
    homeworkId: { $in: result.items.map((item) => item._id) },
  });
  const statusMap = new Map(statuses.map((status) => [String(status.homeworkId), status]));
  return {
    ...result,
    items: result.items.map((homework) => ({
      homework,
      status: statusMap.get(String(homework._id)) ?? null,
    })),
  };
};
