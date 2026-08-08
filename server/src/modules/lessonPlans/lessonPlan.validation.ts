import { z } from 'zod';
import { objectIdSchema } from '../masterData/masterData.validation.js';

const contextShape = {
  organisationId: objectIdSchema,
  schoolId: objectIdSchema,
  branchId: objectIdSchema,
  academicYearId: objectIdSchema,
};

const contextOmitMask = {
  organisationId: true,
  schoolId: true,
  branchId: true,
  academicYearId: true,
} as const;

const lessonPlanFieldsSchema = z.object({
  ...contextShape,

  teacherAssignmentId: objectIdSchema,
  syllabusId: objectIdSchema,

  nodeIds: z.array(objectIdSchema).min(1).max(100),

  planType: z.enum(['weekly', 'monthly']),

  title: z.string().trim().min(2).max(180),

  periodStart: z.coerce.date(),
  periodEnd: z.coerce.date(),

  plannedTeachingDates: z
    .array(z.coerce.date())
    .max(40)
    .default([]),

  plannedLectures: z
    .number()
    .int()
    .min(1)
    .max(100),

  teachingMethod: z
    .string()
    .trim()
    .min(2)
    .max(1000),

  resources: z
    .array(z.string().trim().min(1).max(300))
    .max(30)
    .default([]),

  homework: z
    .string()
    .trim()
    .max(2000)
    .optional(),

  activity: z
    .string()
    .trim()
    .max(2000)
    .optional(),

  expectedLearningOutcome: z
    .string()
    .trim()
    .min(2)
    .max(2000),
});

/* -------------------------------------------------------------------------- */
/* Create                                                                     */
/* -------------------------------------------------------------------------- */

export const createLessonPlanSchema =
  lessonPlanFieldsSchema.superRefine((data, ctx) => {
    if (data.periodEnd < data.periodStart) {
      ctx.addIssue({
        code: 'custom',
        path: ['periodEnd'],
        message: 'Period end must not be before period start',
      });
    }

    const invalidTeachingDate =
      data.plannedTeachingDates.some(
        (date) =>
          date < data.periodStart ||
          date > data.periodEnd,
      );

    if (invalidTeachingDate) {
      ctx.addIssue({
        code: 'custom',
        path: ['plannedTeachingDates'],
        message: 'Teaching dates must be inside the plan period',
      });
    }
  });

/* -------------------------------------------------------------------------- */
/* Update                                                                     */
/* -------------------------------------------------------------------------- */

const updateLessonPlanFieldsSchema =
  lessonPlanFieldsSchema
    .omit(contextOmitMask)
    .partial()
    .extend({
      version: z
        .number()
        .int()
        .min(0)
        .optional(),
    });

export const updateLessonPlanSchema =
  updateLessonPlanFieldsSchema.superRefine(
    (data, ctx) => {
      if (
        data.periodStart !== undefined &&
        data.periodEnd !== undefined &&
        data.periodEnd < data.periodStart
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['periodEnd'],
          message:
            'Period end must not be before period start',
        });
      }

      if (
        data.periodStart !== undefined &&
        data.periodEnd !== undefined &&
        data.plannedTeachingDates !== undefined
      ) {
        const invalidTeachingDate =
          data.plannedTeachingDates.some(
            (date) =>
              date < data.periodStart! ||
              date > data.periodEnd!,
          );

        if (invalidTeachingDate) {
          ctx.addIssue({
            code: 'custom',
            path: ['plannedTeachingDates'],
            message:
              'Teaching dates must be inside the plan period',
          });
        }
      }

      if (Object.keys(data).length === 0) {
        ctx.addIssue({
          code: 'custom',
          message: 'At least one field is required',
        });
      }
    },
  );

/* -------------------------------------------------------------------------- */
/* List Query                                                                 */
/* -------------------------------------------------------------------------- */

export const lessonPlanListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),

  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(100)
    .default(25),

  organisationId: objectIdSchema.optional(),
  schoolId: objectIdSchema.optional(),
  branchId: objectIdSchema.optional(),
  academicYearId: objectIdSchema.optional(),

  standardId: objectIdSchema.optional(),
  classId: objectIdSchema.optional(),
  divisionId: objectIdSchema.optional(),
  subjectId: objectIdSchema.optional(),
  teacherEmployeeId: objectIdSchema.optional(),

  status: z
    .enum([
      'draft',
      'submitted',
      'approved',
      'rejected',
      'revision_required',
      'completed',
    ])
    .optional(),

  fromDate: z.coerce.date().optional(),
  toDate: z.coerce.date().optional(),
});

/* -------------------------------------------------------------------------- */
/* Review                                                                     */
/* -------------------------------------------------------------------------- */

export const reviewLessonPlanSchema = z.object({
  decision: z.enum([
    'approved',
    'rejected',
    'revision_required',
  ]),

  comment: z
    .string()
    .trim()
    .min(2)
    .max(1000),
});