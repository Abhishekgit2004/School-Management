import mongoose, { Types, type ClientSession, type FilterQuery } from 'mongoose';
import { ApiError } from '../../utils/apiError.js';
import { AcademicYearModel } from '../academicYears/academicYear.model.js';
import { ClassModel } from '../classes/class.model.js';
import { DivisionModel } from '../divisions/division.model.js';
import { LectureInstanceModel } from '../lectureInstances/lectureInstance.model.js';
import { assertMasterAccess, buildMasterAccessFilter } from '../masterData/masterData.access.js';
import { enqueueOutboxEvent } from '../outboxEvents/outboxEvent.service.js';
import { assertProfileAccess } from '../profiles/profileAccess.service.js';
import { getResolvedAssignments } from '../permissions/permission.service.js';
import { StudentEnrollmentModel, type StudentEnrollmentRecord } from '../studentEnrollments/studentEnrollment.model.js';
import { StudentModel } from '../students/student.model.js';
import { AttendanceSessionModel, type AttendanceSessionRecord } from './attendanceSession.model.js';
import { ATTENDANCE_STATUSES, StudentAttendanceEntryModel, type StudentAttendanceEntryRecord } from './studentAttendanceEntry.model.js';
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
    studentId?: string;
    type?: string;
    sessionStatus?: string;
    fromDate?: Date;
    toDate?: Date;
}
interface ReportQuery {
    organisationId?: string;
    schoolId?: string;
    branchId?: string;
    academicYearId?: string;
    standardId?: string;
    classId?: string;
    divisionId?: string;
    studentId?: string;
    subjectId?: string;
    fromDate: Date;
    toDate: Date;
    warningPercentage: number;
    criticalPercentage: number;
}
const utcDay = (value: Date) => new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
const contextOf = (x: {
    organisationId: unknown;
    schoolId: unknown;
    branchId: unknown;
    academicYearId: unknown;
    standardId: unknown;
    classId: unknown;
    divisionId: unknown;
}) => ({ organisationId: String(x.organisationId), schoolId: String(x.schoolId), branchId: String(x.branchId), academicYearId: String(x.academicYearId), standardId: String(x.standardId), classId: String(x.classId), divisionId: String(x.divisionId) });
const recount = async (sessionId: Types.ObjectId, dbSession?: ClientSession) => { const entries = await StudentAttendanceEntryModel.find({ attendanceSessionId: sessionId }).session(dbSession ?? null); const counts = { totalStudents: entries.length, presentCount: 0, absentCount: 0, lateCount: 0, halfDayCount: 0, leaveCount: 0, activityCount: 0 }; for (const x of entries) {
    if (x.status === 'present')
        counts.presentCount++;
    else if (x.status === 'absent')
        counts.absentCount++;
    else if (x.status === 'late')
        counts.lateCount++;
    else if (x.status === 'half_day')
        counts.halfDayCount++;
    else if (['approved_leave', 'medical_leave', 'holiday'].includes(x.status))
        counts.leaveCount++;
    else if (x.status === 'school_activity')
        counts.activityCount++;
} await AttendanceSessionModel.updateOne({ _id: sessionId }, { $set: counts }, { session: dbSession }); return counts; };
const validateBase = async (input: Record<string, any>) => { const [y, c, d] = await Promise.all([AcademicYearModel.findOne({ _id: input.academicYearId, organisationId: input.organisationId, schoolId: input.schoolId, branchId: input.branchId, status: { $in: ['draft', 'active'] }, isDeleted: false }), ClassModel.findOne({ _id: input.classId, branchId: input.branchId, academicYearId: input.academicYearId, standardId: input.standardId, status: 'active', isDeleted: false }), DivisionModel.findOne({ _id: input.divisionId, branchId: input.branchId, academicYearId: input.academicYearId, classId: input.classId, standardId: input.standardId, status: 'active', isDeleted: false })]); if (!y || !c || !d)
    throw new ApiError(422, 'Attendance class, division, or academic year is invalid'); const date = utcDay(new Date(input.date)); if (date < utcDay(y.startDate) || date > utcDay(y.endDate))
    throw new ApiError(422, 'Attendance date must be inside the academic year'); return { date }; };
