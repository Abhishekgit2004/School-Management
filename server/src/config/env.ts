import 'dotenv/config';
import { z } from 'zod';

const booleanFromString = z.preprocess((value) => {
  if (typeof value === 'boolean') return value;
  if (typeof value !== 'string') return value;
  const normalized = value.trim().toLowerCase();
  if (['true', '1', 'yes'].includes(normalized)) return true;
  if (['false', '0', 'no', ''].includes(normalized)) return false;
  return value;
}, z.boolean());

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(8000),
  APP_NAME: z.string().min(1).default('School Management ERP API'),
  APP_VERSION: z.string().min(1).default('1.1.0'),
  RELEASE_CHANNEL: z.enum(['development', 'staging', 'production']).default('development'),
  RELEASE_SHA: z.string().min(1).default('local'),
  RELEASE_BUILD_TIME: z.string().min(1).default('local'),
  API_PREFIX: z.string().startsWith('/').default('/api/v1'),
  SERVER_URL: z.url().default('http://localhost:8000'),
  CLIENT_URL: z.url().default('http://localhost:5173'),
  CORS_ALLOWED_ORIGINS: z.string().default('http://localhost:5173').transform((value) =>
    value.split(',').map((item) => item.trim()).filter(Boolean)),
  TRUST_PROXY: z.string().default('false'),
  DEFAULT_TIMEZONE: z.string().min(1).default('Asia/Kolkata'),

  MONGODB_URI: z.string().min(1),
  MONGODB_DATABASE_NAME: z.string().min(1).default('school_management_erp'),
  MONGODB_SERVER_SELECTION_TIMEOUT_MS: z.coerce.number().int().positive().default(10000),

  REDIS_URL: z.string().min(1),
  REDIS_PREFIX: z.string().min(1).default('school-erp'),
  BULLMQ_NOTIFICATION_CONCURRENCY: z.coerce.number().int().min(1).max(50).default(5),
  BULLMQ_OUTBOX_CONCURRENCY: z.coerce.number().int().min(1).max(50).default(5),
  BULLMQ_REPORT_CONCURRENCY: z.coerce.number().int().min(1).max(20).default(2),

  ACCESS_TOKEN_SECRET: z.string().min(32),
  ACCESS_TOKEN_EXPIRES_SECONDS: z.coerce.number().int().min(300).max(3600).default(900),
  REFRESH_TOKEN_PEPPER: z.string().min(32),
  REFRESH_TOKEN_EXPIRES_DAYS: z.coerce.number().int().min(1).max(180).default(30),
  PASSWORD_RESET_PEPPER: z.string().min(32),
  PASSWORD_RESET_EXPIRES_MINUTES: z.coerce.number().int().min(5).max(120).default(30),
  OTP_PEPPER: z.string().min(32),
  OTP_EXPIRES_MINUTES: z.coerce.number().int().min(2).max(15).default(5),
  OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().min(30).max(600).default(60),
  OTP_MAX_ATTEMPTS: z.coerce.number().int().min(3).max(10).default(5),
  OTP_DELIVERY_MODE: z.enum(['console', 'webhook']).default('console'),
  OTP_WEBHOOK_URL: z.string().default(''),
  OTP_WEBHOOK_API_KEY: z.string().default(''),
  OTP_SENDER_ID: z.string().min(2).max(20).default('SCHOOLERP'),
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
  MAX_LOGIN_ATTEMPTS: z.coerce.number().int().min(3).max(20).default(5),
  ACCOUNT_LOCK_MINUTES: z.coerce.number().int().min(5).max(1440).default(30),

  COOKIE_DOMAIN: z.string().default(''),
  COOKIE_SECURE: booleanFromString.default(false),
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  STAFF_REFRESH_COOKIE_NAME: z.string().default('school_erp_staff_refresh'),
  PARENT_REFRESH_COOKIE_NAME: z.string().default('school_erp_parent_refresh'),
  SUPER_ADMIN_REFRESH_COOKIE_NAME: z.string().default('school_erp_super_admin_refresh'),

  REQUEST_BODY_LIMIT: z.string().default('2mb'),
  METRICS_ENABLED: booleanFromString.default(true),
  METRICS_TOKEN: z.string().min(24).default('local-metrics-token-change-me'),
  REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(30000),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(500),
  AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  AUTH_RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(20),

  MAIL_MODE: z.enum(['console', 'smtp']).default('console'),
  SMTP_HOST: z.string().default(''),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: booleanFromString.default(false),
  SMTP_USER: z.string().default(''),
  SMTP_PASSWORD: z.string().default(''),
  MAIL_FROM_NAME: z.string().default('School Management ERP'),
  MAIL_FROM_ADDRESS: z.string().email().default('no-reply@school-erp.local'),

  ENABLE_DEV_SEED: booleanFromString.default(false),
  DEV_EXPOSE_AUTH_SECRETS: booleanFromString.default(false),
  DEV_PARENT_OTP: z.string().regex(/^\d{6}$/).default('123456'),

  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  LOG_PRETTY: booleanFromString.default(false),
  SOCKET_PATH: z.string().startsWith('/').default('/socket.io'),
  VAPID_PUBLIC_KEY: z.string().default(''),
  VAPID_PRIVATE_KEY: z.string().default(''),
  VAPID_SUBJECT: z.string().default('mailto:admin@school-erp.local'),
  SMS_DELIVERY_MODE: z.enum(['disabled', 'webhook']).default('disabled'),
  SMS_WEBHOOK_URL: z.string().default(''),
  SMS_WEBHOOK_API_KEY: z.string().default(''),
  SMS_SENDER_ID: z.string().min(2).max(20).default('SCHOOLERP'),
  PAYMENT_PROVIDER: z.string().default('manual'),
  PAYMENT_KEY_ID: z.string().default(''),
  PAYMENT_KEY_SECRET: z.string().default(''),
  PAYMENT_WEBHOOK_SECRET: z.string().default(''),

  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  PRIVATE_UPLOAD_DIR: z.string().min(1).default('./private-uploads'),
  MAX_DOCUMENT_SIZE_MB: z.coerce.number().int().min(1).max(25).default(10),
  MAX_IMPORT_SIZE_MB: z.coerce.number().int().min(1).max(20).default(5),
  MAX_IMPORT_ROWS: z.coerce.number().int().min(10).max(5000).default(500),
  FILE_ACCESS_TOKEN_EXPIRES_SECONDS: z.coerce.number().int().min(60).max(3600).default(300),
  REPORT_SYNC_ROW_LIMIT: z.coerce.number().int().min(10).max(5000).default(1000),
  REPORT_MAX_ROWS: z.coerce.number().int().min(1000).max(250000).default(50000),
  REPORT_EXPORT_EXPIRY_HOURS: z.coerce.number().int().min(1).max(168).default(24),
  AWS_REGION: z.string().default('ap-south-1'),
  AWS_S3_BUCKET: z.string().default(''),
  AWS_S3_ENDPOINT: z.string().default(''),
  AWS_ACCESS_KEY_ID: z.string().default(''),
  AWS_SECRET_ACCESS_KEY: z.string().default(''),
  AWS_S3_FORCE_PATH_STYLE: booleanFromString.default(false),
}).superRefine((value, context) => {
  if (value.COOKIE_SAME_SITE === 'none' && !value.COOKIE_SECURE) {
    context.addIssue({ code: 'custom', path: ['COOKIE_SECURE'], message: 'COOKIE_SECURE must be true when COOKIE_SAME_SITE is none' });
  }
  if (value.MAIL_MODE === 'smtp' && (!value.SMTP_HOST || !value.SMTP_USER || !value.SMTP_PASSWORD)) {
    context.addIssue({ code: 'custom', path: ['SMTP_HOST'], message: 'SMTP settings are required when MAIL_MODE is smtp' });
  }
  if (value.OTP_DELIVERY_MODE === 'webhook' && (!value.OTP_WEBHOOK_URL || !value.OTP_WEBHOOK_API_KEY)) {
    context.addIssue({ code: 'custom', path: ['OTP_WEBHOOK_URL'], message: 'OTP webhook settings are required when OTP_DELIVERY_MODE is webhook' });
  }
  if (value.NODE_ENV === 'production' && value.OTP_DELIVERY_MODE === 'console') {
    context.addIssue({ code: 'custom', path: ['OTP_DELIVERY_MODE'], message: 'OTP_DELIVERY_MODE must be webhook in production' });
  }
  if (value.NODE_ENV === 'production' && value.MAIL_MODE === 'console') {
    context.addIssue({ code: 'custom', path: ['MAIL_MODE'], message: 'MAIL_MODE must be smtp in production' });
  }
  if (value.SMS_DELIVERY_MODE === 'webhook' && (!value.SMS_WEBHOOK_URL || !value.SMS_WEBHOOK_API_KEY)) {
    context.addIssue({ code: 'custom', path: ['SMS_WEBHOOK_URL'], message: 'SMS webhook settings are required when SMS delivery is enabled' });
  }
  if ((value.VAPID_PUBLIC_KEY && !value.VAPID_PRIVATE_KEY) || (!value.VAPID_PUBLIC_KEY && value.VAPID_PRIVATE_KEY)) {
    context.addIssue({ code: 'custom', path: ['VAPID_PUBLIC_KEY'], message: 'Both VAPID keys are required together' });
  }
  if (value.STORAGE_DRIVER === 's3' && (!value.AWS_S3_BUCKET || !value.AWS_ACCESS_KEY_ID || !value.AWS_SECRET_ACCESS_KEY)) {
    context.addIssue({ code: 'custom', path: ['AWS_S3_BUCKET'], message: 'S3 credentials and bucket are required when STORAGE_DRIVER is s3' });
  }
  if (value.NODE_ENV === 'production' && value.STORAGE_DRIVER === 'local') {
    context.addIssue({ code: 'custom', path: ['STORAGE_DRIVER'], message: 'Use S3-compatible private storage in production' });
  }
  if (value.NODE_ENV === 'production' && value.DEV_EXPOSE_AUTH_SECRETS) {
    context.addIssue({ code: 'custom', path: ['DEV_EXPOSE_AUTH_SECRETS'], message: 'Development auth secrets cannot be exposed in production' });
  }
  if (value.NODE_ENV === 'production' && !value.COOKIE_SECURE) {
    context.addIssue({ code: 'custom', path: ['COOKIE_SECURE'], message: 'COOKIE_SECURE must be true in production' });
  }
  if (value.NODE_ENV === 'production' && value.METRICS_ENABLED && value.METRICS_TOKEN.toLowerCase().includes('change-me')) {
    context.addIssue({ code: 'custom', path: ['METRICS_TOKEN'], message: 'METRICS_TOKEN must be replaced in production' });
  }
  if (value.NODE_ENV === 'production' && ([value.RELEASE_SHA, value.RELEASE_BUILD_TIME].some((item) => item === 'local' || item.includes('<') || item.toLowerCase().includes('replace')))) {
    context.addIssue({ code: 'custom', path: ['RELEASE_SHA'], message: 'RELEASE_SHA and RELEASE_BUILD_TIME must be injected for staging and production builds' });
  }
  if (value.NODE_ENV === 'production' && value.ENABLE_DEV_SEED) {
    context.addIssue({ code: 'custom', path: ['ENABLE_DEV_SEED'], message: 'Development seed cannot be enabled in production' });
  }
  const productionSecretMarkers = ['replace_with', 'change_before', 'development-', 'example-secret', '<'];
  if (value.NODE_ENV === 'production') {
    for (const [name, secret] of Object.entries({ ACCESS_TOKEN_SECRET: value.ACCESS_TOKEN_SECRET, REFRESH_TOKEN_PEPPER: value.REFRESH_TOKEN_PEPPER, PASSWORD_RESET_PEPPER: value.PASSWORD_RESET_PEPPER, OTP_PEPPER: value.OTP_PEPPER, METRICS_TOKEN: value.METRICS_TOKEN })) {
      if (productionSecretMarkers.some((marker) => secret.toLowerCase().includes(marker))) {
        context.addIssue({ code: 'custom', path: [name], message: `${name} must be replaced with a cryptographically random production secret` });
      }
    }
  }
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid server environment variables:');
  console.error(z.prettifyError(parsed.error));
  process.exit(1);
}
export const env = parsed.data;
export type Environment = typeof env;
