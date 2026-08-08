import { model, Schema, type Types } from 'mongoose';

export const EXAM_TYPES = [
  'weekly_test','unit_test','monthly_test','internal_assessment','oral','practical',
  'project','semester','term_examination','preliminary_examination','final_examination',
] as const;
export const EXAM_CYCLE_STATUSES = ['draft','published','completed','cancelled'] as const;
export const EXAM_SCHEDULE_STATUSES = ['draft','published','rescheduled','cancelled','completed'] as const;

export interface GradeRule {
  minimumPercentage: number;
  grade: string;
  remark?: string;
}
export interface ExamCycleRecord {
  _id: Types.ObjectId;
  organisationId: Types.ObjectId;
  schoolId: Types.ObjectId;
  branchId: Types.ObjectId;
  academicYearId: Types.ObjectId;
  termId?: Types.ObjectId;
  name: string;
  code: string;
  examType: typeof EXAM_TYPES[number];
  standardIds: Types.ObjectId[];
  divisionIds: Types.ObjectId[];
  startDate: Date;
  endDate: Date;
  resultPublicationDate?: Date;
  gradeRules: GradeRule[];
  status: typeof EXAM_CYCLE_STATUSES[number];
  publishedAt?: Date;
  publishedBy?: Types.ObjectId;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  isDeleted: boolean;
  deletedAt?: Date;
  deletedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
  version: number;
}
const gradeRuleSchema = new Schema<GradeRule>({
  minimumPercentage: { type: Number, required: true, min: 0, max: 100 },
  grade: { type: String, required: true, trim: true, maxlength: 20 },
  remark: { type: String, trim: true, maxlength: 120 },
}, { _id: false });
const examCycleSchema = new Schema<ExamCycleRecord>({
  organisationId: { type: Schema.Types.ObjectId, required: true, index: true },
  schoolId: { type: Schema.Types.ObjectId, required: true, index: true },
  branchId: { type: Schema.Types.ObjectId, required: true, index: true },
  academicYearId: { type: Schema.Types.ObjectId, required: true, index: true },
  termId: { type: Schema.Types.ObjectId, ref: 'Term', index: true },
  name: { type: String, required: true, trim: true, maxlength: 150 },
  code: { type: String, required: true, trim: true, uppercase: true, maxlength: 40 },
  examType: { type: String, enum: EXAM_TYPES, required: true, index: true },
  standardIds: [{ type: Schema.Types.ObjectId, required: true }],
  divisionIds: [{ type: Schema.Types.ObjectId }],
  startDate: { type: Date, required: true, index: true },
  endDate: { type: Date, required: true, index: true },
  resultPublicationDate: Date,
  gradeRules: { type: [gradeRuleSchema], default: [] },
  status: { type: String, enum: EXAM_CYCLE_STATUSES, default: 'draft', index: true },
  publishedAt: Date,
  publishedBy: Schema.Types.ObjectId,
  createdBy: Schema.Types.ObjectId,
  updatedBy: Schema.Types.ObjectId,
  isDeleted: { type: Boolean, default: false, index: true },
  deletedAt: Date,
  deletedBy: Schema.Types.ObjectId,
}, { timestamps: true, versionKey: 'version' });
examCycleSchema.index({ branchId: 1, academicYearId: 1, code: 1 }, { unique: true, partialFilterExpression: { isDeleted: false } });
examCycleSchema.index({ branchId: 1, academicYearId: 1, status: 1, startDate: 1 });

export interface ExamScheduleRecord {
  _id: Types.ObjectId;
  organisationId: Types.ObjectId;
  schoolId: Types.ObjectId;
  branchId: Types.ObjectId;
  academicYearId: Types.ObjectId;
  examCycleId: Types.ObjectId;
  termId?: Types.ObjectId;
  standardId: Types.ObjectId;
  classId: Types.ObjectId;
  divisionId: Types.ObjectId;
  subjectId: Types.ObjectId;
  examDate: Date;
  startTime: string;
  endTime: string;
  room?: string;
  invigilatorEmployeeId?: Types.ObjectId;
  maximumMarks: number;
  passingMarks: number;
  theoryMaximumMarks: number;
  practicalMaximumMarks: number;
  internalMaximumMarks: number;
  status: typeof EXAM_SCHEDULE_STATUSES[number];
  rescheduledFromId?: Types.ObjectId;
  instructions?: string;
  publishedAt?: Date;
  publishedBy?: Types.ObjectId;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  isDeleted: boolean;
  deletedAt?: Date;
  deletedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
  version: number;
}
const examScheduleSchema = new Schema<ExamScheduleRecord>({
  organisationId: { type: Schema.Types.ObjectId, required: true, index: true },
  schoolId: { type: Schema.Types.ObjectId, required: true, index: true },
  branchId: { type: Schema.Types.ObjectId, required: true, index: true },
  academicYearId: { type: Schema.Types.ObjectId, required: true, index: true },
  examCycleId: { type: Schema.Types.ObjectId, required: true, ref: 'ExamCycle', index: true },
  termId: { type: Schema.Types.ObjectId, ref: 'Term', index: true },
  standardId: { type: Schema.Types.ObjectId, required: true, index: true },
  classId: { type: Schema.Types.ObjectId, required: true, index: true },
  divisionId: { type: Schema.Types.ObjectId, required: true, index: true },
  subjectId: { type: Schema.Types.ObjectId, required: true, index: true },
  examDate: { type: Date, required: true, index: true },
  startTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  endTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  room: { type: String, trim: true, maxlength: 80 },
  invigilatorEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', index: true },
  maximumMarks: { type: Number, required: true, min: 1, max: 1000 },
  passingMarks: { type: Number, required: true, min: 0, max: 1000 },
  theoryMaximumMarks: { type: Number, default: 0, min: 0, max: 1000 },
  practicalMaximumMarks: { type: Number, default: 0, min: 0, max: 1000 },
  internalMaximumMarks: { type: Number, default: 0, min: 0, max: 1000 },
  status: { type: String, enum: EXAM_SCHEDULE_STATUSES, default: 'draft', index: true },
  rescheduledFromId: { type: Schema.Types.ObjectId, ref: 'ExamSchedule' },
  instructions: { type: String, trim: true, maxlength: 3000 },
  publishedAt: Date,
  publishedBy: Schema.Types.ObjectId,
  createdBy: Schema.Types.ObjectId,
  updatedBy: Schema.Types.ObjectId,
  isDeleted: { type: Boolean, default: false, index: true },
  deletedAt: Date,
  deletedBy: Schema.Types.ObjectId,
}, { timestamps: true, versionKey: 'version' });
examScheduleSchema.index(
  { examCycleId: 1, divisionId: 1, subjectId: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false, status: { $ne: 'cancelled' } } },
);
examScheduleSchema.index({ branchId: 1, examDate: 1, startTime: 1, endTime: 1, room: 1, status: 1 });
examScheduleSchema.index({ branchId: 1, examDate: 1, startTime: 1, invigilatorEmployeeId: 1, status: 1 });

export const ExamCycleModel = model<ExamCycleRecord>('ExamCycle', examCycleSchema);
export const ExamScheduleModel = model<ExamScheduleRecord>('ExamSchedule', examScheduleSchema);