const enrollmentMap = async (input: Record<string, any>) => { const rows = await StudentEnrollmentModel.find({ branchId: input.branchId, academicYearId: input.academicYearId, standardId: input.standardId, classId: input.classId, divisionId: input.divisionId, status: 'active', isDeleted: false }); if (!rows.length)
    throw new ApiError(422, 'The selected division has no active students'); const map = new Map(rows.map(x => [String(x.studentId), x])); const ids = input.entries.map((x: {
    studentId: string;
}) => x.studentId); for (const studentId of ids)
    if (!map.has(studentId))
        throw new ApiError(422, 'One or more students are not actively enrolled in the selected division'); if (ids.length !== rows.length)
    throw new ApiError(422, 'Attendance must include every active student in the division'); return map; };
export const listAttendanceSessions = async (userId: string, q: ListQuery) => { let access: FilterQuery<AttendanceSessionRecord>; try {
    access = await buildMasterAccessFilter(userId, 'attendance.view', q, {}, 'branch') as FilterQuery<AttendanceSessionRecord>;
}
catch (error) {
    const studentIds = await parentStudentIds(userId);
    if (!studentIds.length)
        throw error;
    const sessionIds = await StudentAttendanceEntryModel.distinct('attendanceSessionId', { studentId: { $in: studentIds.map(x => new Types.ObjectId(x)) } });
    access = { _id: { $in: sessionIds } };
} const f: FilterQuery<AttendanceSessionRecord> = { $and: [access, { isDeleted: false }] }; if (q.type)
    f.type = q.type as never; if (q.sessionStatus)
    f.status = q.sessionStatus as never; if (q.subjectId)
    f.subjectId = new Types.ObjectId(q.subjectId); if (q.fromDate || q.toDate)
    f.date = { ...(q.fromDate ? { $gte: utcDay(q.fromDate) } : {}), ...(q.toDate ? { $lte: utcDay(q.toDate) } : {}) }; if (q.studentId) {
    const ids = await StudentAttendanceEntryModel.distinct('attendanceSessionId', { studentId: q.studentId });
    f._id = { $in: ids };
} const [items, total] = await Promise.all([AttendanceSessionModel.find(f).sort({ date: -1, createdAt: -1 }).skip((q.page - 1) * q.limit).limit(q.limit), AttendanceSessionModel.countDocuments(f)]); return { items, total, page: q.page, limit: q.limit, pages: Math.ceil(total / q.limit) }; };
export const getAttendanceSession = async (userId: string, id: string) => { const item = await AttendanceSessionModel.findOne({ _id: id, isDeleted: false }); if (!item)
    throw new ApiError(404, 'Attendance session was not found'); let restrictedStudentIds: string[] | null = null; try {
    await assertMasterAccess(userId, 'attendance.view', contextOf(item));
}
catch (error) {
    const studentIds = await parentStudentIds(userId);
    if (!studentIds.length || !await StudentAttendanceEntryModel.exists({ attendanceSessionId: item._id, studentId: { $in: studentIds.map(x => new Types.ObjectId(x)) } }))
        throw error;
    restrictedStudentIds = studentIds;
} const entries = await StudentAttendanceEntryModel.find({ attendanceSessionId: item._id, ...(restrictedStudentIds ? { studentId: { $in: restrictedStudentIds.map(x => new Types.ObjectId(x)) } } : {}) }).populate('studentId', 'displayName enrollmentNumber currentRollNumber').sort({ studentId: 1 }); return { session: item, entries }; };
export const createAttendanceSession = async (userId: string, input: Record<string, any>) => { await assertMasterAccess(userId, 'attendance.mark', input); const { date } = await validateBase(input); const enrollments = await enrollmentMap(input); let lecture: Awaited<ReturnType<typeof LectureInstanceModel.findOne>> | null = null; if (input.type === 'lecture') {
    lecture = await LectureInstanceModel.findOne({ _id: input.lectureInstanceId, branchId: input.branchId, academicYearId: input.academicYearId, standardId: input.standardId, classId: input.classId, divisionId: input.divisionId, date, isDeleted: false });
    if (!lecture)
        throw new ApiError(422, 'Lecture instance is invalid for this attendance session');
    if (lecture.attendanceSessionId)
        throw new ApiError(409, 'Attendance is already marked for this lecture');
    if (['cancelled', 'missed'].includes(lecture.status))
        throw new ApiError(409, 'Attendance cannot be marked for a cancelled or missed lecture');
} const dbSession = await mongoose.startSession(); try {
    return await dbSession.withTransaction(async () => { const [created] = await AttendanceSessionModel.create([{ organisationId: new Types.ObjectId(input.organisationId), schoolId: new Types.ObjectId(input.schoolId), branchId: new Types.ObjectId(input.branchId), academicYearId: new Types.ObjectId(input.academicYearId), type: input.type, date, standardId: new Types.ObjectId(input.standardId), classId: new Types.ObjectId(input.classId), divisionId: new Types.ObjectId(input.divisionId), subjectId: lecture?.subjectId, lecturePeriodId: lecture?.lecturePeriodId, lectureInstanceId: lecture?._id, teacherEmployeeId: lecture?.actualTeacherEmployeeId ?? lecture?.scheduledTeacherEmployeeId, status: 'draft', remarks: input.remarks, totalStudents: input.entries.length, createdBy: new Types.ObjectId(userId), isDeleted: false }], { session: dbSession }); await StudentAttendanceEntryModel.insertMany(input.entries.map((entry: {
        studentId: string;
        status: typeof ATTENDANCE_STATUSES[number];
        remarks?: string;
    }) => { const enrollment = enrollments.get(entry.studentId)!; return { organisationId: created.organisationId, schoolId: created.schoolId, branchId: created.branchId, academicYearId: created.academicYearId, attendanceSessionId: created._id, studentId: enrollment.studentId, studentEnrollmentId: enrollment._id, date, standardId: created.standardId, classId: created.classId, divisionId: created.divisionId, subjectId: created.subjectId, status: entry.status, remarks: entry.remarks, isLocked: false, createdBy: new Types.ObjectId(userId) }; }), { session: dbSession }); await recount(created._id, dbSession); if (lecture) {
        lecture.attendanceSessionId = created._id;
        lecture.actualTeacherEmployeeId = lecture.actualTeacherEmployeeId ?? lecture.scheduledTeacherEmployeeId;
        lecture.updatedBy = new Types.ObjectId(userId);
        await lecture.save({ session: dbSession });
    } return AttendanceSessionModel.findById(created._id).session(dbSession); });
}
catch (error: any) {
    if (error?.code === 11000)
        throw new ApiError(409, 'Attendance has already been created for this date or lecture');
    throw error;
}
finally {
    await dbSession.endSession();
} };
export const replaceAttendanceEntries = async (userId: string, id: string, input: Record<string, any>) => { const session = await AttendanceSessionModel.findOne({ _id: id, isDeleted: false }); if (!session)
    throw new ApiError(404, 'Attendance session was not found'); await assertMasterAccess(userId, 'attendance.mark', contextOf(session)); if (session.status !== 'draft')
    throw new ApiError(409, 'Submitted or locked attendance cannot be silently edited'); if (input.version !== undefined && session.version !== input.version)
    throw new ApiError(409, 'Attendance session was updated by another user'); const enrollments = await enrollmentMap({ ...contextOf(session), entries: input.entries }); const dbSession = await mongoose.startSession(); try {
    await dbSession.withTransaction(async () => { await StudentAttendanceEntryModel.deleteMany({ attendanceSessionId: session._id }, { session: dbSession }); await StudentAttendanceEntryModel.insertMany(input.entries.map((entry: {
        studentId: string;
        status: typeof ATTENDANCE_STATUSES[number];
        remarks?: string;
    }) => { const enrollment = enrollments.get(entry.studentId)!; return { organisationId: session.organisationId, schoolId: session.schoolId, branchId: session.branchId, academicYearId: session.academicYearId, attendanceSessionId: session._id, studentId: enrollment.studentId, studentEnrollmentId: enrollment._id, date: session.date, standardId: session.standardId, classId: session.classId, divisionId: session.divisionId, subjectId: session.subjectId, status: entry.status, remarks: entry.remarks, isLocked: false, createdBy: new Types.ObjectId(userId) }; }), { session: dbSession }); await recount(session._id, dbSession); session.updatedBy = new Types.ObjectId(userId); await session.save({ session: dbSession }); });
}
finally {
    await dbSession.endSession();
} return getAttendanceSession(userId, id); };
export const submitAttendanceSession = async (userId: string, id: string) => { const item = await AttendanceSessionModel.findOne({ _id: id, isDeleted: false }); if (!item)
    throw new ApiError(404, 'Attendance session was not found'); await assertMasterAccess(userId, 'attendance.mark', contextOf(item)); if (item.status !== 'draft')
    throw new ApiError(409, 'Only draft attendance can be submitted'); const entries = await StudentAttendanceEntryModel.find({ attendanceSessionId: item._id }); if (entries.length !== item.totalStudents || !entries.length)
    throw new ApiError(409, 'Attendance entries are incomplete'); const now = new Date(), dbSession = await mongoose.startSession(); try {
    await dbSession.withTransaction(async () => { item.set({ status: 'locked', submittedAt: now, submittedBy: new Types.ObjectId(userId), lockedAt: now, lockedBy: new Types.ObjectId(userId), updatedBy: new Types.ObjectId(userId) }); await item.save({ session: dbSession }); await StudentAttendanceEntryModel.updateMany({ attendanceSessionId: item._id }, { $set: { isLocked: true, lockedAt: now, lockedBy: new Types.ObjectId(userId), updatedBy: new Types.ObjectId(userId) } }, { session: dbSession }); if (item.lectureInstanceId) {
        const lecture = await LectureInstanceModel.findById(item.lectureInstanceId).session(dbSession);
        if (lecture && ['scheduled', 'substituted', 'extra_lecture'].includes(lecture.status)) {
            lecture.status = 'conducted';
            lecture.actualTeacherEmployeeId = lecture.actualTeacherEmployeeId ?? lecture.scheduledTeacherEmployeeId;
            lecture.updatedBy = new Types.ObjectId(userId);
            await lecture.save({ session: dbSession });
        }
    } for (const entry of entries.filter(x => x.status === 'absent'))
        await enqueueOutboxEvent({ organisationId: item.organisationId, schoolId: item.schoolId, branchId: item.branchId, academicYearId: item.academicYearId, eventType: 'attendance.student_absent', aggregateType: 'studentAttendanceEntry', aggregateId: entry._id, payload: { studentId: String(entry.studentId), attendanceSessionId: String(item._id), date: item.date.toISOString(), type: item.type } }, dbSession); await enqueueOutboxEvent({ organisationId: item.organisationId, schoolId: item.schoolId, branchId: item.branchId, academicYearId: item.academicYearId, eventType: 'attendance.locked', aggregateType: 'attendanceSession', aggregateId: item._id, payload: { divisionId: String(item.divisionId), date: item.date.toISOString(), type: item.type } }, dbSession); });
}
finally {
    await dbSession.endSession();
} return item; };
const entryFilter = async (userId: string, q: ReportQuery) => { let access: FilterQuery<StudentAttendanceEntryRecord>; if (q.studentId) {
    const student = await StudentModel.findOne({ _id: q.studentId, isDeleted: false });
    if (!student)
        throw new ApiError(404, 'Student was not found');
    await assertProfileAccess(userId, 'attendance.view', student, true);
    access = { studentId: new Types.ObjectId(q.studentId) };
}
else
    access = await buildMasterAccessFilter(userId, 'attendance.view', q, {}, 'branch') as FilterQuery<StudentAttendanceEntryRecord>; const f: FilterQuery<StudentAttendanceEntryRecord> = { $and: [access, { date: { $gte: utcDay(q.fromDate), $lte: utcDay(q.toDate) } }] }; if (q.studentId)
    f.studentId = new Types.ObjectId(q.studentId); if (q.subjectId)
    f.subjectId = new Types.ObjectId(q.subjectId); return f; };
