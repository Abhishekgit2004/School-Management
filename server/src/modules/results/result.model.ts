import { model, Schema, type Types } from 'mongoose';

export interface SubjectResult {
  subjectId: Types.ObjectId;
  examScheduleId: Types.ObjectId;
  maximumMarks: number;
  passingMarks: number;
  obtainedMarks: number;
  grade: string;
  specialStatus: string;
  isPassed: boolean;
  teacherRemarks?: string;
}
const subjectResultSchema = new Schema<SubjectResult>({
  subjectId: { type: Schema.Types.ObjectId, required: true },
  examScheduleId: { type: Schema.Types.ObjectId, required: true },
  maximumMarks: { type: Number, required: true },
  passingMarks: { type: Number, required: true },
  obtainedMarks: { type: Number, required: true },
  grade: { type: String, required: true },
  specialStatus: { type: String, required: true },
  isPassed: { type: Boolean, required: true },
  teacherRemarks: { type: String, maxlength: 1000 },
}, { _id: false });

export interface ResultBatchRecord {
  _id: Types.ObjectId;
  organisationId: Types.ObjectId;
  schoolId: Types.ObjectId;
  branchId: Types.ObjectId;
  academicYearId: Types.ObjectId;
  examCycleId: Types.ObjectId;
  standardId: Types.ObjectId;
  classId: Types.ObjectId;
  divisionId: Types.ObjectId;
  status: 'generated'|'approved'|'published'|'superseded';
  generatedAt: Date;
  generatedBy: Types.ObjectId;
  approvedAt?: Date;
  approvedBy?: Types.ObjectId;
  publishedAt?: Date;
  publishedBy?: Types.ObjectId;
  isLocked: boolean;
  createdAt: Date;
  updatedAt: Date;
  version: number;
}
const batchSchema = new Schema<ResultBatchRecord>({
  organisationId: { type: Schema.Types.ObjectId, required: true, index: true },
  schoolId: { type: Schema.Types.ObjectId, required: true, index: true },
  branchId: { type: Schema.Types.ObjectId, required: true, index: true },
  academicYearId: { type: Schema.Types.ObjectId, required: true, index: true },
  examCycleId: { type: Schema.Types.ObjectId, required: true, index: true },
  standardId: { type: Schema.Types.ObjectId, required: true, index: true },
  classId: { type: Schema.Types.ObjectId, required: true, index: true },
  divisionId: { type: Schema.Types.ObjectId, required: true, index: true },
  status: { type: String, enum: ['generated','approved','published','superseded'], default: 'generated', index: true },
  generatedAt: { type: Date, required: true },
  generatedBy: { type: Schema.Types.ObjectId, required: true },
  approvedAt: Date, approvedBy: Schema.Types.ObjectId,
  publishedAt: Date, publishedBy: Schema.Types.ObjectId,
  isLocked: { type: Boolean, default: false, index: true },
}, { timestamps: true, versionKey: 'version' });
batchSchema.index({ examCycleId: 1, divisionId: 1, status: 1 }, { unique: true, partialFilterExpression: { status: { $in: ['generated','approved','published'] } } });

