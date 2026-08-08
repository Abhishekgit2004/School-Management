import { model, Schema, type Types } from 'mongoose';

export const MARKSHEET_STATUSES = ['draft','submitted','verified','locked'] as const;
export const MARK_SPECIAL_STATUSES = ['normal','absent','medical','exempted','malpractice'] as const;

export interface MarksheetRecord {
  _id: Types.ObjectId;
  organisationId: Types.ObjectId;
  schoolId: Types.ObjectId;
  branchId: Types.ObjectId;
  academicYearId: Types.ObjectId;
  examCycleId: Types.ObjectId;
  examScheduleId: Types.ObjectId;
  standardId: Types.ObjectId;
  classId: Types.ObjectId;
  divisionId: Types.ObjectId;
  subjectId: Types.ObjectId;
  teacherEmployeeId: Types.ObjectId;
  status: typeof MARKSHEET_STATUSES[number];
  submittedAt?: Date;
  submittedBy?: Types.ObjectId;
  verifiedAt?: Date;
  verifiedBy?: Types.ObjectId;
  lockedAt?: Date;
  lockedBy?: Types.ObjectId;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
  version: number;
}
const marksheetSchema = new Schema<MarksheetRecord>({
  organisationId: { type: Schema.Types.ObjectId, required: true, index: true },
  schoolId: { type: Schema.Types.ObjectId, required: true, index: true },
  branchId: { type: Schema.Types.ObjectId, required: true, index: true },
  academicYearId: { type: Schema.Types.ObjectId, required: true, index: true },
  examCycleId: { type: Schema.Types.ObjectId, required: true, index: true },
  examScheduleId: { type: Schema.Types.ObjectId, required: true, unique: true, index: true },
  standardId: { type: Schema.Types.ObjectId, required: true, index: true },
  classId: { type: Schema.Types.ObjectId, required: true, index: true },
  divisionId: { type: Schema.Types.ObjectId, required: true, index: true },
  subjectId: { type: Schema.Types.ObjectId, required: true, index: true },
  teacherEmployeeId: { type: Schema.Types.ObjectId, required: true, index: true },
  status: { type: String, enum: MARKSHEET_STATUSES, default: 'draft', index: true },
  submittedAt: Date, submittedBy: Schema.Types.ObjectId,
  verifiedAt: Date, verifiedBy: Schema.Types.ObjectId,
  lockedAt: Date, lockedBy: Schema.Types.ObjectId,
  createdBy: Schema.Types.ObjectId, updatedBy: Schema.Types.ObjectId,
  isDeleted: { type: Boolean, default: false, index: true },
}, { timestamps: true, versionKey: 'version' });
marksheetSchema.index({ branchId: 1, academicYearId: 1, examCycleId: 1, divisionId: 1, status: 1 });

export interface StudentMarkRecord {
  _id: Types.ObjectId;
  organisationId: Types.ObjectId;
  schoolId: Types.ObjectId;
  branchId: Types.ObjectId;
  academicYearId: Types.ObjectId;
  marksheetId: Types.ObjectId;
  examCycleId: Types.ObjectId;
  examScheduleId: Types.ObjectId;
  studentId: Types.ObjectId;
  studentEnrollmentId: Types.ObjectId;
  subjectId: Types.ObjectId;
  theoryMarks: number;
  practicalMarks: number;
  internalMarks: number;
  graceMarks: number;
  totalMarks: number;
  specialStatus: typeof MARK_SPECIAL_STATUSES[number];
  teacherRemarks?: string;
  isPassed: boolean;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
  version: number;
}
const markSchema = new Schema<StudentMarkRecord>({
  organisationId: { type: Schema.Types.ObjectId, required: true, index: true },
  schoolId: { type: Schema.Types.ObjectId, required: true, index: true },
  branchId: { type: Schema.Types.ObjectId, required: true, index: true },
  academicYearId: { type: Schema.Types.ObjectId, required: true, index: true },
  marksheetId: { type: Schema.Types.ObjectId, required: true, ref: 'Marksheet', index: true },
  examCycleId: { type: Schema.Types.ObjectId, required: true, index: true },
  examScheduleId: { type: Schema.Types.ObjectId, required: true, index: true },
  studentId: { type: Schema.Types.ObjectId, required: true, index: true },
  studentEnrollmentId: { type: Schema.Types.ObjectId, required: true, index: true },
  subjectId: { type: Schema.Types.ObjectId, required: true, index: true },
  theoryMarks: { type: Number, default: 0, min: 0 },
  practicalMarks: { type: Number, default: 0, min: 0 },
  internalMarks: { type: Number, default: 0, min: 0 },
  graceMarks: { type: Number, default: 0, min: 0 },
  totalMarks: { type: Number, required: true, min: 0 },
  specialStatus: { type: String, enum: MARK_SPECIAL_STATUSES, default: 'normal', index: true },
  teacherRemarks: { type: String, trim: true, maxlength: 1000 },
  isPassed: { type: Boolean, required: true, index: true },
  createdBy: Schema.Types.ObjectId, updatedBy: Schema.Types.ObjectId,
}, { timestamps: true, versionKey: 'version' });
markSchema.index({ marksheetId: 1, studentId: 1 }, { unique: true });
markSchema.index({ branchId: 1, academicYearId: 1, examCycleId: 1, studentId: 1, subjectId: 1 });

export interface MarksCorrectionRequestRecord {
  _id: Types.ObjectId;
  organisationId: Types.ObjectId;
  schoolId: Types.ObjectId;
  branchId: Types.ObjectId;
  academicYearId: Types.ObjectId;
  marksheetId: Types.ObjectId;
  studentMarkId: Types.ObjectId;
  studentId: Types.ObjectId;
  oldValues: Record<string, unknown>;
  requestedValues: Record<string, unknown>;
  reason: string;
  status: 'pending'|'approved'|'rejected'|'cancelled';
  requestedBy: Types.ObjectId;
  reviewedBy?: Types.ObjectId;
  reviewComment?: string;
  reviewedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  version: number;
}
const correctionSchema = new Schema<MarksCorrectionRequestRecord>({
  organisationId: { type: Schema.Types.ObjectId, required: true, index: true },
  schoolId: { type: Schema.Types.ObjectId, required: true, index: true },
  branchId: { type: Schema.Types.ObjectId, required: true, index: true },
  academicYearId: { type: Schema.Types.ObjectId, required: true, index: true },
  marksheetId: { type: Schema.Types.ObjectId, required: true, index: true },
  studentMarkId: { type: Schema.Types.ObjectId, required: true, index: true },
  studentId: { type: Schema.Types.ObjectId, required: true, index: true },
  oldValues: { type: Schema.Types.Mixed, required: true },
  requestedValues: { type: Schema.Types.Mixed, required: true },
  reason: { type: String, required: true, trim: true, maxlength: 1500 },
  status: { type: String, enum: ['pending','approved','rejected','cancelled'], default: 'pending', index: true },
  requestedBy: { type: Schema.Types.ObjectId, required: true },
  reviewedBy: Schema.Types.ObjectId,
  reviewComment: { type: String, trim: true, maxlength: 1500 },
  reviewedAt: Date,
}, { timestamps: true, versionKey: 'version' });
correctionSchema.index({ studentMarkId: 1, status: 1 }, { unique: true, partialFilterExpression: { status: 'pending' } });

export const MarksheetModel = model<MarksheetRecord>('Marksheet', marksheetSchema);
export const StudentMarkModel = model<StudentMarkRecord>('StudentMark', markSchema);
export const MarksCorrectionRequestModel = model<MarksCorrectionRequestRecord>('MarksCorrectionRequest', correctionSchema);
