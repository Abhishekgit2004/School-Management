import mongoose, { Types, type FilterQuery } from 'mongoose';
import { ApiError } from '../../utils/apiError.js';
import { EmployeeModel } from '../employees/employee.model.js';
import { LectureInstanceModel } from '../lectureInstances/lectureInstance.model.js';
import { assertMasterAccess, buildMasterAccessFilter } from '../masterData/masterData.access.js';
import { enqueueOutboxEvent } from '../outboxEvents/outboxEvent.service.js';
import { TeacherAssignmentModel } from '../teacherAssignments/teacherAssignment.model.js';
import { SubstitutionModel, type SubstitutionRecord } from './substitution.model.js';
interface Query {
    page: number;
    limit: number;
    organisationId?: string;
    schoolId?: string;
    branchId?: string;
    academicYearId?: string;
    standardId?: string;
    classId?: string;
    divisionId?: string;
    teacherEmployeeId?: string;
    fromDate?: Date;
    toDate?: Date;
    status?: string;
}
const context = (x: {
    organisationId: unknown;
    schoolId: unknown;
    branchId: unknown;
    academicYearId: unknown;
    standardId: unknown;
    classId: unknown;
    divisionId: unknown;
}) => ({ organisationId: String(x.organisationId), schoolId: String(x.schoolId), branchId: String(x.branchId), academicYearId: String(x.academicYearId), standardId: String(x.standardId), classId: String(x.classId), divisionId: String(x.divisionId) });
export const listSubstitutions = async (userId: string, q: Query) => { const access = await buildMasterAccessFilter(userId, 'substitution.view', q, {}, 'branch'); const f: FilterQuery<SubstitutionRecord> = { $and: [access as FilterQuery<SubstitutionRecord>] }; if (q.status)
    f.status = q.status as never; if (q.teacherEmployeeId)
    f.$or = [{ originalTeacherEmployeeId: new Types.ObjectId(q.teacherEmployeeId) }, { substituteTeacherEmployeeId: new Types.ObjectId(q.teacherEmployeeId) }]; if (q.fromDate || q.toDate)
    f.date = { ...(q.fromDate ? { $gte: q.fromDate } : {}), ...(q.toDate ? { $lte: q.toDate } : {}) }; const [items, total] = await Promise.all([SubstitutionModel.find(f).populate('originalTeacherEmployeeId substituteTeacherEmployeeId', 'displayName employeeId').sort({ date: -1, assignedAt: -1 }).skip((q.page - 1) * q.limit).limit(q.limit), SubstitutionModel.countDocuments(f)]); return { items, total, page: q.page, limit: q.limit, pages: Math.ceil(total / q.limit) }; };
export const availableSubstitutes = async (userId: string, lectureId: string) => { const lecture = await LectureInstanceModel.findOne({ _id: lectureId, isDeleted: false }); if (!lecture)
    throw new ApiError(404, 'Lecture instance was not found'); await assertMasterAccess(userId, 'substitution.view', context(lecture)); if (['cancelled', 'conducted', 'missed'].includes(lecture.status))
    throw new ApiError(409, 'Substitute cannot be assigned to a finalised lecture'); const busy = await LectureInstanceModel.distinct('scheduledTeacherEmployeeId', { branchId: lecture.branchId, academicYearId: lecture.academicYearId, date: lecture.date, lecturePeriodId: lecture.lecturePeriodId, isDeleted: false, status: { $nin: ['cancelled', 'missed'] } }); const actual = await LectureInstanceModel.distinct('actualTeacherEmployeeId', { branchId: lecture.branchId, academicYearId: lecture.academicYearId, date: lecture.date, lecturePeriodId: lecture.lecturePeriodId, isDeleted: false, status: { $nin: ['cancelled', 'missed'] }, actualTeacherEmployeeId: { $exists: true } }); const excluded = [...busy, ...actual, lecture.scheduledTeacherEmployeeId]; const teachers = await EmployeeModel.find({ branchId: lecture.branchId, employeeType: 'teacher', status: 'active', isDeleted: false, _id: { $nin: excluded } }).select('displayName employeeId department'); const matches = await TeacherAssignmentModel.find({ branchId: lecture.branchId, academicYearId: lecture.academicYearId, teacherEmployeeId: { $in: teachers.map(x => x._id) }, subjectId: lecture.subjectId, status: 'active', isDeleted: false }); const matchIds = new Set(matches.map(x => String(x.teacherEmployeeId))); return teachers.map(x => ({ teacher: x, subjectMatch: matchIds.has(String(x._id)) })).sort((a, b) => Number(b.subjectMatch) - Number(a.subjectMatch) || a.teacher.displayName.localeCompare(b.teacher.displayName)); };
