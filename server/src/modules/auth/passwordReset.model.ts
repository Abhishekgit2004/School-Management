import { model, Schema, type Types } from 'mongoose';
import { ACCOUNT_TYPES, type AccountType } from '../../enums/auth.enums.js';

export interface PasswordResetRecord {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  accountType: AccountType;
  tokenHash: string;
  expiresAt: Date;
  usedAt?: Date;
  requestedIp: string;
  createdAt: Date;
  updatedAt: Date;
}

const passwordResetSchema = new Schema<PasswordResetRecord>({
  userId: { type: Schema.Types.ObjectId, required: true, ref: 'User', index: true },
  accountType: { type: String, enum: ACCOUNT_TYPES, required: true },
  tokenHash: { type: String, required: true, select: false },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  usedAt: Date,
  requestedIp: { type: String, required: true },
}, { timestamps: true, versionKey: false });
export const PasswordResetModel = model<PasswordResetRecord>('PasswordResetToken', passwordResetSchema);
