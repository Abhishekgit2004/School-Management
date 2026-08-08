import { z } from 'zod';

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier');
export const optionalObjectIdSchema = objectIdSchema.optional();
export const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must use HH:mm format');
export const dateInputSchema = z.coerce.date();
export const codeSchema = z.string().trim().min(2).max(30).regex(/^[A-Za-z0-9_-]+$/, 'Use letters, numbers, hyphens, or underscores');
export const localizedTextSchema = z.object({
  en: z.string().trim().min(1).max(180),
  hi: z.string().trim().min(1).max(180).optional(),
  mr: z.string().trim().min(1).max(180).optional(),
});
export const idParamsSchema = z.object({ id: objectIdSchema });
export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  search: z.string().trim().max(100).optional(),
  status: z.string().trim().max(40).optional(),
  organisationId: optionalObjectIdSchema,
  schoolId: optionalObjectIdSchema,
  branchId: optionalObjectIdSchema,
  academicYearId: optionalObjectIdSchema,
  standardId: optionalObjectIdSchema,
  classId: optionalObjectIdSchema,
  divisionId: optionalObjectIdSchema,
  shiftId: optionalObjectIdSchema,
  subjectType: z.string().trim().max(40).optional(),
  holidayType: z.string().trim().max(40).optional(),
  fromDate: z.string().datetime().or(z.string().date()).optional(),
  toDate: z.string().datetime().or(z.string().date()).optional(),
});
