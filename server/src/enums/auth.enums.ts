export const ACCOUNT_TYPES = ['staff', 'parent', 'super_admin'] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const USER_STATUSES = ['active', 'inactive', 'blocked'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const SUPPORTED_LANGUAGES = ['en', 'hi', 'mr'] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export const SESSION_REVOCATION_REASONS = [
  'logout',
  'logout_all',
  'password_changed',
  'password_reset',
  'administrator_revoked',
  'refresh_token_reuse',
  'account_deactivated',
] as const;
export type SessionRevocationReason = (typeof SESSION_REVOCATION_REASONS)[number];
