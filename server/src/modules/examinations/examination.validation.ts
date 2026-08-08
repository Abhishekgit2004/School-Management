import { z } from 'zod';
import { objectIdSchema } from '../masterData/masterData.validation.js';
import { EXAM_TYPES } from './examination.model.js';

const time = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/);

const gradeRule = z.object({
  minimumPercentage: z.number().min(0).max(100),
  grade: z.string().trim().min(1).max(20),
  remark: z.string().trim().max(120).optional(),
});

const context = {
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
/* Exam Cycle                                                                 */
/* -------------------------------------------------------------------------- */

const examCycleFieldsSchema = z.object({
  ...context,

  termId: objectIdSchema.optional(),

  name: z
    .string()
    .trim()
    .min(2)
    .max(150),

  code: z
    .string()
    .trim()
    .min(2)
    .max(40),

  examType: z.enum(EXAM_TYPES),

  standardIds: z
    .array(objectIdSchema)
    .min(1)
    .max(30),

  divisionIds: z
    .array(objectIdSchema)
    .max(100)
    .default([]),

  startDate: z.coerce.date(),

  endDate: z.coerce.date(),

  resultPublicationDate: z
    .coerce
    .date()
    .optional(),

  gradeRules: z
    .array(gradeRule)
    .min(1)
    .max(20)
    .default([
      {
        minimumPercentage: 90,
        grade: 'A+',
      },
      {
        minimumPercentage: 80,
        grade: 'A',
      },
      {
        minimumPercentage: 70,
        grade: 'B+',
      },
      {
        minimumPercentage: 60,
        grade: 'B',
      },
      {
        minimumPercentage: 50,
        grade: 'C',
      },
      {
        minimumPercentage: 35,
        grade: 'D',
      },
      {
        minimumPercentage: 0,
        grade: 'F',
      },
    ]),
});

/* -------------------------------------------------------------------------- */
/* Create Exam Cycle                                                          */
/* -------------------------------------------------------------------------- */

export const createExamCycleSchema =
  examCycleFieldsSchema.superRefine(
    (data, ctx) => {
      if (data.endDate < data.startDate) {
        ctx.addIssue({
          code: 'custom',
          path: ['endDate'],
          message:
            'End date must not be before start date',
        });
      }

      if (
        data.resultPublicationDate !== undefined &&
        data.resultPublicationDate < data.endDate
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['resultPublicationDate'],
          message:
            'Publication date must be after the exam',
        });
      }
    },
  );

/* -------------------------------------------------------------------------- */
/* Update Exam Cycle                                                          */
/* -------------------------------------------------------------------------- */

const updateExamCycleFieldsSchema =
  examCycleFieldsSchema
    .omit(contextOmitMask)
    .partial()
    .extend({
      version: z
        .number()
        .int()
        .min(0)
        .optional(),
    });

export const updateExamCycleSchema =
  updateExamCycleFieldsSchema.superRefine(
    (data, ctx) => {
      if (
        data.startDate !== undefined &&
        data.endDate !== undefined &&
        data.endDate < data.startDate
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['endDate'],
          message:
            'End date must not be before start date',
        });
      }

      if (
        data.endDate !== undefined &&
        data.resultPublicationDate !== undefined &&
        data.resultPublicationDate < data.endDate
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['resultPublicationDate'],
          message:
            'Publication date must be after the exam',
        });
      }

      if (Object.keys(data).length === 0) {
        ctx.addIssue({
          code: 'custom',
          message:
            'At least one field is required',
        });
      }
    },
  );

/* -------------------------------------------------------------------------- */
/* Exam Schedule                                                              */
/* -------------------------------------------------------------------------- */

const examScheduleFieldsSchema = z.object({
  ...context,

  examCycleId: objectIdSchema,

  termId: objectIdSchema.optional(),

  standardId: objectIdSchema,

  classId: objectIdSchema,

  divisionId: objectIdSchema,

  subjectId: objectIdSchema,

  examDate: z.coerce.date(),

  startTime: time,

  endTime: time,

  room: z
    .string()
    .trim()
    .max(80)
    .optional(),

  invigilatorEmployeeId:
    objectIdSchema.optional(),

  maximumMarks: z
    .number()
    .min(1)
    .max(1000),

  passingMarks: z
    .number()
    .min(0)
    .max(1000),

  theoryMaximumMarks: z
    .number()
    .min(0)
    .max(1000)
    .default(0),

  practicalMaximumMarks: z
    .number()
    .min(0)
    .max(1000)
    .default(0),

  internalMaximumMarks: z
    .number()
    .min(0)
    .max(1000)
    .default(0),

  instructions: z
    .string()
    .trim()
    .max(3000)
    .optional(),
});

