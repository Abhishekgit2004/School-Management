import { model, Schema, type Types } from 'mongoose';

export interface AuditRecord {
  _id: Types.ObjectId;
  userId?: Types.ObjectId;
  sessionId?: Types.ObjectId;
  accountType?: string;
  action: string;
  resource: string;
  resourceId?: string;
  organisationId?: Types.ObjectId;
  schoolId?: Types.ObjectId;
  branchId?: Types.ObjectId;
  academicYearId?: Types.ObjectId;
  ipAddress: string;
  userAgent: string;
  requestId: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const auditSchema = new Schema<AuditRecord>({
  userId: { type: Schema.Types.ObjectId, index: true },
  sessionId: Schema.Types.ObjectId,
  accountType: String,
  action: { type: String, required: true, index: true },
  resource: { type: String, required: true, index: true },
  resourceId: String,
  organisationId: { type: Schema.Types.ObjectId, index: true },
  schoolId: { type: Schema.Types.ObjectId, index: true },
  branchId: { type: Schema.Types.ObjectId, index: true },
  academicYearId: { type: Schema.Types.ObjectId, index: true },
  ipAddress: { type: String, required: true },
  userAgent: { type: String, required: true },
  requestId: { type: String, required: true, index: true },
  metadata: { type: Schema.Types.Mixed },
  createdAt: { type: Date, default: Date.now, immutable: true },
}, { versionKey: false });
auditSchema.index({ organisationId: 1, branchId: 1, academicYearId: 1, createdAt: -1 });
export const AuditModel = model<AuditRecord>('AuditLog', auditSchema);
