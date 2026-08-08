import { z } from 'zod';
import { objectIdSchema } from '../masterData/masterData.validation.js';
import { DELIVERY_CHANNELS, NOTICE_TYPES, TARGET_TYPES } from './notice.model.js';

const localized = z.object({
  en: z.string().trim().min(1).max(10_000),
  hi: z.string().trim().min(1).max(10_000).optional(),
  mr: z.string().trim().min(1).max(10_000).optional(),
});

export const noticeListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  organisationId: objectIdSchema.optional(),
  schoolId: objectIdSchema.optional(),
  branchId: objectIdSchema.optional(),
  academicYearId: objectIdSchema.optional(),
  noticeType: z.enum(NOTICE_TYPES).optional(),
  status: z.enum(['draft', 'scheduled', 'approved', 'queued', 'sent', 'cancelled']).optional(),
  fromDate: z.coerce.date().optional(),
  toDate: z.coerce.date().optional(),
  search: z.string().trim().max(100).optional(),
});

const noticeFields = z.object({
  organisationId: objectIdSchema,
  schoolId: objectIdSchema.optional(),
  branchId: objectIdSchema.optional(),
  academicYearId: objectIdSchema.optional(),
  noticeType: z.enum(NOTICE_TYPES),
  title: localized,
  content: localized,
  defaultLanguage: z.enum(['en', 'hi', 'mr']).default('en'),
  targetType: z.enum(TARGET_TYPES),
  standardIds: z.array(objectIdSchema).max(50).default([]),
  classIds: z.array(objectIdSchema).max(100).default([]),
  divisionIds: z.array(objectIdSchema).max(200).default([]),
  studentIds: z.array(objectIdSchema).max(1000).default([]),
  guardianIds: z.array(objectIdSchema).max(1000).default([]),
  channels: z.array(z.enum(DELIVERY_CHANNELS)).min(1).default(['in_app']),
  requireAcknowledgement: z.boolean().default(false),
  scheduledAt: z.coerce.date().optional(),
});

const validateTarget = (
  value: {
    targetType?: (typeof TARGET_TYPES)[number];
    branchId?: string;
    standardIds?: string[];
    classIds?: string[];
    divisionIds?: string[];
    studentIds?: string[];
    guardianIds?: string[];
  },
  context: z.RefinementCtx,
  requireBranch = true,
) => {
  if (value.targetType === 'standard' && !value.standardIds?.length) {
    context.addIssue({ code: 'custom', path: ['standardIds'], message: 'Select at least one standard' });
  }
  if (value.targetType === 'class' && !value.classIds?.length) {
    context.addIssue({ code: 'custom', path: ['classIds'], message: 'Select at least one class' });
  }
  if (value.targetType === 'division' && !value.divisionIds?.length) {
    context.addIssue({ code: 'custom', path: ['divisionIds'], message: 'Select at least one division' });
  }
  if (value.targetType === 'selected_students' && !value.studentIds?.length) {
    context.addIssue({ code: 'custom', path: ['studentIds'], message: 'Select at least one student' });
  }
  if (value.targetType === 'selected_parents' && !value.guardianIds?.length) {
    context.addIssue({ code: 'custom', path: ['guardianIds'], message: 'Select at least one parent' });
  }
  if (
    requireBranch &&
    value.targetType &&
    ['branch', 'standard', 'class', 'division', 'selected_students', 'selected_parents', 'teachers', 'staff'].includes(value.targetType) &&
    !value.branchId
  ) {
    context.addIssue({ code: 'custom', path: ['branchId'], message: 'Branch is required for this target' });
  }
};

export const createNoticeSchema = noticeFields.superRefine((value, context) => validateTarget(value, context, true));

const mutableNoticeFields = noticeFields.omit({
  organisationId: true,
  schoolId: true,
  branchId: true,
  academicYearId: true,
});

export const updateNoticeSchema = mutableNoticeFields
  .partial()
  .extend({ version: z.number().int().min(0).optional() })
  .superRefine((value, context) => {
    validateTarget(value, context, false);
    if (Object.keys(value).length === 0) {
      context.addIssue({ code: 'custom', message: 'At least one field is required' });
    }
  });
