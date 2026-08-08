import { describe, expect, it } from 'vitest';
import { createExpenseSchema } from '../../modules/expenses/expense.validation.js';
import {
  collectPaymentSchema,
  createFeeStructureSchema,
  onlinePaymentVerificationSchema,
} from '../../modules/fees/fee.validation.js';
import { DEV_IDS } from '../../seed/seed.constants.js';

const tenant = {
  organisationId: DEV_IDS.organisationId,
  schoolId: DEV_IDS.schoolId,
  branchId: DEV_IDS.branchId,
  academicYearId: DEV_IDS.academicYearId,
};

describe('phase 9 fee and expense validation', () => {
  it('accepts an installment fee structure with a fixed late fine', () => {
    const result = createFeeStructureSchema.safeParse({
      ...tenant,
      name: 'Standard 8 Monthly Fees',
      code: 'STD8-MONTHLY',
      standardId: DEV_IDS.standardId,
      classId: DEV_IDS.classId,
      items: [{
        feeHeadId: DEV_IDS.feeHeadId,
        amount: 500_000,
        dueDate: '2026-08-15',
        installmentName: 'August Tuition',
        sequence: 1,
        lateFineType: 'fixed',
        lateFineAmount: 25_000,
        graceDays: 5,
      }],
    });
    expect(result.success).toBe(true);
  });

  it('rejects duplicate installment sequences', () => {
    const item = {
      feeHeadId: DEV_IDS.feeHeadId,
      amount: 100_000,
      dueDate: '2026-08-15',
      installmentName: 'Installment',
      sequence: 1,
      lateFineType: 'none',
      lateFineAmount: 0,
      graceDays: 0,
    } as const;
    expect(createFeeStructureSchema.safeParse({
      ...tenant,
      name: 'Duplicate sequence',
      code: 'DUP-SEQUENCE',
      standardId: DEV_IDS.standardId,
      items: [item, { ...item, installmentName: 'Second installment' }],
    }).success).toBe(false);
  });

  it('requires cheque details and electronic transaction references', () => {
    expect(collectPaymentSchema.safeParse({
      invoiceId: DEV_IDS.feeInvoiceId,
      amount: 50_000,
      paymentMode: 'cheque',
      idempotencyKey: 'phase9-cheque-key',
    }).success).toBe(false);
    expect(collectPaymentSchema.safeParse({
      invoiceId: DEV_IDS.feeInvoiceId,
      amount: 50_000,
      paymentMode: 'upi',
      transactionReference: 'UPI-20260804-001',
      idempotencyKey: 'phase9-upi-key-001',
    }).success).toBe(true);
  });

  it('validates online gateway signatures as SHA-256 hex values', () => {
    expect(onlinePaymentVerificationSchema.safeParse({
      invoiceId: DEV_IDS.feeInvoiceId,
      amount: 50_000,
      providerOrderId: 'order_demo_1',
      providerPaymentId: 'payment_demo_1',
      signature: 'a'.repeat(64),
    }).success).toBe(true);
    expect(onlinePaymentVerificationSchema.safeParse({
      invoiceId: DEV_IDS.feeInvoiceId,
      amount: 50_000,
      providerOrderId: 'order_demo_1',
      providerPaymentId: 'payment_demo_1',
      signature: 'not-a-signature',
    }).success).toBe(false);
  });

  it('requires a reference for non-cash expenses', () => {
    const common = {
      ...tenant,
      categoryId: DEV_IDS.expenseCategoryId,
      vendorName: 'Internet Provider',
      description: 'School broadband bill for August',
      amount: 125_000,
      expenseDate: '2026-08-04',
      paymentMode: 'bank_transfer' as const,
    };
    expect(createExpenseSchema.safeParse(common).success).toBe(false);
    expect(createExpenseSchema.safeParse({ ...common, transactionReference: 'NEFT-20260804-01' }).success).toBe(true);
  });
});
