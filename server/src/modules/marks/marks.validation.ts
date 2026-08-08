import { z } from 'zod';
import { objectIdSchema } from '../masterData/masterData.validation.js';
import { MARK_SPECIAL_STATUSES } from './marks.model.js';

const entry = z.object({
  studentId: objectIdSchema,
  theoryMarks: z.number().min(0).max(1000).default(0),
  practicalMarks: z.number().min(0).max(1000).default(0),
  internalMarks: z.number().min(0).max(1000).default(0),
  graceMarks: z.number().min(0).max(100).default(0),
  specialStatus: z.enum(MARK_SPECIAL_STATUSES).default('normal'),
  teacherRemarks: z.string().trim().max(1000).optional(),
});
export const createMarksheetSchema = z.object({
  organisationId: objectIdSchema, schoolId: objectIdSchema, branchId: objectIdSchema,
  academicYearId: objectIdSchema, examScheduleId: objectIdSchema,
});
export const bulkMarksSchema = z.object({
  entries: z.array(entry).min(1).max(500),
  version: z.number().int().min(0).optional(),
});
export const marksListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(500).default(100),
  organisationId: objectIdSchema.optional(), schoolId: objectIdSchema.optional(),
  branchId: objectIdSchema.optional(), academicYearId: objectIdSchema.optional(),
  examCycleId: objectIdSchema.optional(), examScheduleId: objectIdSchema.optional(),
  standardId: objectIdSchema.optional(), classId: objectIdSchema.optional(),
  divisionId: objectIdSchema.optional(), subjectId: objectIdSchema.optional(),
  studentId: objectIdSchema.optional(), status: z.string().max(30).optional(),
});
export const correctionRequestSchema = z.object({
  theoryMarks: z.number().min(0).max(1000).optional(),
  practicalMarks: z.number().min(0).max(1000).optional(),
  internalMarks: z.number().min(0).max(1000).optional(),
  graceMarks: z.number().min(0).max(100).optional(),
  specialStatus: z.enum(MARK_SPECIAL_STATUSES).optional(),
  teacherRemarks: z.string().trim().max(1000).optional(),
  reason: z.string().trim().min(3).max(1500),
}).refine(v => Object.keys(v).some(k => k !== 'reason'), 'At least one requested mark field is required');
export const reviewCorrectionSchema = z.object({
  decision: z.enum(['approved','rejected']),
  comment: z.string().trim().min(2).max(1500),
});
