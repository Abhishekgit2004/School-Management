import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { connectDatabase, disconnectDatabase } from '../../config/database.js';
import { connectRedis, disconnectRedis } from '../../config/redis.js';
import { ExpenseModel } from '../../modules/expenses/expense.model.js';
import {
  CashClosingModel,
  FeeDiscountRequestModel,
  FeeInvoiceModel,
  FeeRefundModel,
  PaymentModel,
  ReceiptCancellationModel,
  ReceiptModel,
} from '../../modules/fees/fee.model.js';
import { seedDevelopmentData } from '../../seed/development.seed.js';
import { DEV_CREDENTIALS, DEV_IDS } from '../../seed/seed.constants.js';

const run = process.env.RUN_INTEGRATION_TESTS === 'true';
const headers = (token: string) => ({
  Authorization: `Bearer ${token}`,
  'X-Organisation-Id': DEV_IDS.organisationId,
  'X-School-Id': DEV_IDS.schoolId,
  'X-Branch-Id': DEV_IDS.branchId,
  'X-Academic-Year-Id': DEV_IDS.academicYearId,
});

(run ? describe : describe.skip)('phase 9 fees and finance API', () => {
  const app = createApp();
  let accountantToken = '';
  let principalToken = '';
  let parentToken = '';
  let firstPaymentId = '';
  let firstReceiptId = '';

  beforeAll(async () => {
    await connectDatabase();
    await connectRedis();
    await seedDevelopmentData();
    await Promise.all([
      PaymentModel.deleteMany({ invoiceId: DEV_IDS.feeInvoiceId }),
      ReceiptModel.deleteMany({ invoiceId: DEV_IDS.feeInvoiceId }),
      FeeDiscountRequestModel.deleteMany({ invoiceId: DEV_IDS.feeInvoiceId }),
      FeeRefundModel.deleteMany({ invoiceId: DEV_IDS.feeInvoiceId }),
      ReceiptCancellationModel.deleteMany({ invoiceId: DEV_IDS.feeInvoiceId }),
      CashClosingModel.deleteMany({ branchId: DEV_IDS.branchId }),
    ]);
    await FeeInvoiceModel.updateOne(
      { _id: DEV_IDS.feeInvoiceId },
      { $set: { standardId: DEV_IDS.standardId, classId: DEV_IDS.classId, divisionId: DEV_IDS.divisionId, subtotal: 500_000, discountAmount: 0, lateFineAmount: 0, totalAmount: 500_000, paidAmount: 0, refundedAmount: 0, outstandingAmount: 500_000, status: 'unpaid', lines: [{ feeHeadId: DEV_IDS.feeHeadId, description: 'August Tuition Fee', amount: 500_000, discountAmount: 0, lateFineAmount: 0, netAmount: 500_000 }] }, $unset: { lastPaymentAt: 1 } },
    );
    await ExpenseModel.updateOne(
      { _id: DEV_IDS.expenseId },
      { $set: { status: 'pending', requestedBy: DEV_IDS.accountantUserId }, $unset: { approvedBy: 1, approvedAt: 1, paidAt: 1, rejectionReason: 1 } },
    );

    accountantToken = (await request(app).post('/api/v1/auth/staff/login').send(DEV_CREDENTIALS.accountant)).body.data.accessToken;
    principalToken = (await request(app).post('/api/v1/auth/staff/login').send(DEV_CREDENTIALS.principal)).body.data.accessToken;
    const challenge = await request(app).post('/api/v1/auth/parents/request-otp').send({ mobileNumber: DEV_CREDENTIALS.parent.mobileNumber });
    parentToken = (await request(app).post('/api/v1/auth/parents/verify-otp').send({ challengeId: challenge.body.data.challengeId, otp: DEV_CREDENTIALS.parent.otp })).body.data.accessToken;
  });

  afterAll(async () => {
    await Promise.all([disconnectRedis(), disconnectDatabase()]);
  });

  it('shows only mapped-child invoices to the parent', async () => {
    const response = await request(app)
      .get('/api/v1/fees/invoices')
      .set(headers(parentToken))
      .query({ studentId: DEV_IDS.studentId, academicYearId: DEV_IDS.academicYearId })
      .expect(200);
    expect(response.body.data.some((item: { _id: string }) => item._id === DEV_IDS.feeInvoiceId)).toBe(true);
  });

  it('collects an idempotent payment and generates a PDF receipt', async () => {
    const body = {
      invoiceId: DEV_IDS.feeInvoiceId,
      amount: 100_000,
      paymentMode: 'upi',
      transactionReference: 'UPI-PHASE9-001',
      paidAt: '2026-08-04T10:00:00.000Z',
      idempotencyKey: 'phase9-payment-key-001',
    };
    const created = await request(app).post('/api/v1/fees/payments').set(headers(accountantToken)).send(body).expect(201);
    firstPaymentId = created.body.data.payment._id;
    firstReceiptId = created.body.data.receipt._id;
    const repeated = await request(app).post('/api/v1/fees/payments').set(headers(accountantToken)).send(body).expect(200);
    expect(repeated.body.data.payment._id).toBe(firstPaymentId);
    const pdf = await request(app).get(`/api/v1/fees/receipts/${firstReceiptId}/pdf`).set(headers(parentToken)).expect(200);
    expect(pdf.headers['content-type']).toContain('application/pdf');
  });

  it('requires principal approval for discounts and refunds', async () => {
    const discount = await request(app)
      .post('/api/v1/fees/discounts')
      .set(headers(accountantToken))
      .send({ invoiceId: DEV_IDS.feeInvoiceId, discountType: 'custom', amount: 50_000, reason: 'Approved academic concession' })
      .expect(201);
    await request(app).post(`/api/v1/fees/discounts/${discount.body.data._id}/review`).set(headers(principalToken)).send({ decision: 'approve', comment: 'Verified' }).expect(200);

    const refund = await request(app)
      .post('/api/v1/fees/refunds')
      .set(headers(accountantToken))
      .send({ paymentId: firstPaymentId, amount: 25_000, reason: 'Duplicate amount paid by parent' })
      .expect(201);
    await request(app).post(`/api/v1/fees/refunds/${refund.body.data._id}/review`).set(headers(principalToken)).send({ decision: 'approve', comment: 'Bank refund verified' }).expect(200);

    const invoice = await request(app).get(`/api/v1/fees/invoices/${DEV_IDS.feeInvoiceId}`).set(headers(accountantToken)).expect(200);
    expect(invoice.body.data.invoice.discountAmount).toBe(50_000);
    expect(invoice.body.data.invoice.refundedAmount).toBe(25_000);
  });

  it('reverses a separate payment only through receipt-cancellation approval', async () => {
    const payment = await request(app)
      .post('/api/v1/fees/payments')
      .set(headers(accountantToken))
      .send({ invoiceId: DEV_IDS.feeInvoiceId, amount: 50_000, paymentMode: 'cash', paidAt: '2026-08-04T11:00:00.000Z', idempotencyKey: 'phase9-payment-key-002' })
      .expect(201);
    const cancellation = await request(app)
      .post('/api/v1/fees/receipt-cancellations')
      .set(headers(accountantToken))
      .send({ receiptId: payment.body.data.receipt._id, reason: 'Cash entry posted against the wrong receipt' })
      .expect(201);
    await request(app)
      .post(`/api/v1/fees/receipt-cancellations/${cancellation.body.data._id}/review`)
      .set(headers(principalToken))
      .send({ decision: 'approve', comment: 'Cash register checked' })
      .expect(200);
    const reversed = await PaymentModel.findById(payment.body.data.payment._id);
    expect(reversed?.status).toBe('reversed');
  });

  it('enforces separate expense requester, approver and payment responsibilities', async () => {
    await request(app)
      .post(`/api/v1/expenses/${DEV_IDS.expenseId}/review`)
      .set(headers(accountantToken))
      .send({ decision: 'approve' })
      .expect(403);
    await request(app)
      .post(`/api/v1/expenses/${DEV_IDS.expenseId}/review`)
      .set(headers(principalToken))
      .send({ decision: 'approve', comment: 'Bill verified' })
      .expect(200);
    const paid = await request(app).post(`/api/v1/expenses/${DEV_IDS.expenseId}/pay`).set(headers(accountantToken)).expect(200);
    expect(paid.body.data.status).toBe('paid');
  });
});
