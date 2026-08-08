# Phase 9: Fees and Finance

## Objectives

Phase 9 extends the existing School Management ERP modular monolith with complete school fee and expense tracking.

This phase implements:

- Fee heads and fee structures
- Class and student-specific fee assignment
- Installments and invoice generation
- Scholarships, sibling concessions, staff-child concessions and custom discounts
- Cash, UPI, bank transfer, cheque, card and online gateway payment modes
- Idempotent payment collection
- Unique receipts and PDF receipt generation
- Automatic fixed or daily late fines
- Online payment signature verification
- Refund approval workflow
- Receipt cancellation and payment reversal workflow
- Fee defaulter reports
- Automated and manual fee reminders
- Daily cash closing
- Expense categories, private bill attachments and expense approval
- Financial summaries
- Parent fee visibility
- Redis/BullMQ-based automatic reminder processing
- Audit and transactional outbox events

Financial values are stored as integer paise. No payment, receipt, refund, discount or expense record is permanently deleted.

---

## Folder Structure

### New backend files

```text
server/src/
  modules/
    fees/
      fee.model.ts
      fee.validation.ts
      fee.service.ts
      fee.controller.ts
      fee.routes.ts

    expenses/
      expense.model.ts
      expense.validation.ts
      expense.service.ts
      expense.controller.ts
      expense.routes.ts

  jobs/
    feeReminder.worker.ts

  queues/
    feeReminder.queue.ts

  seed/
    phase9.seed.ts

  tests/
    unit/
      phase9.validation.test.ts

    api/
      feesFinance.api.test.ts
```

### New frontend files

```text
client/src/
  features/
    phase9/
      phase9.api.ts
      phase9.types.ts

  pages/
    Phase9Pages.tsx
```

### Updated files

```text
server/src/config/env.ts
server/src/jobs/outbox.worker.ts
server/src/modules/permissions/permission.constants.ts
server/src/routes/v1.routes.ts
server/src/scripts/createIndexes.ts
server/src/seed/development.seed.ts
server/src/seed/roles.seed.ts
server/src/seed/seed.constants.ts
server/src/worker.ts
server/.env.example
server/package.json

client/src/app/router.tsx
client/src/components/layout/Sidebar.tsx
client/src/components/layout/navigation.ts
client/src/locales/en/common.json
client/src/locales/hi/common.json
client/src/locales/mr/common.json
client/src/services/baseApi.ts
client/package.json

docker-compose.yml
package.json
README.md
```

---

## Installation Commands

### Docker development

```bash
docker compose up --build -d
docker compose exec server npm run seed
docker compose exec server npm run indexes
```

### Local application with Docker infrastructure

```bash
docker compose up -d mongo mongo-init redis
npm run install:all
npm run seed
npm run dev
```

Run the background worker separately:

```bash
npm run worker
```

### Quality checks

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

Run API integration tests in PowerShell:

```powershell
$env:RUN_INTEGRATION_TESTS="true"
npm run test --prefix server
```

---

## Environment Variables

Phase 9 adds the following server variables:

```env
PAYMENT_PROVIDER=manual
PAYMENT_KEY_ID=
PAYMENT_KEY_SECRET=
PAYMENT_WEBHOOK_SECRET=
```

### Development mode

Keep `PAYMENT_PROVIDER=manual` when no payment gateway is configured. Staff can still record verified cash, UPI, bank, cheque and card payments manually.

### Online gateway mode

To enable `/api/v1/fees/payments/verify-online`, configure:

```env
PAYMENT_PROVIDER=your_provider
PAYMENT_KEY_ID=provider-key-id
PAYMENT_KEY_SECRET=provider-signature-secret
PAYMENT_WEBHOOK_SECRET=provider-webhook-secret
```

The implemented verification contract uses:

```text
HMAC-SHA256(invoiceId + "|" + amountInPaise + "|" + providerOrderId + "|" + providerPaymentId)
```

A production gateway adapter may map its provider-specific callback into this stable internal verification contract.

