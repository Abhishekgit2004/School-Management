import { z } from 'zod';
import { objectIdSchema } from '../masterData/masterData.validation.js';

const money = z.coerce
  .number()
  .int()
  .nonnegative()
  .max(100_000_000_000);

const positiveMoney = money.min(1);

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

const feeStructureUpdateOmitMask = {
  ...tenantOmitMask,
  standardId: true,
  classId: true,
} as const;

const tenantSchema = z.object(tenantShape);

/* -------------------------------------------------------------------------- */
/* Finance List Query Base                                                    */
/* -------------------------------------------------------------------------- */

const financeListQueryBase = z.object({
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

  studentId: objectIdSchema.optional(),
  standardId: objectIdSchema.optional(),
  classId: objectIdSchema.optional(),
  divisionId: objectIdSchema.optional(),

  status: z
    .string()
    .trim()
    .max(50)
    .optional(),

  search: z
    .string()
    .trim()
    .max(100)
    .optional(),

  fromDate: z.coerce.date().optional(),

  toDate: z.coerce.date().optional(),
});

/* -------------------------------------------------------------------------- */
/* Finance Query                                                              */
/* -------------------------------------------------------------------------- */

export const financeListQuerySchema =
  financeListQueryBase.superRefine(
    (data, ctx) => {
      if (
        data.fromDate !== undefined &&
        data.toDate !== undefined &&
        data.fromDate > data.toDate
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['toDate'],
          message:
            'toDate must be on or after fromDate',
        });
      }
    },
  );

/* -------------------------------------------------------------------------- */
/* Fee Head                                                                   */
/* -------------------------------------------------------------------------- */

export const createFeeHeadSchema =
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

    category: z
      .string()
      .trim()
      .min(2)
      .max(80),

    description: z
      .string()
      .trim()
      .max(500)
      .optional(),

    isRefundable: z
      .boolean()
      .default(false),

    isOptional: z
      .boolean()
      .default(false),
  });

export const updateFeeHeadSchema =
  createFeeHeadSchema
    .omit(tenantOmitMask)
    .partial()
    .extend({
      version: z
        .number()
        .int()
        .nonnegative()
        .optional(),
    });

/* -------------------------------------------------------------------------- */
/* Structure Item                                                             */
/* -------------------------------------------------------------------------- */

const structureItemSchema = z
  .object({
    feeHeadId: objectIdSchema,

    amount: positiveMoney,

    dueDate: z.coerce.date(),

    installmentName: z
      .string()
      .trim()
      .min(1)
      .max(100),

    sequence: z
      .number()
      .int()
      .positive(),

    lateFineType: z
      .enum([
        'none',
        'fixed',
        'daily',
      ])
      .default('none'),

    lateFineAmount:
      money.default(0),

    graceDays: z
      .number()
      .int()
      .min(0)
      .max(365)
      .default(0),
  })
  .superRefine((data, ctx) => {
    if (
      data.lateFineType === 'none' &&
      data.lateFineAmount !== 0
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['lateFineAmount'],
        message:
          'Late fine amount must be zero when late fine is disabled',
      });
    }

    if (
      data.lateFineType !== 'none' &&
      data.lateFineAmount <= 0
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['lateFineAmount'],
        message:
          'Late fine amount is required',
      });
    }
  });

/* -------------------------------------------------------------------------- */
/* Fee Structure Base                                                         */
/* -------------------------------------------------------------------------- */

const feeStructureFieldsSchema = z.object({
  ...tenantShape,

  name: z
    .string()
    .trim()
    .min(2)
    .max(140),

  code: z
    .string()
    .trim()
    .min(2)
    .max(30)
    .transform((value) =>
      value.toUpperCase(),
    ),

  standardId: objectIdSchema,

  classId: objectIdSchema.optional(),

  items: z
    .array(structureItemSchema)
    .min(1)
    .max(100),
});

/* -------------------------------------------------------------------------- */
/* Create Fee Structure                                                       */
/* -------------------------------------------------------------------------- */

export const createFeeStructureSchema =
  feeStructureFieldsSchema.superRefine(
    (data, ctx) => {
      const sequences =
        new Set<number>();

      for (
        const [index, item]
        of data.items.entries()
      ) {
        if (
          sequences.has(item.sequence)
        ) {
          ctx.addIssue({
            code: 'custom',
            path: [
              'items',
              index,
              'sequence',
            ],
            message:
              'Installment sequence must be unique',
          });
        }

        sequences.add(item.sequence);
      }
    },
  );

/* -------------------------------------------------------------------------- */
/* Update Fee Structure                                                       */
/* -------------------------------------------------------------------------- */

const updateFeeStructureFieldsSchema =
  feeStructureFieldsSchema
    .omit(feeStructureUpdateOmitMask)
    .partial()
    .extend({
      version: z
        .number()
        .int()
        .nonnegative()
        .optional(),
    });

