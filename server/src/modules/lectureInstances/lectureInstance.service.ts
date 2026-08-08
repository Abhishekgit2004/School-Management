import { Types, type FilterQuery } from 'mongoose';
import { ApiError } from '../../utils/apiError.js';
import { AcademicYearModel } from '../academicYears/academicYear.model.js';
import { EmployeeModel } from '../employees/employee.model.js';
import { HolidayModel } from '../holidays/holiday.model.js';
import { LecturePeriodModel } from '../lecturePeriods/lecturePeriod.model.js';
import { assertMasterAccess, buildMasterAccessFilter } from '../masterData/masterData.access.js';
import { enqueueOutboxEvent } from '../outboxEvents/outboxEvent.service.js';
import { SubjectModel } from '../subjects/subject.model.js';
import { TeacherAssignmentModel } from '../teacherAssignments/teacherAssignment.model.js';
import { TimetableSlotModel } from '../timetable/timetable.model.js';
import { LectureInstanceModel, type LectureInstanceRecord } from './lectureInstance.model.js';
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
    subjectId?: string;
    teacherEmployeeId?: string;
    fromDate?: Date;
    toDate?: Date;
    status?: string;
}
;
const day = (d: Date) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
const dow = (d: Date) => d.getUTCDay() === 0 ? 7 : d.getUTCDay();
const dates = (f: Date, t: Date) => { const a: Date[] = []; for (let d = day(f); d <= day(t); d = new Date(d.getTime() + 86400000))
    a.push(d); return a; };
const holiday = async (b: string, y: string, standardId: string, classId: string, d: Date) => HolidayModel.exists({ branchId: b, academicYearId: y, startDate: { $lte: d }, endDate: { $gte: d }, status: 'published', isWorkingDay: false, isDeleted: false, $or: [{ $and: [{ standardIds: { $size: 0 } }, { classIds: { $size: 0 } }] }, { standardIds: new Types.ObjectId(standardId) }, { classIds: new Types.ObjectId(classId) }] });
export const listLectureInstances = async (userId: string, q: Query) => { const access = await buildMasterAccessFilter(userId, 'lecture.view', q, {}, 'branch'); const f: FilterQuery<LectureInstanceRecord> = { $and: [access as FilterQuery<LectureInstanceRecord>, { isDeleted: false }] }; if (q.subjectId)
    f.subjectId = new Types.ObjectId(q.subjectId); if (q.teacherEmployeeId)
    f.$or = [{ scheduledTeacherEmployeeId: new Types.ObjectId(q.teacherEmployeeId) }, { actualTeacherEmployeeId: new Types.ObjectId(q.teacherEmployeeId) }]; if (q.status)
    f.status = q.status as never; if (q.fromDate || q.toDate)
    f.date = { ...(q.fromDate ? { $gte: day(q.fromDate) } : {}), ...(q.toDate ? { $lte: day(q.toDate) } : {}) }; const [items, total] = await Promise.all([LectureInstanceModel.find(f).sort({ date: 1, startTime: 1 }).skip((q.page - 1) * q.limit).limit(q.limit), LectureInstanceModel.countDocuments(f)]); return { items, total, page: q.page, limit: q.limit, pages: Math.ceil(total / q.limit) }; };
export const generateLectureInstances = async (userId: string, i: Record<string, any>) => { await assertMasterAccess(userId, 'timetable.manage', i); const y = await AcademicYearModel.findOne({ _id: i.academicYearId, branchId: i.branchId, status: { $in: ['draft', 'active'] }, isDeleted: false }); if (!y)
    throw new ApiError(422, 'Academic year is invalid or read-only'); const slots = await TimetableSlotModel.find({ branchId: i.branchId, academicYearId: i.academicYearId, status: 'published', isDeleted: false, effectiveFrom: { $lte: i.toDate }, $or: [{ effectiveUntil: { $exists: false } }, { effectiveUntil: { $gte: i.fromDate } }] }); let created = 0, skippedHoliday = 0, skippedExisting = 0; for (const d of dates(i.fromDate, i.toDate))
    for (const s of slots) {
        if (s.dayOfWeek !== dow(d) || d < day(s.effectiveFrom) || (s.effectiveUntil && d > day(s.effectiveUntil)))
            continue;
        if (await holiday(i.branchId, i.academicYearId, String(s.standardId), String(s.classId), d)) {
            skippedHoliday++;
            continue;
        }
        const p = await LecturePeriodModel.findById(s.lecturePeriodId);
        if (!p)
            continue;
        if (await LectureInstanceModel.exists({ timetableSlotId: s._id, date: d, isDeleted: false })) {
            skippedExisting++;
            continue;
        }
        await LectureInstanceModel.create({ organisationId: s.organisationId, schoolId: s.schoolId, branchId: s.branchId, academicYearId: s.academicYearId, timetableSlotId: s._id, date: d, standardId: s.standardId, classId: s.classId, divisionId: s.divisionId, subjectId: s.subjectId, lecturePeriodId: s.lecturePeriodId, scheduledTeacherEmployeeId: s.teacherEmployeeId, startTime: p.startTime, endTime: p.endTime, roomLabel: s.roomLabel, status: 'scheduled', createdBy: new Types.ObjectId(userId), isDeleted: false });
        created++;
    } return { created, skippedHoliday, skippedExisting }; };