Never expose payment secrets through client variables.

---

## Backend Implementation

### Fee database models

**File: `server/src/modules/fees/fee.model.ts`**

Defines:

- `FeeHeadModel`
- `FeeStructureModel`
- `StudentFeeAssignmentModel`
- `FeeInvoiceModel`
- `PaymentModel`
- `ReceiptModel`
- `FeeDiscountRequestModel`
- `FeeRefundModel`
- `ReceiptCancellationModel`
- `FeeReminderModel`
- `CashClosingModel`

### Fee validation

**File: `server/src/modules/fees/fee.validation.ts`**

Validates:

- Tenant context
- Fee-head create/update
- Fee structures and installments
- Unique installment sequence
- Late-fine configuration
- Student fee assignment
- Manual payments
- Gateway payment verification
- Discounts
- Refunds
- Receipt cancellation
- Reminder requests
- Cash closing
- Report date ranges

### Fee service

**File: `server/src/modules/fees/fee.service.ts`**

Contains the financial business rules.

Important safeguards:

- Mongoose transactions for fee assignment, payment, refund, cancellation and discount approval
- Idempotency keys for payment retries
- Branch-scoped sequence generation
- Integer paise calculations
- Server-side parent-child access validation
- Published fee structure requirement
- Active student enrollment validation
- Automatic late-fine refresh before payment and defaulter reporting
- Payment balance validation
- Refundable amount validation
- Receipt cancellation cannot occur after a processed refund
- Parent access only to mapped children with `viewFees`
- HMAC verification for online payments
- PDF receipt generation
- Durable outbox events

### Fee controller

**File: `server/src/modules/fees/fee.controller.ts`**

Handles HTTP request/response conversion and audit recording. Business logic remains in the service.

### Fee routes

**File: `server/src/modules/fees/fee.routes.ts`**

Applies:

- Authentication
- Permission middleware
- Zod validation
- Async error handling

### Expense database models

**File: `server/src/modules/expenses/expense.model.ts`**

Defines:

- `ExpenseCategoryModel`
- `ExpenseModel`

### Expense validation

**File: `server/src/modules/expenses/expense.validation.ts`**

Validates:

- Tenant context
- Categories
- Amounts
- Vendor and description
- Expense date
- Payment mode
- Transaction reference for non-cash expenses
- Approval decisions

### Expense service

**File: `server/src/modules/expenses/expense.service.ts`**

Implements:

- Category management
- Expense creation and editing
- Private PDF/image bill attachment through the shared secure file module
- Approval/rejection
- Self-approval prevention
- Paid status
- Expense summaries by category and payment mode

### Automatic reminder worker

**File: `server/src/jobs/feeReminder.worker.ts`**

The worker:

- Runs from BullMQ
- Finds upcoming, due and overdue invoices
- Refreshes late fines
- Updates overdue status
- Deduplicates recent reminders
- Creates in-app and web-push reminder events
- Produces transactional outbox notifications

### Reminder queue

**File: `server/src/queues/feeReminder.queue.ts`**

Schedules the recurring fee-reminder scan.

### Phase 9 seed

**File: `server/src/seed/phase9.seed.ts`**

Creates local development fixtures for:

- Tuition fee head
- Published Standard 8 fee structure
- Student fee assignment
- Unpaid invoice
- Utilities expense category
- Pending expense

---

## Frontend Implementation

### RTK Query API

**File: `client/src/features/phase9/phase9.api.ts`**

Provides hooks for:

- Fee heads
- Fee structures
- Assignments
- Invoices
- Payments
- Receipts
- Discounts
- Refunds
- Receipt cancellations
- Defaulters
- Reminders
- Cash closing
- Financial summaries
- Expense categories
- Expenses
- Expense approval/payment

### Types

**File: `client/src/features/phase9/phase9.types.ts`**

Defines strongly typed frontend contracts for finance data.

### Phase 9 pages

**File: `client/src/pages/Phase9Pages.tsx`**

