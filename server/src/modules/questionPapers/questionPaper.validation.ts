import { z } from 'zod';
import { objectIdSchema } from '../masterData/masterData.validation.js';

export const createQuestionPaperSchema = z.object({
  organisationId: objectIdSchema,
  schoolId: objectIdSchema,
  branchId: objectIdSchema,
  academicYearId: objectIdSchema,
  examCycleId: objectIdSchema,
  examScheduleId: objectIdSchema,
  title: z.string().trim().min(2).max(180),
  releaseAt: z.coerce.date(),
});
export const updateQuestionPaperSchema = z.object({
  title: z.string().trim().min(2).max(180).optional(),
  releaseAt: z.coerce.date().optional(),
  version: z.number().int().min(0).optional(),
}).refine(v => Object.keys(v).length > 0, 'At least one field is required');
export const createQuestionPaperVersionSchema = z.object({
  questionPaperFileId: objectIdSchema,
  answerKeyFileId: objectIdSchema.optional(),
  markingSchemeFileId: objectIdSchema.optional(),
  blueprintFileId: objectIdSchema.optional(),
  notes: z.string().trim().max(1500).optional(),
});
export const questionPaperActionSchema = z.object({
  action: z.enum(['subject_head_approve','exam_coordinator_approve','principal_approve','lock','return_to_draft']),
  comment: z.string().trim().max(1000).optional(),
});
export const printTrackSchema = z.object({
  fileAssetId: objectIdSchema.optional(),
});
export const questionPaperListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  organisationId: objectIdSchema.optional(),
  schoolId: objectIdSchema.optional(),
  branchId: objectIdSchema.optional(),
  academicYearId: objectIdSchema.optional(),
  examCycleId: objectIdSchema.optional(),
  standardId: objectIdSchema.optional(),
  classId: objectIdSchema.optional(),
  divisionId: objectIdSchema.optional(),
  subjectId: objectIdSchema.optional(),
  status: z.string().trim().max(50).optional(),
});
