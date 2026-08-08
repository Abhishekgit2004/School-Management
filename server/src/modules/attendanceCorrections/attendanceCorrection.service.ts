import mongoose, { Types, type FilterQuery } from 'mongoose';
import { ApiError } from '../../utils/apiError.js';
import { AttendanceSessionModel } from '../attendance/attendanceSession.model.js';
import { recountAttendanceSession } from '../attendance/attendance.service.js';
import { StudentAttendanceEntryModel } from '../attendance/studentAttendanceEntry.model.js';
import { assertMasterAccess, buildMasterAccessFilter } from '../masterData/masterData.access.js';
import { enqueueOutboxEvent } from '../outboxEvents/outboxEvent.service.js';
import { AttendanceCorrectionModel, type AttendanceCorrectionRecord } from './attendanceCorrection.model.js';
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
    studentId?: string;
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
export const listAttendanceCorrections = async (userId: string, q: Query) => { let access; try {
    access = await buildMasterAccessFilter(userId, 'attendance.correction.approve', q, {}, 'branch');
}
catch {
    access = await buildMasterAccessFilter(userId, 'attendance.correction.request', q, {}, 'branch');
} const f: FilterQuery<AttendanceCorrectionRecord> = { $and: [access as FilterQuery<AttendanceCorrectionRecord>] }; if (q.status)
    f.status = q.status as never; if (q.studentId)
    f.studentId = new Types.ObjectId(q.studentId); const [items, total] = await Promise.all([AttendanceCorrectionModel.find(f).populate('studentId', 'displayName enrollmentNumber').sort({ requestedAt: -1 }).skip((q.page - 1) * q.limit).limit(q.limit), AttendanceCorrectionModel.countDocuments(f)]); return { items, total, page: q.page, limit: q.limit, pages: Math.ceil(total / q.limit) }; };
export const createAttendanceCorrection = async (userId: string, input: Record<string, any>) => { const entry = await StudentAttendanceEntryModel.findById(input.attendanceEntryId); if (!entry)
    throw new ApiError(404, 'Attendance entry was not found'); const session = await AttendanceSessionModel.findById(entry.attendanceSessionId); if (!session || session.isDeleted)
    throw new ApiError(404, 'Attendance session was not found'); await assertMasterAccess(userId, 'attendance.correction.request', context(entry)); if (!entry.isLocked || session.status !== 'locked')
    throw new ApiError(409, 'Only locked attendance can be corrected through approval'); if (entry.status === input.newStatus && (entry.remarks ?? '') === (input.newRemarks ?? ''))
    throw new ApiError(422, 'Requested attendance value is unchanged'); try {
    return await AttendanceCorrectionModel.create({ organisationId: entry.organisationId, schoolId: entry.schoolId, branchId: entry.branchId, academicYearId: entry.academicYearId, standardId: entry.standardId, classId: entry.classId, divisionId: entry.divisionId, attendanceSessionId: entry.attendanceSessionId, attendanceEntryId: entry._id, studentId: entry.studentId, oldStatus: entry.status, newStatus: input.newStatus, oldRemarks: entry.remarks, newRemarks: input.newRemarks, reason: input.reason, status: 'pending', requestedBy: new Types.ObjectId(userId), requestedAt: new Date() });
}
catch (error: any) {
    if (error?.code === 11000)
        throw new ApiError(409, 'A correction request is already pending for this attendance entry');
    throw error;
} };
export const reviewAttendanceCorrection = async (userId: string, id: string, input: Record<string, any>) => { const request = await AttendanceCorrectionModel.findById(id); if (!request)
    throw new ApiError(404, 'Attendance correction request was not found'); await assertMasterAccess(userId, 'attendance.correction.approve', context(request)); if (request.status !== 'pending')
    throw new ApiError(409, 'This correction request has already been reviewed'); if (input.version !== undefined && request.version !== input.version)
    throw new ApiError(409, 'Correction request was updated by another user'); const dbSession = await mongoose.startSession(); try {
    await dbSession.withTransaction(async () => { if (input.decision === 'approved') {
        const entry = await StudentAttendanceEntryModel.findById(request.attendanceEntryId).session(dbSession);
        if (!entry)
            throw new ApiError(404, 'Attendance entry was not found');
        if (entry.status !== request.oldStatus)
            throw new ApiError(409, 'Attendance changed after this request was created');
        entry.set({ status: request.newStatus, remarks: request.newRemarks, isLocked: true, updatedBy: new Types.ObjectId(userId) });
        await entry.save({ session: dbSession });
        await recountAttendanceSession(request.attendanceSessionId, dbSession);
        await enqueueOutboxEvent({ organisationId: request.organisationId, schoolId: request.schoolId, branchId: request.branchId, academicYearId: request.academicYearId, eventType: 'attendance.correction.approved', aggregateType: 'attendanceCorrection', aggregateId: request._id, payload: { studentId: String(request.studentId), attendanceSessionId: String(request.attendanceSessionId), oldStatus: request.oldStatus, newStatus: request.newStatus } }, dbSession);
    } request.set({ status: input.decision, reviewedBy: new Types.ObjectId(userId), reviewedAt: new Date(), reviewComment: input.comment }); await request.save({ session: dbSession }); });
    return request;
}
finally {
    await dbSession.endSession();
} };
export const cancelAttendanceCorrection = async (userId: string, id: string) => { const request = await AttendanceCorrectionModel.findById(id); if (!request)
    throw new ApiError(404, 'Attendance correction request was not found'); await assertMasterAccess(userId, 'attendance.correction.request', context(request)); if (request.status !== 'pending')
    throw new ApiError(409, 'Only pending correction requests can be cancelled'); if (String(request.requestedBy) !== userId)
    throw new ApiError(403, 'Only the requester can cancel this correction'); request.status = 'cancelled'; await request.save(); return request; };
