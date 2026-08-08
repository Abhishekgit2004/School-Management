import { z } from 'zod';
import { SUPPORTED_LANGUAGES, USER_STATUSES } from '../../enums/auth.enums.js';

export const createStaffUserSchema = z.object({
  firstName: z.string().trim().min(1).max(80), lastName: z.string().trim().min(1).max(80),
  email: z.string().email().max(254), mobileNumber: z.string().min(10).max(20).optional(),
  temporaryPassword: z.string().min(10).max(128), preferredLanguage: z.enum(SUPPORTED_LANGUAGES).default('en'),
  organisationId: z.string().regex(/^[a-f\d]{24}$/i), schoolId: z.string().regex(/^[a-f\d]{24}$/i).optional(), branchId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
});
export const updateUserStatusSchema = z.object({ status: z.enum(USER_STATUSES), reason: z.string().trim().min(3).max(500) });
export const listUsersQuerySchema = z.object({ page: z.coerce.number().int().positive().default(1), limit: z.coerce.number().int().min(1).max(100).default(25), search: z.string().trim().max(100).optional(), status: z.enum(USER_STATUSES).optional() });
