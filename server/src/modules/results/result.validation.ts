import { z } from 'zod';
import { objectIdSchema } from '../masterData/masterData.validation.js';
export const generateResultSchema = z.object({
  organisationId: objectIdSchema, schoolId: objectIdSchema, branchId: objectIdSchema,
  academicYearId: objectIdSchema, examCycleId: objectIdSchema,
  standardId: objectIdSchema, classId: objectIdSchema, divisionId: objectIdSchema,
});
export const resultListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  organisationId: objectIdSchema.optional(), schoolId: objectIdSchema.optional(),
  branchId: objectIdSchema.optional(), academicYearId: objectIdSchema.optional(),
  examCycleId: objectIdSchema.optional(), standardId: objectIdSchema.optional(),
  classId: objectIdSchema.optional(), divisionId: objectIdSchema.optional(),
  studentId: objectIdSchema.optional(), status: z.string().max(30).optional(),
});
export const resultCorrectionSchema = z.object({
  reason: z.string().trim().min(3).max(1500),
  proposedTeacherRemarks: z.string().trim().max(2000).optional(),
  proposedPromotionStatus: z.enum(['pending','promoted','detained','not_applicable']).optional(),
  proposedSubjectId: objectIdSchema.optional(),
  proposedObtainedMarks: z.coerce.number().min(0).max(1000).optional(),
}).superRefine((value, context) => {
  const hasSubject = value.proposedSubjectId !== undefined;
  const hasMarks = value.proposedObtainedMarks !== undefined;
  if (hasSubject !== hasMarks) context.addIssue({ code: 'custom', message: 'Subject and obtained marks must be provided together' });
  if (!value.proposedTeacherRemarks && !value.proposedPromotionStatus && !hasSubject) context.addIssue({ code: 'custom', message: 'A proposed result change is required' });
});
export const reviewResultCorrectionSchema = z.object({
  decision: z.enum(['approved','rejected']),
  comment: z.string().trim().min(2).max(1500),
});