export const updateFeeStructureSchema =
  updateFeeStructureFieldsSchema.superRefine(
    (data, ctx) => {
      if (data.items) {
        const sequences =
          new Set<number>();

        for (
          const [index, item]
          of data.items.entries()
        ) {
          if (
            sequences.has(item.sequence)
          ) {
            ctx.addIssue({
              code: 'custom',
              path: [
                'items',
                index,
                'sequence',
              ],
              message:
                'Installment sequence must be unique',
            });
          }

          sequences.add(item.sequence);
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
/* Assignment                                                                 */
/* -------------------------------------------------------------------------- */

export const assignFeeStructureSchema =
  tenantSchema.extend({
    studentId: objectIdSchema,

    feeStructureId: objectIdSchema,

    concessionAmount:
      money.default(0),

    concessionReason: z
      .string()
      .trim()
      .max(500)
      .optional(),
  });

/* -------------------------------------------------------------------------- */
/* Payment                                                                    */
/* -------------------------------------------------------------------------- */

export const collectPaymentSchema = z
  .object({
    invoiceId: objectIdSchema,

    amount: positiveMoney,

    paymentMode: z.enum([
      'cash',
      'upi',
      'bank_transfer',
      'cheque',
      'debit_card',
      'credit_card',
      'online_gateway',
    ]),

    transactionReference: z
      .string()
      .trim()
      .max(150)
      .optional(),

    chequeNumber: z
      .string()
      .trim()
      .max(50)
      .optional(),

    bankName: z
      .string()
      .trim()
      .max(120)
      .optional(),

    paidAt: z.coerce
      .date()
      .default(() => new Date()),

    idempotencyKey: z
      .string()
      .trim()
      .min(12)
      .max(120),
  })
  .superRefine((data, ctx) => {
    if (
      data.paymentMode === 'cheque' &&
      !data.chequeNumber
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['chequeNumber'],
        message:
          'Cheque number is required',
      });
    }

    const requiresReference = [
      'upi',
      'bank_transfer',
      'debit_card',
      'credit_card',
      'online_gateway',
    ].includes(data.paymentMode);

    if (
      requiresReference &&
      !data.transactionReference
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['transactionReference'],
        message:
          'Transaction reference is required',
      });
    }
  });

/* -------------------------------------------------------------------------- */
/* Online Payment Verification                                                */
/* -------------------------------------------------------------------------- */

export const onlinePaymentVerificationSchema =
  z.object({
    invoiceId: objectIdSchema,

    amount: positiveMoney,

    providerOrderId: z
      .string()
      .trim()
      .min(3)
      .max(150),

    providerPaymentId: z
      .string()
      .trim()
      .min(3)
      .max(150),

    signature: z
      .string()
      .trim()
      .regex(/^[a-fA-F0-9]{64}$/),

    paidAt: z.coerce
      .date()
      .default(() => new Date()),
  });

/* -------------------------------------------------------------------------- */
/* Discount                                                                   */
/* -------------------------------------------------------------------------- */

export const discountRequestSchema = z.object({
  invoiceId: objectIdSchema,

  discountType: z.enum([
    'scholarship',
    'sibling',
    'staff_child',
    'custom',
    'waiver',
  ]),

  amount: positiveMoney,

  reason: z
    .string()
    .trim()
    .min(5)
    .max(1000),
});

/* -------------------------------------------------------------------------- */
/* Decision                                                                   */
/* -------------------------------------------------------------------------- */

export const decisionSchema = z.object({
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

/* -------------------------------------------------------------------------- */
/* Refund                                                                     */
/* -------------------------------------------------------------------------- */

export const refundRequestSchema = z.object({
  paymentId: objectIdSchema,

  amount: positiveMoney,

  reason: z
    .string()
    .trim()
    .min(5)
    .max(1000),
});

/* -------------------------------------------------------------------------- */
/* Cancellation                                                               */
/* -------------------------------------------------------------------------- */

export const cancellationRequestSchema = z.object({
  receiptId: objectIdSchema,

  reason: z
    .string()
    .trim()
    .min(5)
    .max(1000),
});

/* -------------------------------------------------------------------------- */
/* Reminder                                                                   */
/* -------------------------------------------------------------------------- */

export const reminderSchema = z.object({
  invoiceIds: z
    .array(objectIdSchema)
    .min(1)
    .max(500),

  reminderType: z.enum([
    'upcoming_due',
    'due',
    'overdue',
    'final',
  ]),

  channels: z
    .array(
      z.enum([
        'in_app',
        'email',
        'sms',
        'web_push',
      ]),
    )
    .min(1)
    .max(4),
});

/* -------------------------------------------------------------------------- */
/* Cash Closing                                                               */
/* -------------------------------------------------------------------------- */

export const cashClosingSchema =
  tenantSchema.extend({
    closingDate: z.coerce.date(),

    actualCash: money,

    notes: z
      .string()
      .trim()
      .max(1000)
      .optional(),
  });

/* -------------------------------------------------------------------------- */
/* Report Query                                                               */
/* -------------------------------------------------------------------------- */

const reportQueryFieldsSchema =
  financeListQueryBase.extend({
    groupBy: z
      .enum([
        'day',
        'month',
        'payment_mode',
        'class',
        'division',
      ])
      .optional(),
  });

export const reportQuerySchema =
  reportQueryFieldsSchema.superRefine(
    (data, ctx) => {
      if (
        data.fromDate !== undefined &&
        data.toDate !== undefined &&
        data.fromDate > data.toDate
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['toDate'],
          message:
            'toDate must be on or after fromDate',
        });
      }
    },
  );