Exports:

- `FeesPage`
- `FeeDefaultersPage`
- `ExpensesPage`
- `FinancialReportsPage`

Frontend capabilities include:

- Create fee heads
- Create and publish fee structures
- Assign structures to students
- Record payment and download receipt
- Parent fee history
- Request and approve discounts
- Request and approve refunds
- Request and approve receipt cancellation
- Defaulter reminder actions
- Create expenses with private bill attachments
- Approve expenses
- Mark approved expenses paid
- Finalise daily cash
- Financial summary cards
- Permission-sensitive controls

---

## Database Models and Indexes

### Fee heads

Unique:

```text
branchId + academicYearId + code
```

### Fee structures

Unique:

```text
branchId + academicYearId + code
```

Query index:

```text
branchId + academicYearId + standardId + classId + status
```

### Student fee assignments

Unique active assignment:

```text
studentId + academicYearId + feeStructureId
```

### Fee invoices

Unique invoice number:

```text
branchId + academicYearId + invoiceNumber
```

Unique installment:

```text
feeAssignmentId + installmentSequence
```

Report index:

```text
branchId + academicYearId + studentId + dueDate + status
```

### Payments

Unique retry protection:

```text
branchId + idempotencyKey
```

Unique payment number:

```text
branchId + academicYearId + paymentNumber
```

### Receipts

Unique:

```text
branchId + academicYearId + receiptNumber
paymentId
```

### Discounts

Only one pending request per invoice.

### Receipt cancellations

Only one pending cancellation per receipt.

### Cash closing

Only one closing per branch and date.

### Expense categories

Unique branch/year category code.

### Expenses

Unique branch/year expense number with date and status indexes.

---

## API Reference

All routes use `/api/v1`.

### Fee heads

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/fees/heads` | `fees.view` |
| POST | `/fees/heads` | `fees.structure.manage` |
| PATCH | `/fees/heads/:id` | `fees.structure.manage` |
| DELETE | `/fees/heads/:id` | `fees.structure.manage` |

### Fee structures and assignments

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/fees/structures` | `fees.view` |
| POST | `/fees/structures` | `fees.structure.manage` |
| PATCH | `/fees/structures/:id` | `fees.structure.manage` |
| POST | `/fees/structures/:id/publish` | `fees.structure.manage` |
| POST | `/fees/assignments` | `fees.invoice.manage` |

### Invoices and payments

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/fees/invoices` | `fees.view` |
| GET | `/fees/invoices/:id` | `fees.view` |
| POST | `/fees/payments` | `fees.collect` |
| POST | `/fees/payments/verify-online` | `fees.pay.online` |
| GET | `/fees/receipts/:id` | `fees.view` |
| GET | `/fees/receipts/:id/pdf` | `fees.view` |

Manual payment example:

```json
{
  "invoiceId": "66a700000000000000000004",
  "amount": 100000,
  "paymentMode": "upi",
  "transactionReference": "UPI-20260804-001",
  "paidAt": "2026-08-04T10:00:00.000Z",
  "idempotencyKey": "unique-client-generated-key"
}
```

Online payment verification example:

```json
{
  "invoiceId": "66a700000000000000000004",
  "amount": 100000,
  "providerOrderId": "order_123",
  "providerPaymentId": "pay_123",
  "signature": "64-character-hex-hmac",
  "paidAt": "2026-08-04T10:00:00.000Z"
}
```

### Discounts

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/fees/discounts` | `fees.view` |
| POST | `/fees/discounts` | `fees.discount.request` |
| POST | `/fees/discounts/:id/review` | `fees.discount.approve` |

### Refunds

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/fees/refunds` | `fees.view` |
| POST | `/fees/refunds` | `fees.refund.request` |
| POST | `/fees/refunds/:id/review` | `fees.refund.approve` |

### Receipt cancellation

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/fees/receipt-cancellations` | `fees.view` |
| POST | `/fees/receipt-cancellations` | `receipt.cancel.request` |
| POST | `/fees/receipt-cancellations/:id/review` | `receipt.cancel.approve` |

