import type { Types } from 'mongoose';
import type { AccountType, SupportedLanguage, UserStatus } from '../../enums/auth.enums.js';

export interface UserRecord {
  _id: Types.ObjectId;
  firstName: string;
  lastName: string;
  displayName: string;
  email?: string;
  normalizedEmail?: string;
  mobileNumber?: string;
  normalizedMobileNumber?: string;
  passwordHash?: string;
  accountType: AccountType;
  status: UserStatus;
  preferredLanguage: SupportedLanguage;
  mustChangePassword: boolean;
  failedLoginAttempts: number;
  lockedUntil?: Date;
  tokenVersion: number;
  lastLoginAt?: Date;
  organisationId?: Types.ObjectId;
  schoolId?: Types.ObjectId;
  branchId?: Types.ObjectId;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  isDeleted: boolean;
  deletedAt?: Date;
  deletedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}
