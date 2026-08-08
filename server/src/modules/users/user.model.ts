import { model, Schema } from 'mongoose';
import { ACCOUNT_TYPES, SUPPORTED_LANGUAGES, USER_STATUSES } from '../../enums/auth.enums.js';
import type { UserRecord } from './user.types.js';

const userSchema = new Schema<UserRecord>({
  firstName: { type: String, required: true, trim: true, maxlength: 80 },
  lastName: { type: String, required: true, trim: true, maxlength: 80 },
  displayName: { type: String, required: true, trim: true, maxlength: 170 },
  email: { type: String, trim: true, maxlength: 254 },
  normalizedEmail: { type: String, trim: true, lowercase: true, select: false },
  mobileNumber: { type: String, trim: true, maxlength: 20 },
  normalizedMobileNumber: { type: String, trim: true, select: false },
  passwordHash: { type: String, select: false },
  accountType: { type: String, enum: ACCOUNT_TYPES, required: true, index: true },
  status: { type: String, enum: USER_STATUSES, default: 'active', index: true },
  preferredLanguage: { type: String, enum: SUPPORTED_LANGUAGES, default: 'en' },
  mustChangePassword: { type: Boolean, default: false },
  failedLoginAttempts: { type: Number, default: 0, min: 0, select: false },
  lockedUntil: { type: Date, select: false },
  tokenVersion: { type: Number, default: 0, min: 0, select: false },
  lastLoginAt: Date,
  organisationId: { type: Schema.Types.ObjectId, index: true },
  schoolId: { type: Schema.Types.ObjectId, index: true },
  branchId: { type: Schema.Types.ObjectId, index: true },
  createdBy: Schema.Types.ObjectId,
  updatedBy: Schema.Types.ObjectId,
  isDeleted: { type: Boolean, default: false, index: true },
  deletedAt: Date,
  deletedBy: Schema.Types.ObjectId,
}, { timestamps: true, versionKey: 'version', toJSON: { virtuals: true }, toObject: { virtuals: true } });

userSchema.index(
  { accountType: 1, organisationId: 1, normalizedEmail: 1 },
  { unique: true, partialFilterExpression: { normalizedEmail: { $type: 'string' }, isDeleted: false } },
);
userSchema.index(
  { accountType: 1, organisationId: 1, normalizedMobileNumber: 1 },
  { unique: true, partialFilterExpression: { normalizedMobileNumber: { $type: 'string' }, isDeleted: false } },
);
userSchema.index({ organisationId: 1, schoolId: 1, branchId: 1, status: 1, isDeleted: 1 });

export const UserModel = model<UserRecord>('User', userSchema);