/* -------------------------------------------------------------------------- */
/* Create Exam Schedule                                                       */
/* -------------------------------------------------------------------------- */

export const createExamScheduleSchema =
  examScheduleFieldsSchema.superRefine(
    (data, ctx) => {
      if (data.endTime <= data.startTime) {
        ctx.addIssue({
          code: 'custom',
          path: ['endTime'],
          message:
            'End time must be after start time',
        });
      }

      if (
        data.passingMarks >
        data.maximumMarks
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['passingMarks'],
          message:
            'Passing marks cannot exceed maximum marks',
        });
      }

      const componentMarks =
        data.theoryMaximumMarks +
        data.practicalMaximumMarks +
        data.internalMaximumMarks;

      if (
        componentMarks !==
        data.maximumMarks
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['maximumMarks'],
          message:
            'Component maximum marks must equal maximum marks',
        });
      }
    },
  );

/* -------------------------------------------------------------------------- */
/* Update Exam Schedule                                                       */
/* -------------------------------------------------------------------------- */

const updateExamScheduleFieldsSchema =
  examScheduleFieldsSchema
    .omit(contextOmitMask)
    .partial()
    .extend({
      version: z
        .number()
        .int()
        .min(0)
        .optional(),
    });

export const updateExamScheduleSchema =
  updateExamScheduleFieldsSchema.superRefine(
    (data, ctx) => {
      if (
        data.startTime !== undefined &&
        data.endTime !== undefined &&
        data.endTime <= data.startTime
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['endTime'],
          message:
            'End time must be after start time',
        });
      }

      if (
        data.maximumMarks !== undefined &&
        data.passingMarks !== undefined &&
        data.passingMarks >
          data.maximumMarks
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['passingMarks'],
          message:
            'Passing marks cannot exceed maximum marks',
        });
      }

      const hasAllMarkComponents =
        data.maximumMarks !== undefined &&
        data.theoryMaximumMarks !== undefined &&
        data.practicalMaximumMarks !== undefined &&
        data.internalMaximumMarks !== undefined;

      if (hasAllMarkComponents) {
        const componentMarks =
          data.theoryMaximumMarks! +
          data.practicalMaximumMarks! +
          data.internalMaximumMarks!;

        if (
          componentMarks !==
          data.maximumMarks
        ) {
          ctx.addIssue({
            code: 'custom',
            path: ['maximumMarks'],
            message:
              'Component maximum marks must equal maximum marks',
          });
        }
      }

      if (Object.keys(data).length === 0) {
        ctx.addIssue({
          code: 'custom',
          message:
            'At least one field is required',
        });
      }
    },
  );

/* -------------------------------------------------------------------------- */
/* Reschedule Exam                                                            */
/* -------------------------------------------------------------------------- */

export const rescheduleExamSchema = z
  .object({
    examDate: z.coerce.date(),

    startTime: time,

    endTime: time,

    room: z
      .string()
      .trim()
      .max(80)
      .optional(),

    invigilatorEmployeeId:
      objectIdSchema.optional(),

    reason: z
      .string()
      .trim()
      .min(3)
      .max(1000),
  })
  .superRefine((data, ctx) => {
    if (data.endTime <= data.startTime) {
      ctx.addIssue({
        code: 'custom',
        path: ['endTime'],
        message:
          'End time must be after start time',
      });
    }
  });

/* -------------------------------------------------------------------------- */
/* Exam List Query                                                            */
/* -------------------------------------------------------------------------- */

export const examListQuerySchema = z.object({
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

  examCycleId:
    objectIdSchema.optional(),

  standardId:
    objectIdSchema.optional(),

  classId:
    objectIdSchema.optional(),

  divisionId:
    objectIdSchema.optional(),

  subjectId:
    objectIdSchema.optional(),

  studentId:
    objectIdSchema.optional(),

  status: z
    .string()
    .trim()
    .max(40)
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