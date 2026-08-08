import mongoose, { type FilterQuery } from 'mongoose';
import { ApiError } from '../../utils/apiError.js';
import { assertEmployeeResourceAccess, assertOpenYear, employeeScopedFilter, oid } from '../administration/administration.access.js';
import { EmployeeModel } from '../employees/employee.model.js';
import { assertMasterAccess, contextFromRecord } from '../masterData/masterData.access.js';
import { enqueueOutboxEvent } from '../outboxEvents/outboxEvent.service.js';
import { StaffAttendanceCorrectionModel, StaffAttendanceModel, type StaffAttendanceRecord } from './staffAttendance.model.js';
interface Query { page: number; limit: number; organisationId?: string; schoolId?: string; branchId?: string; academicYearId?: string; employeeId?: string; status?: string; fromDate?: Date; toDate?: Date; }
const workedMinutes = (checkIn?: Date, checkOut?: Date) => checkIn && checkOut ? Math.max(0, Math.floor((checkOut.getTime() - checkIn.getTime()) / 60000)) : 0;
export const listStaffAttendance = async (userId: string, query: Query) => {
  const access = await employeeScopedFilter(userId, 'staffAttendance.view', query);
  const clauses: FilterQuery<StaffAttendanceRecord>[] = [access];
  if (query.employeeId) clauses.push({ employeeId: oid(query.employeeId) });
  if (query.status) clauses.push({ status: query.status as never });
  if (query.fromDate || query.toDate) clauses.push({ date: { ...(query.fromDate ? { $gte: query.fromDate } : {}), ...(query.toDate ? { $lte: query.toDate } : {}) } });
  const filter = { $and: clauses };
  const [items, total] = await Promise.all([
    StaffAttendanceModel.find(filter).populate('employeeId', 'displayName employeeId department designation').sort({ date: -1 }).skip((query.page - 1) * query.limit).limit(query.limit),
    StaffAttendanceModel.countDocuments(filter),
  ]);
  return { items, total, page: query.page, limit: query.limit };
};
export const markStaffAttendance = async (userId: string, input: Record<string, any>) => {
  await assertOpenYear(input);
  const employee = await EmployeeModel.findOne({ _id: input.employeeId, organisationId: input.organisationId, schoolId: input.schoolId, branchId: input.branchId, status: 'active', isDeleted: false });
  if (!employee) throw new ApiError(404, 'Employee was not found');
  const isSelf = Boolean(employee.userId?.equals(oid(userId)));
  if (!isSelf) await assertMasterAccess(userId, 'staffAttendance.mark', input);
  const date = new Date(input.date); date.setUTCHours(0, 0, 0, 0);
  const checkIn = input.checkIn ? new Date(input.checkIn) : undefined; const checkOut = input.checkOut ? new Date(input.checkOut) : undefined;
  const item = await StaffAttendanceModel.findOneAndUpdate({ branchId: input.branchId, employeeId: employee._id, date }, {
    $set: { ...input, source: isSelf ? 'self' : input.source, date, ...(checkIn ? { checkIn } : {}), ...(checkOut ? { checkOut } : {}), minutesWorked: workedMinutes(checkIn, checkOut), updatedBy: oid(userId) },
    $setOnInsert: { createdBy: oid(userId) },
  }, { upsert: true, new: true, runValidators: true });
  if (!item) throw new ApiError(500, 'Staff attendance could not be saved');
  return item;
};
export const updateStaffAttendance = async (userId: string, id: string, input: Record<string, any>) => {
  const item = await StaffAttendanceModel.findById(id); if (!item) throw new ApiError(404, 'Attendance record was not found');
  await assertMasterAccess(userId, 'staffAttendance.mark', contextFromRecord(item)); await assertOpenYear(contextFromRecord(item));
  if (item.isLocked) throw new ApiError(409, 'Locked attendance requires a correction request');
  if (input.version !== undefined && item.version !== input.version) throw new ApiError(409, 'Attendance was updated by another user');
  item.set({ ...input, updatedBy: oid(userId) }); item.minutesWorked = workedMinutes(item.checkIn, item.checkOut); return item.save();
};
export const lockStaffAttendance = async (userId: string, id: string) => { const item = await StaffAttendanceModel.findById(id); if (!item) throw new ApiError(404, 'Attendance record was not found'); await assertMasterAccess(userId, 'staffAttendance.mark', contextFromRecord(item)); item.isLocked = true; item.updatedBy = oid(userId); return item.save(); };
export const requestStaffAttendanceCorrection = async (userId: string, id: string, input: Record<string, any>) => {
  const item = await StaffAttendanceModel.findById(id); if (!item) throw new ApiError(404, 'Attendance record was not found');
  await assertEmployeeResourceAccess(userId, 'staffAttendance.correction.request', item);
  return StaffAttendanceCorrectionModel.create({ ...contextFromRecord(item), attendanceId: item._id, employeeId: item.employeeId, oldValue: { status: item.status, checkIn: item.checkIn, checkOut: item.checkOut, lateMinutes: item.lateMinutes, remarks: item.remarks }, requestedValue: { status: input.status ?? item.status, checkIn: input.checkIn ?? item.checkIn, checkOut: input.checkOut ?? item.checkOut, lateMinutes: input.lateMinutes ?? item.lateMinutes, remarks: input.remarks ?? item.remarks }, reason: input.reason, status: 'pending', requestedBy: oid(userId) });
};
export const listStaffAttendanceCorrections = async (userId: string, query: Query) => { const access = await employeeScopedFilter(userId, 'staffAttendance.correction.request', query); const filter = { $and: [access, { ...(query.status ? { status: query.status } : {}) }] }; const [items, total] = await Promise.all([StaffAttendanceCorrectionModel.find(filter).populate('employeeId', 'displayName employeeId').sort({ createdAt: -1 }).skip((query.page - 1) * query.limit).limit(query.limit), StaffAttendanceCorrectionModel.countDocuments(filter)]); return { items, total, page: query.page, limit: query.limit }; };
export const reviewStaffAttendanceCorrection = async (userId: string, id: string, input: { decision: 'approve' | 'reject'; comment?: string }) => {
  const request = await StaffAttendanceCorrectionModel.findOne({ _id: id, status: 'pending' }); if (!request) throw new ApiError(404, 'Pending correction request was not found');
  await assertMasterAccess(userId, 'staffAttendance.correction.approve', contextFromRecord(request));
  const session = await mongoose.startSession(); try { return await session.withTransaction(async () => {
    const item = await StaffAttendanceModel.findById(request.attendanceId).session(session); if (!item) throw new ApiError(404, 'Attendance record was not found');
    if (input.decision === 'approve') { item.set({ ...request.requestedValue, updatedBy: oid(userId), isLocked: true }); item.minutesWorked = workedMinutes(item.checkIn, item.checkOut); await item.save({ session }); }
    request.status = input.decision === 'approve' ? 'approved' : 'rejected'; request.reviewedBy = oid(userId); request.reviewedAt = new Date(); if (input.comment) request.reviewComment = input.comment; await request.save({ session });
    await enqueueOutboxEvent({ organisationId: request.organisationId, schoolId: request.schoolId, branchId: request.branchId, academicYearId: request.academicYearId, eventType: `staff_attendance.correction.${request.status}`, aggregateType: 'staffAttendanceCorrection', aggregateId: request._id, payload: { employeeId: String(request.employeeId), attendanceId: String(request.attendanceId) } }, session);
    return request;
  }); } finally { await session.endSession(); }
};
export const staffAttendanceSummary = async (userId: string, query: Query) => { const access = await employeeScopedFilter(userId, 'staffAttendance.view', query); const match = { $and: [access, ...(query.fromDate || query.toDate ? [{ date: { ...(query.fromDate ? { $gte: query.fromDate } : {}), ...(query.toDate ? { $lte: query.toDate } : {}) } }] : [])] }; return StaffAttendanceModel.aggregate([{ $match: match }, { $group: { _id: { employeeId: '$employeeId', status: '$status' }, count: { $sum: 1 }, minutesWorked: { $sum: '$minutesWorked' }, lateMinutes: { $sum: '$lateMinutes' } } }, { $sort: { '_id.employeeId': 1 } }]); };