export const createExtraLecture = async (userId: string, i: Record<string, any>) => { await assertMasterAccess(userId, 'timetable.manage', i); const [y, p, t, s, a] = await Promise.all([AcademicYearModel.findOne({ _id: i.academicYearId, branchId: i.branchId, status: { $in: ['draft', 'active'] }, isDeleted: false }), LecturePeriodModel.findOne({ _id: i.lecturePeriodId, branchId: i.branchId, academicYearId: i.academicYearId, isBreak: false, status: 'active', isDeleted: false }), EmployeeModel.findOne({ _id: i.teacherEmployeeId, branchId: i.branchId, employeeType: 'teacher', status: 'active', isDeleted: false }), SubjectModel.findOne({ _id: i.subjectId, branchId: i.branchId, academicYearId: i.academicYearId, standardId: i.standardId, classIds: i.classId, isDeleted: false }), TeacherAssignmentModel.findOne({ teacherEmployeeId: i.teacherEmployeeId, subjectId: i.subjectId, classId: i.classId, divisionId: i.divisionId, status: 'active', isDeleted: false })]); if (!y || !p || !t || !s || !a)
    throw new ApiError(422, 'Extra lecture references are invalid'); const d = day(i.date); if (await holiday(i.branchId, i.academicYearId, i.standardId, i.classId, d))
    throw new ApiError(409, 'Extra lecture conflicts with a holiday'); const conflict = await LectureInstanceModel.exists({ branchId: i.branchId, academicYearId: i.academicYearId, date: d, lecturePeriodId: i.lecturePeriodId, isDeleted: false, $or: [{ divisionId: i.divisionId }, { scheduledTeacherEmployeeId: i.teacherEmployeeId }, { actualTeacherEmployeeId: i.teacherEmployeeId }, ...(i.roomLabel ? [{ roomLabel: new RegExp(`^${i.roomLabel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }] : [])] }); if (conflict)
    throw new ApiError(409, 'Extra lecture conflicts with an existing lecture'); return LectureInstanceModel.create({ ...i, date: d, scheduledTeacherEmployeeId: new Types.ObjectId(i.teacherEmployeeId), startTime: p.startTime, endTime: p.endTime, status: 'extra_lecture', createdBy: new Types.ObjectId(userId), isDeleted: false }); };
export const updateLectureStatus = async (userId: string, id: string, i: Record<string, any>) => { const x = await LectureInstanceModel.findOne({ _id: id, isDeleted: false }); if (!x)
    throw new ApiError(404, 'Lecture instance was not found'); await assertMasterAccess(userId, 'lecture.update', { organisationId: String(x.organisationId), schoolId: String(x.schoolId), branchId: String(x.branchId), academicYearId: String(x.academicYearId), standardId: String(x.standardId), classId: String(x.classId), divisionId: String(x.divisionId) }); if (['cancelled', 'conducted', 'missed'].includes(x.status))
    throw new ApiError(409, 'Finalised lecture status cannot be silently changed'); if (i.version !== undefined && x.version !== i.version)
    throw new ApiError(409, 'Lecture was updated by another user'); x.set({ ...i, actualTeacherEmployeeId: x.actualTeacherEmployeeId ?? x.scheduledTeacherEmployeeId, updatedBy: new Types.ObjectId(userId) }); await x.save(); await enqueueOutboxEvent({ organisationId: x.organisationId, schoolId: x.schoolId, branchId: x.branchId, academicYearId: x.academicYearId, eventType: `lecture.${x.status}`, aggregateType: 'lectureInstance', aggregateId: x._id, payload: { lectureInstanceId: String(x._id), divisionId: String(x.divisionId), date: x.date.toISOString() } }); return x; };
