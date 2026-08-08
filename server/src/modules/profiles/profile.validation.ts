import { z } from 'zod';
import { objectIdSchema, optionalObjectIdSchema } from '../masterData/masterData.validation.js';
export const mobileSchema = z.string().trim().regex(/^\+[1-9]\d{7,14}$/, 'Use international mobile format, for example +919876543210');
export const addressSchema = z.object({
  line1:z.string().trim().min(2).max(180), line2:z.string().trim().max(180).optional(),
  city:z.string().trim().min(2).max(80), state:z.string().trim().min(2).max(80),
  postalCode:z.string().trim().min(3).max(12), country:z.string().trim().min(2).max(80).default('India'),
});
export const emergencyContactSchema = z.object({
  name:z.string().trim().min(2).max(120), relationship:z.string().trim().min(2).max(60),
  mobileNumber:mobileSchema, alternateMobileNumber:mobileSchema.optional(),
});
export const tenantFieldsSchema = z.object({
  organisationId:objectIdSchema, schoolId:objectIdSchema, branchId:objectIdSchema,
});
export const profileListQuerySchema = z.object({
  page:z.coerce.number().int().min(1).default(1), limit:z.coerce.number().int().min(1).max(100).default(25),
  search:z.string().trim().max(100).optional(), status:z.string().trim().max(40).optional(),
  organisationId:optionalObjectIdSchema, schoolId:optionalObjectIdSchema, branchId:optionalObjectIdSchema,
  academicYearId:optionalObjectIdSchema, standardId:optionalObjectIdSchema, classId:optionalObjectIdSchema,
  divisionId:optionalObjectIdSchema, employeeType:z.enum(['teacher','staff']).optional(),
});