const parentStudentIds = async (userId: string) => { const assignments = await getResolvedAssignments(userId); return [...new Set(assignments.filter(a => a.scopeType === 'assigned_students' && a.permissions.some(p => p.code === 'attendance.view' && p.scopes.includes('assigned_students'))).flatMap(a => a.studentIds))]; };
const attendanceWeight = (status: string) => status === 'present' || status === 'late' || status === 'school_activity' ? 1 : status === 'half_day' ? 0.5 : 0;
export const attendanceSummary = async (userId: string, q: ReportQuery) => { const entries = await StudentAttendanceEntryModel.find(await entryFilter(userId, q)); const grouped = new Map<string, {
    studentId: string;
    total: number;
    attended: number;
    present: number;
    absent: number;
    late: number;
    halfDay: number;
    approvedLeave: number;
    medicalLeave: number;
    activity: number;
}>(); for (const x of entries) {
    const k = String(x.studentId), v = grouped.get(k) ?? { studentId: k, total: 0, attended: 0, present: 0, absent: 0, late: 0, halfDay: 0, approvedLeave: 0, medicalLeave: 0, activity: 0 };
    if (x.status !== 'holiday')
        v.total++;
    v.attended += attendanceWeight(x.status);
    if (x.status === 'present')
        v.present++;
    if (x.status === 'absent')
        v.absent++;
    if (x.status === 'late')
        v.late++;
    if (x.status === 'half_day')
        v.halfDay++;
    if (x.status === 'approved_leave')
        v.approvedLeave++;
    if (x.status === 'medical_leave')
        v.medicalLeave++;
    if (x.status === 'school_activity')
        v.activity++;
    grouped.set(k, v);
} const students = await StudentModel.find({ _id: { $in: [...grouped.keys()] }, isDeleted: false }).select('displayName enrollmentNumber currentRollNumber'); const names = new Map(students.map(x => [String(x._id), x])); return [...grouped.values()].map(v => ({ ...v, student: names.get(v.studentId), percentage: v.total ? Number(((v.attended / v.total) * 100).toFixed(2)) : 0 })).sort((a, b) => a.percentage - b.percentage); };
export const lateComingReport = async (userId: string, q: ReportQuery) => { const entries = await StudentAttendanceEntryModel.find(await entryFilter(userId, q)); const late = entries.filter(x => x.status === 'late'); const counts = new Map<string, number>(); for (const x of late)
    counts.set(String(x.studentId), (counts.get(String(x.studentId)) ?? 0) + 1); const students = await StudentModel.find({ _id: { $in: [...counts.keys()] }, isDeleted: false }).select('displayName enrollmentNumber currentRollNumber'); return students.map(x => ({ studentId: String(x._id), student: x, lateCount: counts.get(String(x._id)) ?? 0 })).sort((a, b) => b.lateCount - a.lateCount); };
