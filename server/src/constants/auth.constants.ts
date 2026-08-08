import type { AccountType } from '../enums/auth.enums.js';

export const ACCESS_TOKEN_ISSUER = 'school-management-erp';
export const ACCESS_TOKEN_AUDIENCE = 'school-management-erp-clients';
export const REFRESH_TOKEN_SECRET_BYTES = 48;
export const PASSWORD_RESET_SECRET_BYTES = 32;
export const OTP_DIGITS = 6;
export const REFRESH_TOKEN_GRACE_MS = 10_000;

export const ACCOUNT_ROUTE_SEGMENTS: Record<AccountType, string> = {
  staff: 'staff',
  parent: 'parents',
  super_admin: 'super-admin',
};
