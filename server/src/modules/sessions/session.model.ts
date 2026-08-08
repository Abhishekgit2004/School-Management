import { model, Schema } from 'mongoose';
import { ACCOUNT_TYPES, SESSION_REVOCATION_REASONS } from '../../enums/auth.enums.js';
import type { SessionRecord } from './session.types.js';

const sessionSchema = new Schema<SessionRecord>({
  userId: { type: Schema.Types.ObjectId, required: true, index: true, ref: 'User' },
  accountType: { type: String, enum: ACCOUNT_TYPES, required: true, index: true },
  tokenFamilyId: { type: String, required: true, index: true },
  refreshTokenHash: { type: String, required: true, select: false },
  previousRefreshTokenHash: { type: String, select: false },
  previousValidUntil: Date,
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  lastUsedAt: { type: Date, required: true },
  ipAddress: { type: String, required: true, maxlength: 100 },
  userAgent: { type: String, required: true, maxlength: 1000 },
  deviceLabel: { type: String, required: true, maxlength: 200 },
  revokedAt: Date,
  revokedReason: { type: String, enum: SESSION_REVOCATION_REASONS },
  reuseDetectedAt: Date,
}, { timestamps: true, versionKey: 'version' });

sessionSchema.index({ userId: 1, revokedAt: 1, expiresAt: 1 });
export const SessionModel = model<SessionRecord>('Session', sessionSchema);
