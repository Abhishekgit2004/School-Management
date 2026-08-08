import { model, Schema, type Types } from 'mongoose';

export const WARNING_TYPES = ['low_attendance','late_coming','homework_incomplete','poor_academic_performance','misconduct','uniform_issue','fees_overdue','examination_issue','transport_issue','other'] as const;
export const WARNING_STATUSES = ['observation','pending_review','approved','rejected','acknowledged','resolved','escalated'] as const;
export const WARNING_SEVERITIES = ['low','medium','high','critical'] as const;

export interface WarningRecord {
  _id: Types.ObjectId;
  organisationId: Types.ObjectId;
  schoolId: Types.ObjectId;
  branchId: Types.ObjectId;
  academicYearId: Types.ObjectId;
  studentId: Types.ObjectId;
  standardId: Types.ObjectId;
  classId: Types.ObjectId;
  divisionId: Types.ObjectId;
  type: typeof WARNING_TYPES[number];
  severity: typeof WARNING_SEVERITIES[number];
  title: string;
  description: string;
  observationDate: Date;
  status: typeof WARNING_STATUSES[number];
  createdBy: Types.ObjectId;
  reviewedBy?: Types.ObjectId;
  reviewedAt?: Date;
  reviewComment?: string;
  parentNotificationRequired: boolean;
  acknowledgedByGuardianId?: Types.ObjectId;
  acknowledgedAt?: Date;
  correctiveAction?: string;
  followUpDate?: Date;
  resolutionNotes?: string;
  resolvedBy?: Types.ObjectId;
  resolvedAt?: Date;
  escalationLevel: number;
  attachmentFileIds: Types.ObjectId[];
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
  version: number;
}

const tenant = {
  organisationId: { type: Schema.Types.ObjectId, required: true, index: true },
  schoolId: { type: Schema.Types.ObjectId, required: true, index: true },
  branchId: { type: Schema.Types.ObjectId, required: true, index: true },
  academicYearId: { type: Schema.Types.ObjectId, required: true, index: true },
};

const schema = new Schema<WarningRecord>({
  ...tenant,
  studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
  standardId: { type: Schema.Types.ObjectId, ref: 'Standard', required: true, index: true },
  classId: { type: Schema.Types.ObjectId, ref: 'Class', required: true, index: true },
  divisionId: { type: Schema.Types.ObjectId, ref: 'Division', required: true, index: true },
  type: { type: String, enum: WARNING_TYPES, required: true, index: true },
  severity: { type: String, enum: WARNING_SEVERITIES, default: 'medium', index: true },
  title: { type: String, required: true, trim: true, maxlength: 180 },
  description: { type: String, required: true, trim: true, maxlength: 3000 },
  observationDate: { type: Date, required: true, index: true },
  status: { type: String, enum: WARNING_STATUSES, default: 'observation', index: true },
  createdBy: { type: Schema.Types.ObjectId, required: true, index: true },
  reviewedBy: Schema.Types.ObjectId,
  reviewedAt: Date,
  reviewComment: { type: String, trim: true, maxlength: 1000 },
  parentNotificationRequired: { type: Boolean, default: true },
  acknowledgedByGuardianId: { type: Schema.Types.ObjectId, ref: 'Guardian' },
  acknowledgedAt: Date,
  correctiveAction: { type: String, trim: true, maxlength: 1500 },
  followUpDate: { type: Date, index: true },
  resolutionNotes: { type: String, trim: true, maxlength: 2000 },
  resolvedBy: Schema.Types.ObjectId,
  resolvedAt: Date,
  escalationLevel: { type: Number, min: 0, max: 5, default: 0 },
  attachmentFileIds: [{ type: Schema.Types.ObjectId, ref: 'FileAsset' }],
  isDeleted: { type: Boolean, default: false, index: true },
}, { timestamps: true, versionKey: 'version' });

schema.index({ branchId: 1, academicYearId: 1, divisionId: 1, status: 1, observationDate: -1 });
schema.index({ studentId: 1, status: 1, observationDate: -1 });
export const WarningModel = model<WarningRecord>('Warning', schema);

export interface WarningActionRecord {
  _id: Types.ObjectId;
  warningId: Types.ObjectId;
  organisationId: Types.ObjectId;
  branchId: Types.ObjectId;
  action: string;
  fromStatus?: string;
  toStatus?: string;
  comment?: string;
  actedBy: Types.ObjectId;
  createdAt: Date;
}
const actionSchema = new Schema<WarningActionRecord>({
  warningId: { type: Schema.Types.ObjectId, ref: 'Warning', required: true, index: true },
  organisationId: { type: Schema.Types.ObjectId, required: true, index: true },
  branchId: { type: Schema.Types.ObjectId, required: true, index: true },
  action: { type: String, required: true, maxlength: 80 },
  fromStatus: String,
  toStatus: String,
  comment: { type: String, maxlength: 1500 },
  actedBy: { type: Schema.Types.ObjectId, required: true },
}, { timestamps: { createdAt: true, updatedAt: false } });
actionSchema.index({ warningId: 1, createdAt: 1 });
export const WarningActionModel = model<WarningActionRecord>('WarningAction', actionSchema);
