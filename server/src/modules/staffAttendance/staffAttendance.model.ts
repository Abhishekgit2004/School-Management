import { model, Schema, type Types } from 'mongoose';

export const STAFF_ATTENDANCE_STATUSES = ['present', 'absent', 'late', 'half_day', 'leave', 'work_from_home'] as const;
const tenant = {
  organisationId: { type: Schema.Types.ObjectId, required: true, index: true },
  schoolId: { type: Schema.Types.ObjectId, required: true, index: true },
  branchId: { type: Schema.Types.ObjectId, required: true, index: true },
  academicYearId: { type: Schema.Types.ObjectId, required: true, index: true },
};

export interface StaffAttendanceRecord {
  _id: Types.ObjectId; organisationId: Types.ObjectId; schoolId: Types.ObjectId; branchId: Types.ObjectId; academicYearId: Types.ObjectId;
  employeeId: Types.ObjectId; date: Date; status: typeof STAFF_ATTENDANCE_STATUSES[number]; checkIn?: Date; checkOut?: Date;
  minutesWorked: number; lateMinutes: number; remarks?: string; source: 'manual' | 'self' | 'biometric'; isLocked: boolean;
  createdBy: Types.ObjectId; updatedBy?: Types.ObjectId; createdAt: Date; updatedAt: Date; version: number;
}
const attendanceSchema = new Schema<StaffAttendanceRecord>({
  ...tenant,
  employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true, index: true },
  date: { type: Date, required: true, index: true },
  status: { type: String, enum: STAFF_ATTENDANCE_STATUSES, required: true, index: true },
  checkIn: Date, checkOut: Date,
  minutesWorked: { type: Number, default: 0, min: 0 },
  lateMinutes: { type: Number, default: 0, min: 0 },
  remarks: { type: String, trim: true, maxlength: 1000 },
  source: { type: String, enum: ['manual', 'self', 'biometric'], default: 'manual' },
  isLocked: { type: Boolean, default: false, index: true },
  createdBy: { type: Schema.Types.ObjectId, required: true }, updatedBy: Schema.Types.ObjectId,
}, { timestamps: true, versionKey: 'version' });
attendanceSchema.index({ branchId: 1, employeeId: 1, date: 1 }, { unique: true });
attendanceSchema.index({ branchId: 1, date: 1, status: 1 });
export const StaffAttendanceModel = model<StaffAttendanceRecord>('StaffAttendance', attendanceSchema);

export interface StaffAttendanceCorrectionRecord {
  _id: Types.ObjectId; organisationId: Types.ObjectId; schoolId: Types.ObjectId; branchId: Types.ObjectId; academicYearId: Types.ObjectId;
  attendanceId: Types.ObjectId; employeeId: Types.ObjectId; oldValue: Record<string, unknown>; requestedValue: Record<string, unknown>;
  reason: string; status: 'pending' | 'approved' | 'rejected'; requestedBy: Types.ObjectId; reviewedBy?: Types.ObjectId;
  reviewedAt?: Date; reviewComment?: string; createdAt: Date; updatedAt: Date;
}
const correctionSchema = new Schema<StaffAttendanceCorrectionRecord>({
  ...tenant,
  attendanceId: { type: Schema.Types.ObjectId, ref: 'StaffAttendance', required: true, index: true },
  employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true, index: true },
  oldValue: { type: Schema.Types.Mixed, required: true }, requestedValue: { type: Schema.Types.Mixed, required: true },
  reason: { type: String, required: true, trim: true, maxlength: 1000 },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
  requestedBy: { type: Schema.Types.ObjectId, required: true }, reviewedBy: Schema.Types.ObjectId, reviewedAt: Date,
  reviewComment: { type: String, trim: true, maxlength: 1000 },
}, { timestamps: true });
correctionSchema.index({ attendanceId: 1, status: 1 }, { unique: true, partialFilterExpression: { status: 'pending' } });
export const StaffAttendanceCorrectionModel = model<StaffAttendanceCorrectionRecord>('StaffAttendanceCorrection', correctionSchema);
