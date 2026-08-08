import type { Types } from 'mongoose';
import type { AccountType, SessionRevocationReason } from '../../enums/auth.enums.js';

export interface SessionRecord {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  accountType: AccountType;
  tokenFamilyId: string;
  refreshTokenHash: string;
  previousRefreshTokenHash?: string;
  previousValidUntil?: Date;
  expiresAt: Date;
  lastUsedAt: Date;
  ipAddress: string;
  userAgent: string;
  deviceLabel: string;
  revokedAt?: Date;
  revokedReason?: SessionRevocationReason;
  reuseDetectedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
