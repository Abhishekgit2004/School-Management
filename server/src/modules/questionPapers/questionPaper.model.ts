import { model, Schema, type Types } from 'mongoose';

export const QUESTION_PAPER_STATUSES = [
  'draft','subject_head_approved','exam_coordinator_approved','principal_approved','locked',
] as const;

export interface QuestionPaperRecord {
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
  title: string;
  releaseAt: Date;
  status: typeof QUESTION_PAPER_STATUSES[number];
  currentVersionNumber: number;
  finalVersionId?: Types.ObjectId;
  lockedAt?: Date;
  lockedBy?: Types.ObjectId;
  approvalHistory: Array<{ action: string; by: Types.ObjectId; at: Date; comment?: string }>;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  isDeleted: boolean;
  deletedAt?: Date;
  deletedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
  version: number;
}
const approvalSchema = new Schema({
  action: { type: String, required: true },
  by: { type: Schema.Types.ObjectId, required: true },
  at: { type: Date, required: true },
  comment: { type: String, trim: true, maxlength: 1000 },
}, { _id: false });
const paperSchema = new Schema<QuestionPaperRecord>({
  organisationId: { type: Schema.Types.ObjectId, required: true, index: true },
  schoolId: { type: Schema.Types.ObjectId, required: true, index: true },
  branchId: { type: Schema.Types.ObjectId, required: true, index: true },
  academicYearId: { type: Schema.Types.ObjectId, required: true, index: true },
  examCycleId: { type: Schema.Types.ObjectId, required: true, ref: 'ExamCycle', index: true },
  examScheduleId: { type: Schema.Types.ObjectId, required: true, ref: 'ExamSchedule', unique: true },
  standardId: { type: Schema.Types.ObjectId, required: true, index: true },
  classId: { type: Schema.Types.ObjectId, required: true, index: true },
  divisionId: { type: Schema.Types.ObjectId, required: true, index: true },
  subjectId: { type: Schema.Types.ObjectId, required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 180 },
  releaseAt: { type: Date, required: true, index: true },
  status: { type: String, enum: QUESTION_PAPER_STATUSES, default: 'draft', index: true },
  currentVersionNumber: { type: Number, default: 0, min: 0 },
  finalVersionId: { type: Schema.Types.ObjectId, ref: 'QuestionPaperVersion' },
  lockedAt: Date,
  lockedBy: Schema.Types.ObjectId,
  approvalHistory: { type: [approvalSchema], default: [] },
  createdBy: Schema.Types.ObjectId,
  updatedBy: Schema.Types.ObjectId,
  isDeleted: { type: Boolean, default: false, index: true },
  deletedAt: Date,
  deletedBy: Schema.Types.ObjectId,
}, { timestamps: true, versionKey: 'version' });
paperSchema.index({ branchId: 1, academicYearId: 1, examCycleId: 1, subjectId: 1, status: 1 });

export interface QuestionPaperVersionRecord {
  _id: Types.ObjectId;
  questionPaperId: Types.ObjectId;
  versionNumber: number;
  questionPaperFileId: Types.ObjectId;
  answerKeyFileId?: Types.ObjectId;
  markingSchemeFileId?: Types.ObjectId;
  blueprintFileId?: Types.ObjectId;
  notes?: string;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}
const versionSchema = new Schema<QuestionPaperVersionRecord>({
  questionPaperId: { type: Schema.Types.ObjectId, required: true, ref: 'QuestionPaper', index: true },
  versionNumber: { type: Number, required: true, min: 1 },
  questionPaperFileId: { type: Schema.Types.ObjectId, required: true, ref: 'FileAsset' },
  answerKeyFileId: { type: Schema.Types.ObjectId, ref: 'FileAsset' },
  markingSchemeFileId: { type: Schema.Types.ObjectId, ref: 'FileAsset' },
  blueprintFileId: { type: Schema.Types.ObjectId, ref: 'FileAsset' },
  notes: { type: String, trim: true, maxlength: 1500 },
  createdBy: { type: Schema.Types.ObjectId, required: true },
}, { timestamps: true, versionKey: false });
versionSchema.index({ questionPaperId: 1, versionNumber: 1 }, { unique: true });

export interface QuestionPaperAccessLogRecord {
  _id: Types.ObjectId;
  questionPaperId: Types.ObjectId;
  fileAssetId?: Types.ObjectId;
  userId: Types.ObjectId;
  action: 'download'|'print';
  ipAddress?: string;
  userAgent?: string;
  createdAt: Date;
  updatedAt: Date;
}
const accessSchema = new Schema<QuestionPaperAccessLogRecord>({
  questionPaperId: { type: Schema.Types.ObjectId, required: true, index: true },
  fileAssetId: { type: Schema.Types.ObjectId, index: true },
  userId: { type: Schema.Types.ObjectId, required: true, index: true },
  action: { type: String, enum: ['download','print'], required: true, index: true },
  ipAddress: { type: String, maxlength: 100 },
  userAgent: { type: String, maxlength: 500 },
}, { timestamps: true, versionKey: false });
accessSchema.index({ questionPaperId: 1, createdAt: -1 });

export const QuestionPaperModel = model<QuestionPaperRecord>('QuestionPaper', paperSchema);
export const QuestionPaperVersionModel = model<QuestionPaperVersionRecord>('QuestionPaperVersion', versionSchema);
export const QuestionPaperAccessLogModel = model<QuestionPaperAccessLogRecord>('QuestionPaperAccessLog', accessSchema);