export const consecutiveAbsenceReport = async (userId: string, q: ReportQuery & {
    minimumDays: number;
}) => { const access = await entryFilter(userId, q); const dailySessions = await AttendanceSessionModel.distinct('_id', { type: 'daily', date: { $gte: utcDay(q.fromDate), $lte: utcDay(q.toDate) }, isDeleted: false }); const entries = await StudentAttendanceEntryModel.find({ $and: [access, { attendanceSessionId: { $in: dailySessions } }] }).sort({ studentId: 1, date: -1 }); const groups = new Map<string, StudentAttendanceEntryRecord[]>(); for (const x of entries) {
    const k = String(x.studentId), arr = groups.get(k) ?? [];
    arr.push(x);
    groups.set(k, arr);
} const result: Array<{
    studentId: string;
    consecutiveDays: number;
    lastAbsentDate: Date;
}> = []; for (const [studentId, rows] of groups) {
    let count = 0;
    for (const row of rows) {
        if (row.status !== 'absent')
            break;
        count++;
    }
    if (count >= q.minimumDays && rows[0])
        result.push({ studentId, consecutiveDays: count, lastAbsentDate: rows[0].date });
} const students = await StudentModel.find({ _id: { $in: result.map(x => x.studentId) }, isDeleted: false }).select('displayName enrollmentNumber currentRollNumber'); const names = new Map(students.map(x => [String(x._id), x])); return result.map(x => ({ ...x, student: names.get(x.studentId) })).sort((a, b) => b.consecutiveDays - a.consecutiveDays); };
export const attendanceDefaulters = async (userId: string, q: ReportQuery) => { const rows = await attendanceSummary(userId, q); return rows.filter(x => x.percentage < q.warningPercentage).map(x => ({ ...x, severity: x.percentage < q.criticalPercentage ? 'critical' : 'warning' })); };
export const missingLectureAttendance = async (userId: string, q: Record<string, any>) => { const access = await buildMasterAccessFilter(userId, 'attendance.view', q, {}, 'branch'); const date = utcDay(q.date); return LectureInstanceModel.find({ $and: [access, { date, status: { $in: ['scheduled', 'conducted', 'substituted', 'extra_lecture'] }, attendanceSessionId: { $exists: false }, isDeleted: false }] }).sort({ startTime: 1 }); };
export const studentAttendanceHistory = async (userId: string, studentId: string, q: Record<string, any>) => { const student = await StudentModel.findOne({ _id: studentId, isDeleted: false }); if (!student)
    throw new ApiError(404, 'Student was not found'); await assertProfileAccess(userId, 'attendance.view', student, true); const f: FilterQuery<StudentAttendanceEntryRecord> = { studentId: new Types.ObjectId(studentId) }; if (q.academicYearId)
    f.academicYearId = new Types.ObjectId(q.academicYearId); if (q.fromDate || q.toDate)
    f.date = { ...(q.fromDate ? { $gte: utcDay(q.fromDate) } : {}), ...(q.toDate ? { $lte: utcDay(q.toDate) } : {}) }; if (q.type) {
    const sessions = await AttendanceSessionModel.distinct('_id', { type: q.type, isDeleted: false });
    f.attendanceSessionId = { $in: sessions };
} return StudentAttendanceEntryModel.find(f).populate('attendanceSessionId', 'type status subjectId lecturePeriodId').sort({ date: -1 }); };
export { recount as recountAttendanceSession };
