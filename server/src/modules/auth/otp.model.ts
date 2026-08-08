import { model, Schema, type Types } from 'mongoose';

export interface OtpChallengeRecord {
  _id: Types.ObjectId;
  normalizedMobileNumber: string;
  accountType: 'parent';
  purpose: 'login';
  otpHash: string;
  attempts: number;
  maxAttempts: number;
  expiresAt: Date;
  consumedAt?: Date;
  requestedIp: string;
  userAgent: string;
  createdAt: Date;
  updatedAt: Date;
}

const otpChallengeSchema = new Schema<OtpChallengeRecord>({
  normalizedMobileNumber: { type: String, required: true, index: true },
  accountType: { type: String, enum: ['parent'], required: true },
  purpose: { type: String, enum: ['login'], required: true },
  otpHash: { type: String, required: true, select: false },
  attempts: { type: Number, default: 0, min: 0 },
  maxAttempts: { type: Number, required: true },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  consumedAt: Date,
  requestedIp: { type: String, required: true },
  userAgent: { type: String, required: true },
}, { timestamps: true, versionKey: false });

otpChallengeSchema.index({ normalizedMobileNumber: 1, createdAt: -1 });
export const OtpChallengeModel = model<OtpChallengeRecord>('OtpChallenge', otpChallengeSchema);