export interface StudentResultRecord {
  _id: Types.ObjectId;
  organisationId: Types.ObjectId;
  schoolId: Types.ObjectId;
  branchId: Types.ObjectId;
  academicYearId: Types.ObjectId;
  resultBatchId: Types.ObjectId;
  examCycleId: Types.ObjectId;
  studentId: Types.ObjectId;
  studentEnrollmentId: Types.ObjectId;
  standardId: Types.ObjectId;
  classId: Types.ObjectId;
  divisionId: Types.ObjectId;
  subjectResults: SubjectResult[];
  totalObtained: number;
  totalMaximum: number;
  percentage: number;
  overallGrade: string;
  isPassed: boolean;
  attendancePercentage: number;
  teacherRemarks?: string;
  promotionStatus: 'pending'|'promoted'|'detained'|'not_applicable';
  classAverage?: number;
  createdAt: Date;
  updatedAt: Date;
  version: number;
}
const resultSchema = new Schema<StudentResultRecord>({
  organisationId: { type: Schema.Types.ObjectId, required: true, index: true },
  schoolId: { type: Schema.Types.ObjectId, required: true, index: true },
  branchId: { type: Schema.Types.ObjectId, required: true, index: true },
  academicYearId: { type: Schema.Types.ObjectId, required: true, index: true },
  resultBatchId: { type: Schema.Types.ObjectId, required: true, index: true },
  examCycleId: { type: Schema.Types.ObjectId, required: true, index: true },
  studentId: { type: Schema.Types.ObjectId, required: true, index: true },
  studentEnrollmentId: { type: Schema.Types.ObjectId, required: true, index: true },
  standardId: { type: Schema.Types.ObjectId, required: true, index: true },
  classId: { type: Schema.Types.ObjectId, required: true, index: true },
  divisionId: { type: Schema.Types.ObjectId, required: true, index: true },
  subjectResults: { type: [subjectResultSchema], default: [] },
  totalObtained: { type: Number, required: true },
  totalMaximum: { type: Number, required: true },
  percentage: { type: Number, required: true, min: 0, max: 100 },
  overallGrade: { type: String, required: true },
  isPassed: { type: Boolean, required: true, index: true },
  attendancePercentage: { type: Number, default: 0, min: 0, max: 100 },
  teacherRemarks: { type: String, maxlength: 2000 },
  promotionStatus: { type: String, enum: ['pending','promoted','detained','not_applicable'], default: 'pending' },
  classAverage: Number,
}, { timestamps: true, versionKey: 'version' });
resultSchema.index({ resultBatchId: 1, studentId: 1 }, { unique: true });
resultSchema.index({ branchId: 1, academicYearId: 1, examCycleId: 1, studentId: 1 });

export interface ResultCorrectionRequestRecord {
  _id: Types.ObjectId;
  resultBatchId: Types.ObjectId;
  studentResultId: Types.ObjectId;
  studentId: Types.ObjectId;
  reason: string;
  proposedTeacherRemarks?: string;
  proposedPromotionStatus?: string;
  proposedSubjectId?: Types.ObjectId;
  proposedObtainedMarks?: number;
  status: 'pending'|'approved'|'rejected';
  requestedBy: Types.ObjectId;
  reviewedBy?: Types.ObjectId;
  reviewComment?: string;
  reviewedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  version: number;
}
const correctionSchema = new Schema<ResultCorrectionRequestRecord>({
  resultBatchId: { type: Schema.Types.ObjectId, required: true, index: true },
  studentResultId: { type: Schema.Types.ObjectId, required: true, index: true },
  studentId: { type: Schema.Types.ObjectId, required: true, index: true },
  reason: { type: String, required: true, trim: true, maxlength: 1500 },
  proposedTeacherRemarks: { type: String, trim: true, maxlength: 2000 },
  proposedPromotionStatus: { type: String, enum: ['pending','promoted','detained','not_applicable'] },
  proposedSubjectId: { type: Schema.Types.ObjectId, index: true },
  proposedObtainedMarks: { type: Number, min: 0 },
  status: { type: String, enum: ['pending','approved','rejected'], default: 'pending', index: true },
  requestedBy: { type: Schema.Types.ObjectId, required: true },
  reviewedBy: Schema.Types.ObjectId,
  reviewComment: { type: String, maxlength: 1500 },
  reviewedAt: Date,
}, { timestamps: true, versionKey: 'version' });
correctionSchema.index({ studentResultId: 1, status: 1 }, { unique: true, partialFilterExpression: { status: 'pending' } });

export const ResultBatchModel = model<ResultBatchRecord>('ResultBatch', batchSchema);
export const StudentResultModel = model<StudentResultRecord>('StudentResult', resultSchema);
export const ResultCorrectionRequestModel = model<ResultCorrectionRequestRecord>('ResultCorrectionRequest', correctionSchema);
