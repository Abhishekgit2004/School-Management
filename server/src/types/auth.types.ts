import type { Types } from 'mongoose';
import type { AccountType, SupportedLanguage } from '../enums/auth.enums.js';
import type { PermissionScope } from '../enums/permission.enums.js';

export interface AccessTokenPayload {
  sub: string;
  sid: string;
  accountType: AccountType;
  tokenVersion: number;
}

export interface AuthenticatedUserSummary {
  id: string;
  firstName: string;
  lastName: string;
  displayName: string;
  email: string | null;
  mobileNumber: string | null;
  accountType: AccountType;
  preferredLanguage: SupportedLanguage;
  mustChangePassword: boolean;
  organisationId: string | null;
  schoolId: string | null;
  branchId: string | null;
}

export interface PermissionGrant {
  code: string;
  scopes: PermissionScope[];
}

export interface AuthContext {
  userId: Types.ObjectId;
  sessionId: Types.ObjectId;
  accountType: AccountType;
  tokenVersion: number;
  user: AuthenticatedUserSummary;
}

export interface RequestMetadata {
  ipAddress: string;
  userAgent: string;
  deviceLabel: string;
}
