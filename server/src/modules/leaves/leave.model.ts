import { model, Schema, type Types } from 'mongoose';

const tenant = {
  organisationId: { type: Schema.Types.ObjectId, required: true, index: true },
  schoolId: { type: Schema.Types.ObjectId, required: true, index: true },
  branchId: { type: Schema.Types.ObjectId, required: true, index: true },
  academicYearId: { type: Schema.Types.ObjectId, required: true, index: true },
};

export const LEAVE_REQUEST_STATUSES = ['draft','submitted','manager_approved','principal_approved','hr_verified','rejected','cancelled'] as const;
export const LEAVE_DAY_PARTS = ['full_day','first_half','second_half'] as const;

export interface LeaveTypeRecord {
  _id: Types.ObjectId; organisationId: Types.ObjectId; schoolId: Types.ObjectId; branchId: Types.ObjectId;
  name: string; code: string; annualQuota: number; paid: boolean; carryForward: boolean; requiresDocument: boolean;
  applicableEmployeeTypes: Array<'teacher'|'staff'>; isActive: boolean; createdBy: Types.ObjectId; updatedBy?: Types.ObjectId;
  createdAt: Date; updatedAt: Date;
}
const leaveTypeSchema = new Schema<LeaveTypeRecord>({
  organisationId: tenant.organisationId, schoolId: tenant.schoolId, branchId: tenant.branchId,
  name: { type: String, required: true, trim: true, maxlength: 100 },
  code: { type: String, required: true, trim: true, uppercase: true, maxlength: 30 },
  annualQuota: { type: Number, required: true, min: 0, max: 365 }, paid: { type: Boolean, default: true },
  carryForward: { type: Boolean, default: false }, requiresDocument: { type: Boolean, default: false },
  applicableEmployeeTypes: [{ type: String, enum: ['teacher','staff'], required: true }],
  isActive: { type: Boolean, default: true, index: true }, createdBy: { type: Schema.Types.ObjectId, required: true }, updatedBy: Schema.Types.ObjectId,
}, { timestamps: true });
leaveTypeSchema.index({ branchId: 1, code: 1 }, { unique: true });
export const LeaveTypeModel = model<LeaveTypeRecord>('LeaveType', leaveTypeSchema);

export interface LeaveBalanceRecord {
  _id: Types.ObjectId; organisationId: Types.ObjectId; schoolId: Types.ObjectId; branchId: Types.ObjectId; academicYearId: Types.ObjectId;
  employeeId: Types.ObjectId; leaveTypeId: Types.ObjectId; allocated: number; used: number; pending: number; carriedForward: number;
  createdBy: Types.ObjectId; updatedBy?: Types.ObjectId; createdAt: Date; updatedAt: Date;
}
const leaveBalanceSchema = new Schema<LeaveBalanceRecord>({
  ...tenant,
  employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true, index: true },
  leaveTypeId: { type: Schema.Types.ObjectId, ref: 'LeaveType', required: true, index: true },
  allocated: { type: Number, required: true, min: 0 }, used: { type: Number, default: 0, min: 0 },
  pending: { type: Number, default: 0, min: 0 }, carriedForward: { type: Number, default: 0, min: 0 },
  createdBy: { type: Schema.Types.ObjectId, required: true }, updatedBy: Schema.Types.ObjectId,
}, { timestamps: true });
leaveBalanceSchema.index({ branchId: 1, academicYearId: 1, employeeId: 1, leaveTypeId: 1 }, { unique: true });
export const LeaveBalanceModel = model<LeaveBalanceRecord>('LeaveBalance', leaveBalanceSchema);

export interface LeaveRequestRecord {
  _id: Types.ObjectId; organisationId: Types.ObjectId; schoolId: Types.ObjectId; branchId: Types.ObjectId; academicYearId: Types.ObjectId;
  requestNumber: string; employeeId: Types.ObjectId; leaveTypeId: Types.ObjectId; startDate: Date; endDate: Date;
  dayPart: typeof LEAVE_DAY_PARTS[number]; totalDays: number; reason: string; emergencyContact?: string; attachmentFileIds: Types.ObjectId[];
  status: typeof LEAVE_REQUEST_STATUSES[number]; reportingManagerId?: Types.ObjectId; substituteRequired: boolean;
  reviewHistory: Array<{ stage: string; action: string; by: Types.ObjectId; at: Date; comment?: string }>;
  createdBy: Types.ObjectId; updatedBy?: Types.ObjectId; createdAt: Date; updatedAt: Date; version: number;
}
const leaveRequestSchema = new Schema<LeaveRequestRecord>({
  ...tenant,
  requestNumber: { type: String, required: true, trim: true, uppercase: true },
  employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true, index: true },
  leaveTypeId: { type: Schema.Types.ObjectId, ref: 'LeaveType', required: true, index: true },
  startDate: { type: Date, required: true, index: true }, endDate: { type: Date, required: true, index: true },
  dayPart: { type: String, enum: LEAVE_DAY_PARTS, default: 'full_day' }, totalDays: { type: Number, required: true, min: 0.5, max: 365 },
  reason: { type: String, required: true, trim: true, minlength: 5, maxlength: 1500 },
  emergencyContact: { type: String, trim: true, maxlength: 30 }, attachmentFileIds: [{ type: Schema.Types.ObjectId, ref: 'FileAsset' }],
  status: { type: String, enum: LEAVE_REQUEST_STATUSES, default: 'submitted', index: true },
  reportingManagerId: { type: Schema.Types.ObjectId, ref: 'Employee' }, substituteRequired: { type: Boolean, default: false },
  reviewHistory: [{ stage: { type: String, required: true }, action: { type: String, required: true }, by: { type: Schema.Types.ObjectId, required: true }, at: { type: Date, required: true }, comment: { type: String, maxlength: 1000 }, _id: false }],
  createdBy: { type: Schema.Types.ObjectId, required: true }, updatedBy: Schema.Types.ObjectId,
}, { timestamps: true, versionKey: 'version' });
leaveRequestSchema.index({ branchId: 1, academicYearId: 1, requestNumber: 1 }, { unique: true });
leaveRequestSchema.index({ branchId: 1, employeeId: 1, startDate: 1, endDate: 1, status: 1 });
export const LeaveRequestModel = model<LeaveRequestRecord>('LeaveRequest', leaveRequestSchema);