### Defaulters and reminders

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/fees/defaulters` | `fees.view` |
| GET | `/fees/reminders` | `fees.view` |
| POST | `/fees/reminders` | `fees.reminder.manage` |

### Cash and reports

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/fees/cash-closings` | `fees.view` |
| POST | `/fees/cash-closings` | `cashClosing.manage` |
| GET | `/fees/reports/summary` | `financialReports.view` |

### Expenses

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/expenses/categories` | `expenses.view` |
| POST | `/expenses/categories` | `expenses.manage` |
| GET | `/expenses` | `expenses.view` |
| POST | `/expenses` | `expenses.create` |
| PATCH | `/expenses/:id` | `expenses.create` |
| POST | `/expenses/:id/review` | `expenses.approve` |
| POST | `/expenses/:id/pay` | `expenses.pay` |
| GET | `/expenses/reports/summary` | `financialReports.view` |

---

## Permission Design

### Accountant

Default accountant permissions include:

- Fee visibility
- Fee collection
- Fee structure management
- Invoice generation
- Discount requests
- Refund requests
- Receipt-cancellation requests
- Reminder management
- Cash closing
- Expense create/manage/pay
- Financial reports

The accountant does not receive default approval permissions.

### Principal

The Principal role includes complete-branch approval permissions for:

- Discounts
- Refunds
- Receipt cancellations
- Expenses

### Parent

Parents receive:

- `fees.view`
- `fees.pay.online`

These permissions remain limited to `assigned_students`. Every invoice and receipt operation is additionally validated against the active guardian-child link and its `viewFees` permission.

---

## Postman Testing

Import:

```text
postman/School-ERP-Phase-9.postman_collection.json
postman/School-ERP-Phase-9-Local.postman_environment.json
```

Run the folders in order:

1. Authentication
2. Fee Configuration
3. Invoices, Payments and Receipts
4. Approval Workflows
5. Defaulters, Reminders and Cash Closing
6. Expenses and Reports

Before repeating the complete workflow, reset local volumes because payment IDs, receipt numbers, idempotency keys, approvals and cash closings are intentionally persistent.

```bash
docker compose down -v --remove-orphans
docker compose up --build -d
docker compose exec server npm run seed
```

---

## Run Instructions

```bash
docker compose up --build -d
docker compose exec server npm run seed
docker compose exec server npm run indexes
```

Open:

```text
Frontend: http://localhost:5173
API:      http://localhost:8000/api/v1
Health:   http://localhost:8000/api/v1/health
```

View finance reminder worker logs:

```bash
docker compose logs -f worker
```

---

## Verification Checklist

- [ ] Fee heads can be created and archived safely
- [ ] Draft fee structures can be published
- [ ] Published structures generate installment invoices
- [ ] Duplicate active assignments are rejected
- [ ] Money remains stored in paise
- [ ] Payment retries return the original transaction
- [ ] Overpayment is rejected
- [ ] Receipt numbers are unique
- [ ] Receipt PDFs download successfully
- [ ] Parent sees only mapped-child invoices
- [ ] Online signatures are verified before recording payment
- [ ] Late fines are calculated from the configured grace period
- [ ] Discount requires approval
- [ ] Refund requires approval
- [ ] Receipt cancellation reverses payment and restores balance
- [ ] Processed-refund receipts cannot be cancelled
- [ ] Fee reminders are queued through BullMQ/outbox
- [ ] Daily cash closing prevents duplicate branch/date closing
- [ ] Expense requester cannot approve their own expense
- [ ] Approved expenses can be marked paid
- [ ] Financial summaries show billing, collections, refunds, discounts and expenses
- [ ] Cross-branch IDs return not found or permission denied
- [ ] Closed academic years reject financial configuration changes
- [ ] No financial record is permanently deleted

---

## Git Commit

```bash
git add .
git commit -m "feat: complete phase 9 fees and finance"
```