export const assignSubstitute = async (userId: string, input: Record<string, any>) => { const lecture = await LectureInstanceModel.findOne({ _id: input.lectureInstanceId, isDeleted: false }); if (!lecture)
    throw new ApiError(404, 'Lecture instance was not found'); await assertMasterAccess(userId, 'substitution.assign', context(lecture)); if (['cancelled', 'conducted', 'missed'].includes(lecture.status))
    throw new ApiError(409, 'Substitute cannot be assigned to a finalised lecture'); if (await SubstitutionModel.exists({ lectureInstanceId: lecture._id, status: 'assigned' }))
    throw new ApiError(409, 'A substitute is already assigned to this lecture'); if (String(lecture.scheduledTeacherEmployeeId) === input.substituteTeacherEmployeeId)
    throw new ApiError(422, 'Original teacher cannot be assigned as substitute'); const available = await availableSubstitutes(userId, String(lecture._id)); const candidate = available.find(x => String(x.teacher._id) === input.substituteTeacherEmployeeId); if (!candidate)
    throw new ApiError(409, 'Selected teacher is not available in this period'); const dbSession = await mongoose.startSession(); try {
    return await dbSession.withTransaction(async () => { const [created] = await SubstitutionModel.create([{ organisationId: lecture.organisationId, schoolId: lecture.schoolId, branchId: lecture.branchId, academicYearId: lecture.academicYearId, lectureInstanceId: lecture._id, date: lecture.date, standardId: lecture.standardId, classId: lecture.classId, divisionId: lecture.divisionId, subjectId: lecture.subjectId, lecturePeriodId: lecture.lecturePeriodId, originalTeacherEmployeeId: lecture.scheduledTeacherEmployeeId, substituteTeacherEmployeeId: candidate.teacher._id, subjectMatch: candidate.subjectMatch, reason: input.reason, remarks: input.remarks, status: 'assigned', assignedBy: new Types.ObjectId(userId), assignedAt: new Date() }], { session: dbSession }); lecture.set({ actualTeacherEmployeeId: candidate.teacher._id, status: 'substituted', updatedBy: new Types.ObjectId(userId) }); await lecture.save({ session: dbSession }); await enqueueOutboxEvent({ organisationId: lecture.organisationId, schoolId: lecture.schoolId, branchId: lecture.branchId, academicYearId: lecture.academicYearId, eventType: 'substitution.assigned', aggregateType: 'substitution', aggregateId: created._id, payload: { lectureInstanceId: String(lecture._id), substituteTeacherEmployeeId: String(candidate.teacher._id), date: lecture.date.toISOString() } }, dbSession); return created; });
}
catch (error: any) {
    if (error?.code === 11000)
        throw new ApiError(409, 'A substitute is already assigned to this lecture');
    throw error;
}
finally {
    await dbSession.endSession();
} };
export const updateSubstitution = async (userId: string, id: string, input: Record<string, any>) => { const item = await SubstitutionModel.findById(id); if (!item)
    throw new ApiError(404, 'Substitution was not found'); const employee = await EmployeeModel.findOne({ userId: new Types.ObjectId(userId), _id: item.substituteTeacherEmployeeId, isDeleted: false }); if (!employee)
    await assertMasterAccess(userId, 'substitution.assign', context(item)); if (item.status !== 'assigned')
    throw new ApiError(409, 'Only assigned substitutions can be finalised'); if (input.version !== undefined && item.version !== input.version)
    throw new ApiError(409, 'Substitution was updated by another user'); const lecture = await LectureInstanceModel.findById(item.lectureInstanceId); if (!lecture)
    throw new ApiError(404, 'Lecture instance was not found'); const dbSession = await mongoose.startSession(); try {
    await dbSession.withTransaction(async () => { item.set({ status: input.status, remarks: input.remarks, completedAt: new Date() }); await item.save({ session: dbSession }); if (input.status === 'conducted')
        lecture.set({ status: 'conducted', actualTeacherEmployeeId: item.substituteTeacherEmployeeId, updatedBy: new Types.ObjectId(userId) });
    else if (input.status === 'not_conducted')
        lecture.set({ status: 'missed', actualTeacherEmployeeId: item.substituteTeacherEmployeeId, remarks: input.remarks, updatedBy: new Types.ObjectId(userId) });
    else
        lecture.set({ status: 'scheduled', actualTeacherEmployeeId: undefined, updatedBy: new Types.ObjectId(userId) }); await lecture.save({ session: dbSession }); await enqueueOutboxEvent({ organisationId: item.organisationId, schoolId: item.schoolId, branchId: item.branchId, academicYearId: item.academicYearId, eventType: `substitution.${item.status}`, aggregateType: 'substitution', aggregateId: item._id, payload: { lectureInstanceId: String(item.lectureInstanceId), status: item.status } }, dbSession); });
}
finally {
    await dbSession.endSession();
} return item; };
