import { z } from 'zod';
import { objectIdSchema } from '../masterData/masterData.validation.js';

const tenantShape = {
  organisationId: objectIdSchema,
  schoolId: objectIdSchema,
  branchId: objectIdSchema,
  academicYearId: objectIdSchema,
};

const tenantOmitMask = {
  organisationId: true,
  schoolId: true,
  branchId: true,
  academicYearId: true,
} as const;

/* -------------------------------------------------------------------------- */
/* Base fields — IMPORTANT: NO refine/superRefine here                         */
/* -------------------------------------------------------------------------- */

const teacherAssignmentFieldsSchema = z.object({
  ...tenantShape,

  teacherEmployeeId: objectIdSchema,

  subjectId: objectIdSchema,

  standardId: objectIdSchema,

  classId: objectIdSchema,

  divisionId: objectIdSchema,

  startDate: z.coerce.date(),

  endDate: z.coerce.date().optional(),

  weeklyLectureCount: z
    .number()
    .int()
    .min(0)
    .max(60)
    .default(0),

  isPrimaryTeacher: z
    .boolean()
    .default(false),

  isAssistantTeacher: z
    .boolean()
    .default(false),

  isSubstituteTeacher: z
    .boolean()
    .default(false),

  isClassTeacher: z
    .boolean()
    .default(false),

  isSubjectHead: z
    .boolean()
    .default(false),

  status: z
    .enum([
      'active',
      'inactive',
      'completed',
    ])
    .default('active'),
});

/* -------------------------------------------------------------------------- */
/* Create                                                                     */
/* -------------------------------------------------------------------------- */

export const createTeacherAssignmentSchema =
  teacherAssignmentFieldsSchema.superRefine(
    (data, ctx) => {
      if (
        data.endDate !== undefined &&
        data.endDate < data.startDate
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['endDate'],
          message: 'End date cannot be before start date',
        });
      }

      const hasTeacherRole =
        data.isPrimaryTeacher ||
        data.isAssistantTeacher ||
        data.isSubstituteTeacher ||
        data.isClassTeacher ||
        data.isSubjectHead;

      if (!hasTeacherRole) {
        ctx.addIssue({
          code: 'custom',
          path: ['isPrimaryTeacher'],
          message:
            'At least one teacher assignment role must be selected',
        });
      }
    },
  );

/* -------------------------------------------------------------------------- */
/* Update base — omit BEFORE superRefine                                      */
/* -------------------------------------------------------------------------- */

const updateTeacherAssignmentFieldsSchema =
  teacherAssignmentFieldsSchema
    .omit(tenantOmitMask)
    .partial()
    .extend({
      version: z
        .number()
        .int()
        .min(0)
        .optional(),
    });

/* -------------------------------------------------------------------------- */
/* Update                                                                     */
/* -------------------------------------------------------------------------- */

export const updateTeacherAssignmentSchema =
  updateTeacherAssignmentFieldsSchema.superRefine(
    (data, ctx) => {
      if (
        data.startDate !== undefined &&
        data.endDate !== undefined &&
        data.endDate < data.startDate
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['endDate'],
          message: 'End date cannot be before start date',
        });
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
/* List query                                                                 */
/* -------------------------------------------------------------------------- */

export const teacherAssignmentListQuerySchema =
  z.object({
    page: z.coerce
      .number()
      .int()
      .min(1)
      .default(1),

    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(100)
      .default(25),

    organisationId:
      objectIdSchema.optional(),

    schoolId:
      objectIdSchema.optional(),

    branchId:
      objectIdSchema.optional(),

    academicYearId:
      objectIdSchema.optional(),

    teacherEmployeeId:
      objectIdSchema.optional(),

    subjectId:
      objectIdSchema.optional(),

    standardId:
      objectIdSchema.optional(),

    classId:
      objectIdSchema.optional(),

    divisionId:
      objectIdSchema.optional(),

    status: z
      .enum([
        'active',
        'inactive',
        'completed',
      ])
      .optional(),

    fromDate:
      z.coerce.date().optional(),

    toDate:
      z.coerce.date().optional(),

    search: z
      .string()
      .trim()
      .max(100)
      .optional(),
  });

/* -------------------------------------------------------------------------- */
/* Params                                                                     */
/* -------------------------------------------------------------------------- */

export const teacherAssignmentParamsSchema =
  z.object({
    id: objectIdSchema,
  });