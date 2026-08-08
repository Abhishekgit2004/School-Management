import { model, Schema, type Types } from 'mongoose';
export interface OutboxEventRecord {
    _id: Types.ObjectId;
    organisationId?: Types.ObjectId;
    schoolId?: Types.ObjectId;
    branchId?: Types.ObjectId;
    academicYearId?: Types.ObjectId;
    eventType: string;
    aggregateType: string;
    aggregateId: Types.ObjectId;
    payload: Record<string, unknown>;
    status: 'pending' | 'processing' | 'completed' | 'failed';
    attempts: number;
    availableAt: Date;
    processedAt?: Date;
    lastError?: string;
    createdAt: Date;
    updatedAt: Date;
}
const schema = new Schema<OutboxEventRecord>({ organisationId: { type: Schema.Types.ObjectId, index: true }, schoolId: { type: Schema.Types.ObjectId, index: true }, branchId: { type: Schema.Types.ObjectId, index: true }, academicYearId: { type: Schema.Types.ObjectId, index: true }, eventType: { type: String, required: true, trim: true, index: true }, aggregateType: { type: String, required: true, trim: true }, aggregateId: { type: Schema.Types.ObjectId, required: true, index: true }, payload: { type: Schema.Types.Mixed, required: true }, status: { type: String, enum: ['pending', 'processing', 'completed', 'failed'], default: 'pending', index: true }, attempts: { type: Number, default: 0, min: 0 }, availableAt: { type: Date, default: Date.now, index: true }, processedAt: Date, lastError: { type: String, trim: true, maxlength: 2000 } }, { timestamps: true });
schema.index({ status: 1, availableAt: 1, createdAt: 1 });
schema.index({ aggregateType: 1, aggregateId: 1, eventType: 1 });
export const OutboxEventModel = model<OutboxEventRecord>('OutboxEvent', schema);
