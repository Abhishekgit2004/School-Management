import { z } from 'zod';
import { objectIdSchema } from '../masterData/masterData.validation.js';
import {
  EVENT_STATUSES,
  EVENT_TYPES,
} from './event.model.js';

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
/* Base Event Schema                                                          */
/* -------------------------------------------------------------------------- */

const eventFieldsSchema = z.object({
  ...tenantShape,

  name: z.string().trim().min(3).max(180),

  type: z.enum(EVENT_TYPES),

  description: z.string().trim().min(5).max(4000),

  startDate: z.coerce.date(),

  endDate: z.coerce.date(),

  venue: z.string().trim().min(2).max(220),

  standardIds: z
    .array(objectIdSchema)
    .max(30)
    .default([]),

  classIds: z
    .array(objectIdSchema)
    .max(100)
    .default([]),

  divisionIds: z
    .array(objectIdSchema)
    .max(200)
    .default([]),

  coordinatorEmployeeId: objectIdSchema,

  parentConsentRequired: z
    .boolean()
    .default(false),

  budgetMinor: z
    .number()
    .int()
    .min(0)
    .default(0),
});

/* -------------------------------------------------------------------------- */
/* Create Event                                                               */
/* -------------------------------------------------------------------------- */

export const eventCreateSchema =
  eventFieldsSchema.superRefine((data, ctx) => {
    if (data.endDate < data.startDate) {
      ctx.addIssue({
        code: 'custom',
        path: ['endDate'],
        message: 'End date cannot be before start date',
      });
    }
  });

/* -------------------------------------------------------------------------- */
/* Update Event                                                               */
/* -------------------------------------------------------------------------- */

const eventUpdateFieldsSchema = eventFieldsSchema
  .omit(tenantOmitMask)
  .partial();

export const eventUpdateSchema =
  eventUpdateFieldsSchema.superRefine((data, ctx) => {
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
  });

/* -------------------------------------------------------------------------- */
/* Event Action                                                               */
/* -------------------------------------------------------------------------- */

export const eventActionSchema = z.object({
  action: z.enum([
    'submit',
    'approve',
    'publish',
    'start',
    'complete',
    'cancel',
  ]),

  comment: z
    .string()
    .trim()
    .max(1000)
    .optional(),

  resultSummary: z
    .string()
    .trim()
    .max(3000)
    .optional(),

  winnerStudentIds: z
    .array(objectIdSchema)
    .max(50)
    .optional(),
});

/* -------------------------------------------------------------------------- */
/* Participants                                                               */
/* -------------------------------------------------------------------------- */

export const eventParticipantsSchema = z.object({
  studentIds: z
    .array(objectIdSchema)
    .min(1)
    .max(500),
});

/* -------------------------------------------------------------------------- */
/* Consent                                                                    */
/* -------------------------------------------------------------------------- */

export const eventConsentSchema = z.object({
  studentId: objectIdSchema,

  decision: z.enum([
    'approved',
    'declined',
  ]),

  comment: z
    .string()
    .trim()
    .max(1000)
    .optional(),
});

/* -------------------------------------------------------------------------- */
/* Attendance                                                                 */
/* -------------------------------------------------------------------------- */

export const eventAttendanceSchema = z.object({
  entries: z
    .array(
      z.object({
        studentId: objectIdSchema,

        attendanceStatus: z.enum([
          'present',
          'absent',
        ]),

        result: z
          .string()
          .trim()
          .max(1000)
          .optional(),

        position: z
          .string()
          .trim()
          .max(80)
          .optional(),
      }),
    )
    .min(1)
    .max(500),
});

/* -------------------------------------------------------------------------- */
/* Event Query                                                                */
/* -------------------------------------------------------------------------- */

export const eventQuerySchema = z.object({
  organisationId: objectIdSchema.optional(),

  schoolId: objectIdSchema.optional(),

  branchId: objectIdSchema.optional(),

  academicYearId: objectIdSchema.optional(),

  standardId: objectIdSchema.optional(),

  classId: objectIdSchema.optional(),

  divisionId: objectIdSchema.optional(),

  status: z
    .enum(EVENT_STATUSES)
    .optional(),

  type: z
    .enum(EVENT_TYPES)
    .optional(),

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
});