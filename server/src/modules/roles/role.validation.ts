import { z } from 'zod';
import { ACCOUNT_TYPES } from '../../enums/auth.enums.js';
import { PERMISSION_SCOPES } from '../../enums/permission.enums.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i);
const rolePermission = z.object({ code: z.string().min(3).max(100), scopes: z.array(z.enum(PERMISSION_SCOPES)).min(1) });
export const createRoleSchema = z.object({
  code: z.string().trim().min(2).max(80).regex(/^[a-z0-9._-]+$/), name: z.string().trim().min(2).max(100),
  description: z.string().trim().min(3).max(500), accountTypes: z.array(z.enum(ACCOUNT_TYPES)).min(1), permissions: z.array(rolePermission).default([]),
  organisationId: objectId.optional(), schoolId: objectId.optional(),
});
export const updateRoleSchema = createRoleSchema.partial().omit({ code: true });
export const assignRoleSchema = z.object({
  userId: objectId, roleId: objectId, scopeType: z.enum(PERMISSION_SCOPES), organisationId: objectId.optional(), schoolId: objectId.optional(), branchId: objectId.optional(), academicYearId: objectId.optional(),
  standardIds: z.array(objectId).default([]), classIds: z.array(objectId).default([]), divisionIds: z.array(objectId).default([]), studentIds: z.array(objectId).default([]),
  validFrom: z.coerce.date().optional(), validUntil: z.coerce.date().optional(),
}).refine((value) => !value.validFrom || !value.validUntil || value.validUntil > value.validFrom, { path: ['validUntil'], message: 'validUntil must be later than validFrom' });
