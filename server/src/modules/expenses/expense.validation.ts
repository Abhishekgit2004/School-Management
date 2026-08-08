import { z } from 'zod';
import { objectIdSchema } from '../masterData/masterData.validation.js';

const tenantShape = {
  organisationId: objectIdSchema,
  schoolId: objectIdSchema,
  branchId: objectIdSchema,
  academicYearId: objectIdSchema,
};

const expenseUpdateOmitMask = {
  organisationId: true,
  schoolId: true,
  branchId: true,
  academicYearId: true,
  categoryId: true,
} as const;

const tenantSchema = z.object(tenantShape);

/* -------------------------------------------------------------------------- */
/* List Query                                                                 */
/* -------------------------------------------------------------------------- */

export const expenseListQuerySchema = z.object({
  page: z.coerce
    .number()
    .int()
    .positive()
    .default(1),

  limit: z.coerce
    .number()
    .int()
    .positive()
    .max(100)
    .default(25),

  organisationId: objectIdSchema.optional(),
  schoolId: objectIdSchema.optional(),
  branchId: objectIdSchema.optional(),
  academicYearId: objectIdSchema.optional(),

  categoryId: objectIdSchema.optional(),

  status: z
    .string()
    .trim()
    .max(30)
    .optional(),

  fromDate: z.coerce.date().optional(),
  toDate: z.coerce.date().optional(),

  search: z
    .string()
    .trim()
    .max(100)
    .optional(),
});

/* -------------------------------------------------------------------------- */
/* Expense Category                                                           */
/* -------------------------------------------------------------------------- */

export const createExpenseCategorySchema =
  tenantSchema.extend({
    name: z
      .string()
      .trim()
      .min(2)
      .max(120),

    code: z
      .string()
      .trim()
      .min(2)
      .max(30)
      .transform((value) =>
        value.toUpperCase(),
      ),

    description: z
      .string()
      .trim()
      .max(500)
      .optional(),
  });

/* -------------------------------------------------------------------------- */
/* Base Expense                                                               */
/* -------------------------------------------------------------------------- */

const expenseFieldsSchema = z.object({
  ...tenantShape,

  categoryId: objectIdSchema,

  vendorName: z
    .string()
    .trim()
    .min(2)
    .max(160),

  description: z
    .string()
    .trim()
    .min(5)
    .max(1500),

  amount: z.coerce
    .number()
    .int()
    .positive()
    .max(100_000_000_000),

  expenseDate: z.coerce.date(),

  paymentMode: z.enum([
    'cash',
    'upi',
    'bank_transfer',
    'cheque',
    'debit_card',
    'credit_card',
  ]),

  transactionReference: z
    .string()
    .trim()
    .max(150)
    .optional(),
});

/* -------------------------------------------------------------------------- */
/* Create Expense                                                             */
/* -------------------------------------------------------------------------- */

export const createExpenseSchema =
  expenseFieldsSchema.superRefine(
    (data, ctx) => {
      if (
        data.paymentMode !== 'cash' &&
        !data.transactionReference
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['transactionReference'],
          message:
            'Transaction reference is required for non-cash expenses',
        });
      }
    },
  );

/* -------------------------------------------------------------------------- */
/* Update Expense                                                             */
/* -------------------------------------------------------------------------- */

const updateExpenseFieldsSchema =
  expenseFieldsSchema
    .omit(expenseUpdateOmitMask)
    .partial()
    .extend({
      billFileId:
        objectIdSchema.optional(),

      version: z
        .number()
        .int()
        .nonnegative()
        .optional(),
    });

export const updateExpenseSchema =
  updateExpenseFieldsSchema.superRefine(
    (data, ctx) => {
      if (
        data.paymentMode !== undefined &&
        data.paymentMode !== 'cash' &&
        !data.transactionReference
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['transactionReference'],
          message:
            'Transaction reference is required for non-cash expenses',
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
/* Decision                                                                   */
/* -------------------------------------------------------------------------- */

export const expenseDecisionSchema = z.object({
  decision: z.enum([
    'approve',
    'reject',
  ]),

  comment: z
    .string()
    .trim()
    .max(1000)
    .optional(),
});