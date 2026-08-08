import { z } from 'zod';
import { objectIdSchema } from '../masterData/masterData.validation.js';
import { WARNING_SEVERITIES, WARNING_STATUSES, WARNING_TYPES } from './warning.model.js';

const tenant = z.object({ organisationId: objectIdSchema, schoolId: objectIdSchema, branchId: objectIdSchema, academicYearId: objectIdSchema });
export const warningCreateSchema = tenant.extend({
  studentId: objectIdSchema,
  standardId: objectIdSchema,
  classId: objectIdSchema,
  divisionId: objectIdSchema,
  type: z.enum(WARNING_TYPES),
  severity: z.enum(WARNING_SEVERITIES).default('medium'),
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().min(5).max(3000),
  observationDate: z.coerce.date(),
  parentNotificationRequired: z.boolean().default(true),
  correctiveAction: z.string().trim().max(1500).optional(),
  followUpDate: z.coerce.date().optional(),
  attachmentFileIds: z.array(objectIdSchema).max(10).default([]),
}).superRefine((value, ctx) => {
  if (value.followUpDate && value.followUpDate < value.observationDate) ctx.addIssue({ code: 'custom', path: ['followUpDate'], message: 'Follow-up date cannot be before the observation date' });
});
export const warningReviewSchema = z.object({ action: z.enum(['approve','reject','escalate']), comment: z.string().trim().min(2).max(1000), correctiveAction: z.string().trim().max(1500).optional(), followUpDate: z.coerce.date().optional() });
export const warningResolveSchema = z.object({ resolutionNotes: z.string().trim().min(3).max(2000) });
export const warningAcknowledgeSchema = z.object({ comment: z.string().trim().max(1000).optional() });
export const warningQuerySchema = z.object({ organisationId: objectIdSchema.optional(), schoolId: objectIdSchema.optional(), branchId: objectIdSchema.optional(), academicYearId: objectIdSchema.optional(), standardId: objectIdSchema.optional(), classId: objectIdSchema.optional(), divisionId: objectIdSchema.optional(), studentId: objectIdSchema.optional(), status: z.enum(WARNING_STATUSES).optional(), type: z.enum(WARNING_TYPES).optional(), severity: z.enum(WARNING_SEVERITIES).optional(), page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(25) });
