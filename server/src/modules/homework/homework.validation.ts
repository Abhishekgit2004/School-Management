import { z } from 'zod';
import { objectIdSchema } from '../masterData/masterData.validation.js';
import {
  HOMEWORK_STUDENT_STATUSES,
  HOMEWORK_TYPES,
} from './homework.model.js';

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

/* -------------------------------------------------------------------------- */
/* List Query                                                                 */
/* -------------------------------------------------------------------------- */

export const homeworkListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),

  organisationId: objectIdSchema.optional(),
  schoolId: objectIdSchema.optional(),
  branchId: objectIdSchema.optional(),
  academicYearId: objectIdSchema.optional(),

  standardId: objectIdSchema.optional(),
  classId: objectIdSchema.optional(),
  divisionId: objectIdSchema.optional(),
  subjectId: objectIdSchema.optional(),
  teacherEmployeeId: objectIdSchema.optional(),
  studentId: objectIdSchema.optional(),

  type: z.enum(HOMEWORK_TYPES).optional(),

  status: z
    .enum(['draft', 'published', 'closed', 'archived'])
    .optional(),

  fromDate: z.coerce.date().optional(),
  toDate: z.coerce.date().optional(),

  search: z.string().trim().max(100).optional(),
});

/* -------------------------------------------------------------------------- */
/* Base Homework Fields                                                       */
/* -------------------------------------------------------------------------- */

const homeworkFieldsSchema = z.object({
  ...contextShape,

  standardId: objectIdSchema,
  classId: objectIdSchema,
  divisionId: objectIdSchema,
  subjectId: objectIdSchema,

  teacherAssignmentId: objectIdSchema.optional(),
  lessonPlanId: objectIdSchema.optional(),

  syllabusNodeIds: z
    .array(objectIdSchema)
    .max(100)
    .default([]),

  type: z.enum(HOMEWORK_TYPES),

  title: z
    .string()
    .trim()
    .min(2)
    .max(220),

  instructions: z
    .string()
    .trim()
    .min(2)
    .max(5000),

  attachmentFileIds: z
    .array(objectIdSchema)
    .max(20)
    .default([]),

  videoLinks: z
    .array(z.url())
    .max(10)
    .default([]),

  assignedDate: z.coerce.date(),

  dueDate: z.coerce.date().optional(),

  submissionRequired: z.boolean().default(false),

  notifyParents: z.boolean().default(true),
});

/* -------------------------------------------------------------------------- */
/* Create Homework                                                            */
/* -------------------------------------------------------------------------- */

export const createHomeworkSchema = homeworkFieldsSchema.superRefine(
  (data, ctx) => {
    if (
      data.dueDate !== undefined &&
      data.dueDate < data.assignedDate
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['dueDate'],
        message: 'Due date cannot be before assigned date',
      });
    }
  },
);

/* -------------------------------------------------------------------------- */
/* Update Homework                                                            */
/* -------------------------------------------------------------------------- */

const updateHomeworkFieldsSchema = homeworkFieldsSchema
  .omit(contextOmitMask)
  .partial()
  .extend({
    version: z
      .number()
      .int()
      .min(0)
      .optional(),
  });

export const updateHomeworkSchema =
  updateHomeworkFieldsSchema.superRefine(
    (data, ctx) => {
      if (
        data.assignedDate !== undefined &&
        data.dueDate !== undefined &&
        data.dueDate < data.assignedDate
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['dueDate'],
          message: 'Due date cannot be before assigned date',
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
/* Bulk Student Status                                                        */
/* -------------------------------------------------------------------------- */

export const bulkStudentStatusSchema = z.object({
  entries: z
    .array(
      z.object({
        studentId: objectIdSchema,

        status: z.enum(HOMEWORK_STUDENT_STATUSES),

        submittedAt: z.coerce.date().optional(),

        teacherRemarks: z
          .string()
          .trim()
          .max(1500)
          .optional(),
      }),
    )
    .min(1)
    .max(200),

  version: z
    .number()
    .int()
    .min(0)
    .optional(),
});