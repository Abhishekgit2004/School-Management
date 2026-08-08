# Phase 10: Staff and Administration

## Objectives

Phase 10 extends the existing modular-monolith School Management ERP with the operational modules required for employees and school administration:

- Staff attendance and attendance correction
- Leave types, balances and multi-stage approvals
- Payroll calculation, finalisation, payment and salary slips
- Certificate request, approval, issue, cancellation and QR verification
- Inventory, stock movements, asset assignments and maintenance
- Parent-teacher meeting scheduling, booking, notes and acknowledgement
- Parent/staff helpdesk tickets, assignment, escalation and feedback

The existing authentication, tenant isolation, permission scopes, audit logging, transactional outbox, private file storage and closed-academic-year controls remain unchanged.

No library management module is included.

---

## Folder Structure

```text
server/src/
  modules/
    administration/
      administration.access.ts

    staffAttendance/
      staffAttendance.model.ts
      staffAttendance.validation.ts
      staffAttendance.service.ts
      staffAttendance.controller.ts
      staffAttendance.routes.ts

    leaves/
      leave.model.ts
      leave.validation.ts
      leave.service.ts
      leave.controller.ts
      leave.routes.ts

    payroll/
      payroll.model.ts
      payroll.validation.ts
      payroll.service.ts
      payroll.controller.ts
      payroll.routes.ts

    certificates/
      certificate.model.ts
      certificate.validation.ts
      certificate.service.ts
      certificate.controller.ts
      certificate.routes.ts

    inventory/
      inventory.model.ts
      inventory.validation.ts
      inventory.service.ts
      inventory.controller.ts
      inventory.routes.ts

    parentMeetings/
      parentMeeting.model.ts
      parentMeeting.validation.ts
      parentMeeting.service.ts
      parentMeeting.controller.ts
      parentMeeting.routes.ts

    helpdesk/
      helpdesk.model.ts
      helpdesk.validation.ts
      helpdesk.service.ts
      helpdesk.controller.ts
      helpdesk.routes.ts

  seed/
    phase10.seed.ts

  tests/
    unit/
      phase10.validation.test.ts
    api/
      phase10Administration.api.test.ts

client/src/
  features/phase10/
    phase10.types.ts
    phase10.api.ts

  pages/
    Phase10Pages.tsx

postman/
  School-ERP-Phase-10.postman_collection.json
  School-ERP-Phase-10-Local.postman_environment.json
```

Phase 10 also updates:

```text
server/src/routes/v1.routes.ts
server/src/modules/permissions/permission.constants.ts
server/src/seed/roles.seed.ts
server/src/seed/development.seed.ts
server/src/seed/seed.constants.ts
server/src/scripts/createIndexes.ts
client/src/app/router.tsx
client/src/services/baseApi.ts
client/src/components/layout/navigation.ts
client/src/locales/en/common.json
client/src/locales/hi/common.json
client/src/locales/mr/common.json
package.json
server/package.json
client/package.json
README.md
```

---

## Installation Commands

### Docker workflow

```bash
docker compose up --build -d
docker compose exec server npm run seed
docker compose exec server npm run indexes
```

### Local application workflow

Start MongoDB replica set and Redis:

```bash
docker compose up -d mongo mongo-init redis
```

Create local environment files:

```powershell
Copy-Item server/.env.example server/.env
Copy-Item client/.env.example client/.env
```

Install dependencies:

```bash
npm run install:all
```

Seed local development data:

```bash
npm run seed
```

Run API and client:

```bash
npm run dev
```

Run the background worker separately:

```bash
npm run worker
```

---

## Environment Variables

Phase 10 does not add a new production secret. It reuses the validated variables from previous phases.

Important existing variables:

```env
NODE_ENV=development
PORT=8000
SERVER_URL=http://localhost:8000
CLIENT_URL=http://localhost:5173
MONGODB_URI=mongodb://mongo:27017/school_erp?replicaSet=rs0
REDIS_URL=redis://redis:6379
ACCESS_TOKEN_SECRET=replace-with-a-long-secret
REFRESH_TOKEN_SECRET=replace-with-a-long-secret
COOKIE_SECURE=false
COOKIE_SAME_SITE=lax
STORAGE_PROVIDER=local
ENABLE_DEV_SEED=true
DEV_EXPOSE_AUTH_SECRETS=true
```

`SERVER_URL` is used to generate the public QR-verification URL included in issued certificate PDFs.

Production must use:

- Replica-set-enabled MongoDB
- Secure cookies
- Exact CORS origins
- Private S3-compatible storage
- Strong independent token secrets
- Development seed disabled

---

## Backend Implementation

### Shared administration access

**File: `server/src/modules/administration/administration.access.ts`**

Provides reusable employee identity resolution, own-record filters, branch-wide administrative checks, employee-resource access checks and academic-year locking.

### Staff attendance

**Files:**

```text
server/src/modules/staffAttendance/staffAttendance.model.ts
server/src/modules/staffAttendance/staffAttendance.validation.ts
server/src/modules/staffAttendance/staffAttendance.service.ts
server/src/modules/staffAttendance/staffAttendance.controller.ts
server/src/modules/staffAttendance/staffAttendance.routes.ts
```

Implemented:

- Check-in and check-out
- Present, absent, late, half-day, leave and work-from-home status
- Automatic worked-minute calculation
- Employee-own or branch-authorised access
- Attendance locking
- Correction request and approval
- Old/new values and reason preservation
- Monthly summary
- Audit/outbox events
- One attendance record per employee/date

Locked attendance cannot be silently edited.

### Leaves

**Files:**

```text
server/src/modules/leaves/leave.model.ts
server/src/modules/leaves/leave.validation.ts
server/src/modules/leaves/leave.service.ts
server/src/modules/leaves/leave.controller.ts
server/src/modules/leaves/leave.routes.ts
```

Implemented:

- Configurable leave types
- Paid/unpaid leave classification
- Academic-year leave balances
- Full-day and half-day requests
- Overlap prevention
- Balance reservation while pending
- Insufficient-balance prevention
- Reporting-manager review
- Principal approval
- HR verification
- Cancellation and balance release
- Teacher-leave outbox event for substitution planning
- Closed-year protection

Workflow:

```text
Submitted
  ↓
Manager Approved
  ↓
Principal Approved
  ↓
HR Verified
```

A rejection at any stage releases reserved leave balance.

### Payroll

**Files:**

```text
server/src/modules/payroll/payroll.model.ts
server/src/modules/payroll/payroll.validation.ts
server/src/modules/payroll/payroll.service.ts
server/src/modules/payroll/payroll.controller.ts
server/src/modules/payroll/payroll.routes.ts
```

Implemented:

- Salary structures
- Basic salary, allowances and deductions
- Effective-dated employee salary assignments
- Monthly payroll runs
- Attendance-based calculation
- Verified paid/unpaid leave integration
- Attendance deductions
- Bonus and manual adjustment support
- Payroll finalisation transaction
- Payment status and bank reference
- PDF salary slips
- Own salary-slip access for employees
- Strict payroll permissions

All salary values are stored as integer minor currency units.

Finalised payroll cannot be recalculated. Paid payroll cannot be modified.

### Certificates

**Files:**

```text
server/src/modules/certificates/certificate.model.ts
server/src/modules/certificates/certificate.validation.ts
server/src/modules/certificates/certificate.service.ts
server/src/modules/certificates/certificate.controller.ts
server/src/modules/certificates/certificate.routes.ts
```

Supported certificate types:

- Bonafide
- Leaving
- Transfer
- Character
- Attendance
- Fee
- No-dues
- Achievement
- Custom

Implemented:

- Certificate templates
- Parent or office request
- Verification
- Approval/rejection
- Unique certificate number
- PDF generation
- QR verification
- Public verification endpoint
- Issue history
- Cancellation
- Parent mapped-child access

Workflow:

```text
Requested → Verified → Approved → Issued
```

Certificate records are never permanently deleted.

### Inventory and assets

**Files:**

```text
server/src/modules/inventory/inventory.model.ts
server/src/modules/inventory/inventory.validation.ts
server/src/modules/inventory/inventory.service.ts
server/src/modules/inventory/inventory.controller.ts
server/src/modules/inventory/inventory.routes.ts
```

Implemented:

- Inventory categories
- Stock items
- Purchase price and vendor details
- Warranty and location
- Stock in/out
- Adjustment, damaged, lost and returned movements
- Transaction numbers
- Before/after stock snapshots
- Negative-stock prevention
- Asset tags
- Employee/student/department/classroom assignment
- Asset return and condition
- Maintenance and repair records
- Low-stock summary

This is inventory management, not library management.

### Parent-teacher meetings

**Files:**

```text
server/src/modules/parentMeetings/parentMeeting.model.ts
server/src/modules/parentMeetings/parentMeeting.validation.ts
server/src/modules/parentMeetings/parentMeeting.service.ts
server/src/modules/parentMeetings/parentMeeting.controller.ts
server/src/modules/parentMeetings/parentMeeting.routes.ts
```

Implemented:

- Meeting schedules
- Standard/class/division targeting
- Teacher availability slots
- Booking windows
- Capacity-safe parent booking transaction
- Parent-child mapping validation
- Booking status
- Meeting notes
- Private staff notes
- Follow-up actions and dates
- Parent acknowledgement

A parent cannot book a slot for an unmapped child.

### Helpdesk

**Files:**

```text
server/src/modules/helpdesk/helpdesk.model.ts
server/src/modules/helpdesk/helpdesk.validation.ts
server/src/modules/helpdesk/helpdesk.service.ts
server/src/modules/helpdesk/helpdesk.controller.ts
server/src/modules/helpdesk/helpdesk.routes.ts
```

Categories:

- Academic
- Fees
- Transport
- Teacher communication
- Student issue
- Document request
- Technical issue
- General query

Implemented:

- Unique ticket numbers
- Parent and staff ticket creation
- Priority
- Department and employee assignment
- Parent-visible messages
- Staff-only internal comments
- Escalation level
- Resolution notes/date
- Status lifecycle
- Parent feedback and rating
- Tenant-safe parent ticket creation
- Parent-own ticket isolation
- Helpdesk summary

---

## Frontend Implementation

### RTK Query API

**File: `client/src/features/phase10/phase10.api.ts`**

Provides typed endpoints and cache invalidation for every Phase 10 module.

### Shared types

**File: `client/src/features/phase10/phase10.types.ts`**

Contains Phase 10 API records and request types.

### Pages

**File: `client/src/pages/Phase10Pages.tsx`**

Routes:

```text
/staff-attendance
/leaves
/payroll
/certificates
/inventory
/parent-meetings
/helpdesk
```

The pages include:

- Permission-protected navigation
- Tenant and academic-year context
- Staff attendance marking and monthly summary
- Leave request and approval controls
- Payroll run calculation/finalisation/payment views
- Certificate request and issue workflow
- Inventory stock controls and low-stock cards
- Parent meeting schedules, slots and bookings
- Helpdesk ticket creation, replies and resolution
- Loading, error and empty states
- Mobile-compatible layout
- English, Hindi and Marathi navigation labels

---

## Database Models and Indexes

### Staff attendance

```text
StaffAttendance
StaffAttendanceCorrection
```

Indexes:

```text
branchId + employeeId + date                    unique
branchId + date + status
attendanceId + pending correction status       partial unique
```

### Leave

```text
LeaveType
LeaveBalance
LeaveRequest
```

Indexes:

```text
branchId + code                                      unique
branchId + academicYearId + employeeId + leaveTypeId unique
branchId + academicYearId + requestNumber            unique
branchId + employeeId + startDate + endDate + status
```

### Payroll

```text
SalaryStructure
EmployeeSalaryAssignment
PayrollRun
PayrollEntry
```

Indexes:

```text
branchId + salary structure code                    unique
branchId + employeeId + effectiveFrom
branchId + academicYearId + month + year            unique
payrollRunId + employeeId                           unique
```

### Certificates

```text
CertificateTemplate
CertificateRequest
Certificate
```

Indexes:

```text
branchId + type + template name                 unique
branchId + academicYearId + requestNumber       unique
branchId + certificateNumber                    unique
verificationCode                                unique
```

### Inventory

```text
InventoryCategory
InventoryItem
InventoryStockTransaction
AssetAssignment
AssetMaintenance
```

Important indexes:

```text
branchId + category code       unique
branchId + item code           unique
branchId + transaction number  unique
branchId + asset tag           unique
branchId + status + stock/reorder fields
```

### Parent meetings

```text
ParentMeetingSchedule
ParentMeetingSlot
ParentMeetingBooking
ParentMeetingNote
```

Indexes:

```text
branchId + academicYearId + date + status
scheduleId + teacherId + startTime              unique
slotId + studentId                              unique
bookingId                                       unique
```

### Helpdesk

```text
HelpdeskTicket
HelpdeskMessage
```

Indexes:

```text
branchId + academicYearId + ticketNumber        unique
branchId + status + priority + createdAt
message ticketId + createdAt
```

---

## API Reference

All protected endpoints use:

```text
Authorization: Bearer <access-token>
X-Organisation-Id
X-School-Id
X-Branch-Id
X-Academic-Year-Id
```

### Staff attendance

| Method | Endpoint | Permission | Purpose |
|---|---|---|---|
| GET | `/api/v1/staff-attendance` | `staffAttendance.view` | List own/scoped attendance |
| POST | `/api/v1/staff-attendance` | `staffAttendance.mark` | Mark or upsert attendance |
| PATCH | `/api/v1/staff-attendance/:id` | `staffAttendance.mark` | Update unlocked record |
| POST | `/api/v1/staff-attendance/:id/lock` | `staffAttendance.mark` | Lock attendance |
| POST | `/api/v1/staff-attendance/:id/corrections` | `staffAttendance.correction.request` | Request correction |
| GET | `/api/v1/staff-attendance/corrections` | `staffAttendance.correction.request` | List correction requests |
| POST | `/api/v1/staff-attendance/corrections/:id/review` | `staffAttendance.correction.approve` | Approve/reject correction |
| GET | `/api/v1/staff-attendance/reports/summary` | `staffAttendance.view` | Monthly summary |

Example attendance body:

```json
{
  "organisationId": "<id>",
  "schoolId": "<id>",
  "branchId": "<id>",
  "academicYearId": "<id>",
  "employeeId": "<id>",
  "date": "2026-08-05",
  "status": "present",
  "checkIn": "2026-08-05T03:30:00.000Z",
  "checkOut": "2026-08-05T12:30:00.000Z",
  "source": "manual"
}
```

### Leaves

| Method | Endpoint | Permission |
|---|---|---|
| GET/POST | `/api/v1/leaves/types` | `leave.view` / `leave.manage` |
| GET/POST | `/api/v1/leaves/balances` | `leave.view` / `leave.manage` |
| GET/POST | `/api/v1/leaves` | `leave.view` / `leave.create` |
| GET | `/api/v1/leaves/:id` | `leave.view` |
| POST | `/api/v1/leaves/:id/review` | `staff.leave.approve` |
| POST | `/api/v1/leaves/:id/cancel` | `leave.create` |

Example leave body:

```json
{
  "organisationId": "<id>",
  "schoolId": "<id>",
  "branchId": "<id>",
  "academicYearId": "<id>",
  "leaveTypeId": "<id>",
  "startDate": "2026-08-10",
  "endDate": "2026-08-10",
  "dayPart": "full_day",
  "reason": "Personal work",
  "attachmentFileIds": []
}
```

### Payroll

| Method | Endpoint | Permission |
|---|---|---|
| GET/POST | `/api/v1/payroll/structures` | `payroll.view` / `payroll.manage` |
| POST | `/api/v1/payroll/assignments` | `payroll.manage` |
| GET/POST | `/api/v1/payroll/runs` | `payroll.view` / `payroll.manage` |
| GET | `/api/v1/payroll/my-entries` | `payroll.view` | Own finalised salary records |
| POST | `/api/v1/payroll/runs/:id/calculate` | `payroll.manage` |
| GET | `/api/v1/payroll/runs/:id/entries` | `payroll.view` |
| PATCH | `/api/v1/payroll/entries/:id` | `payroll.manage` |
| GET | `/api/v1/payroll/entries/:id/salary-slip.pdf` | `payroll.view` |
| POST | `/api/v1/payroll/runs/:id/finalise` | `payroll.finalise` |
| POST | `/api/v1/payroll/runs/:id/pay` | `payroll.pay` |

### Certificates

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/api/v1/certificates/verify/:code` | Public |
| GET/POST | `/api/v1/certificates/templates` | `certificate.view` / `certificate.manage` |
| GET/POST | `/api/v1/certificates/requests` | `certificate.view` / `certificate.request` |
| POST | `/api/v1/certificates/requests/:id/decision` | `certificate.verify` |
| POST | `/api/v1/certificates/requests/:id/issue` | `certificate.issue` |
| GET | `/api/v1/certificates/:id` | `certificate.view` |
| GET | `/api/v1/certificates/:id/pdf` | `certificate.view` |
| POST | `/api/v1/certificates/:id/cancel` | `certificate.cancel` |

Decision body:

```json
{
  "decision": "verify",
  "comment": "Student details verified"
}
```

### Inventory

| Method | Endpoint | Permission |
|---|---|---|
| GET/POST | `/api/v1/inventory/categories` | `inventory.view` / `inventory.manage` |
| GET/POST | `/api/v1/inventory/items` | `inventory.view` / `inventory.manage` |
| POST | `/api/v1/inventory/stock-transactions` | `inventory.stock.manage` |
| GET | `/api/v1/inventory/items/:id/stock-transactions` | `inventory.view` |
| GET/POST | `/api/v1/inventory/assignments` | `inventory.view` / `inventory.assign` |
| POST | `/api/v1/inventory/assignments/:id/return` | `inventory.assign` |
| GET/POST | `/api/v1/inventory/maintenance` | `inventory.view` / `inventory.maintenance` |
| GET | `/api/v1/inventory/reports/summary` | `inventory.view` |

### Parent-teacher meetings

| Method | Endpoint | Permission |
|---|---|---|
| GET/POST | `/api/v1/parent-meetings/schedules` | `parentMeeting.view` / `parentMeeting.manage` |
| POST | `/api/v1/parent-meetings/schedules/:id/publish` | `parentMeeting.manage` |
| GET | `/api/v1/parent-meetings/schedules/:id/slots` | `parentMeeting.view` |
| POST | `/api/v1/parent-meetings/slots` | `parentMeeting.manage` |
| GET | `/api/v1/parent-meetings/bookings` | `parentMeeting.view` |
| POST | `/api/v1/parent-meetings/bookings` | `parentMeeting.book` |
| PATCH | `/api/v1/parent-meetings/bookings/:id/status` | `parentMeeting.manage` |
| PUT | `/api/v1/parent-meetings/bookings/:id/note` | `parentMeeting.manage` |
| POST | `/api/v1/parent-meetings/bookings/:id/acknowledge` | `parentMeeting.book` |

### Helpdesk

| Method | Endpoint | Permission |
|---|---|---|
| GET/POST | `/api/v1/helpdesk` | `helpdesk.view` / `helpdesk.create` |
| GET | `/api/v1/helpdesk/reports/summary` | `helpdesk.view` |
| GET | `/api/v1/helpdesk/:id` | `helpdesk.view` |
| POST | `/api/v1/helpdesk/:id/messages` | `helpdesk.respond` |
| POST | `/api/v1/helpdesk/:id/assign` | `helpdesk.manage` |
| PATCH | `/api/v1/helpdesk/:id/status` | `helpdesk.respond` |
| POST | `/api/v1/helpdesk/:id/feedback` | `helpdesk.create` |

---

## Postman Testing

Import:

```text
postman/School-ERP-Phase-10.postman_collection.json
postman/School-ERP-Phase-10-Local.postman_environment.json
```

Recommended order:

1. Run local seed.
2. Login as Accountant, Principal and Teacher.
3. Request and verify Parent OTP.
4. Mark staff attendance.
5. Submit teacher leave.
6. Run the leave review request three times to move through Manager, Principal and HR stages.
7. Calculate the seeded August 2026 payroll.
8. List payroll entries.
9. Finalise payroll.
10. Mark payroll paid.
11. Parent requests a bonafide certificate.
12. Principal verifies and approves the request.
13. Principal issues the certificate.
14. Parent downloads the PDF.
15. Test public QR verification with the returned verification code.
16. List and update seeded inventory.
17. Parent books the seeded meeting slot.
18. Parent creates and replies to a helpdesk ticket.
19. Principal resolves the ticket.

Use a clean database when repeating the full stateful workflow:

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

Logs:

```bash
docker compose logs -f server
docker compose logs -f worker
docker compose logs -f client
```

Tests:

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

Integration tests in PowerShell:

```powershell
$env:RUN_INTEGRATION_TESTS="true"
npm run test --prefix server
```

---

## Local Seed Data

Phase 10 seed adds:

- Casual leave type
- Teacher leave balance
- Locked staff-attendance record
- Teacher salary structure and assignment
- August 2026 draft payroll run
- Bonafide certificate template
- Computer inventory category and laptop stock item
- Published parent-teacher meeting schedule and slot
- Seeded helpdesk ticket

Use development credentials only locally.

---

## Verification Checklist

- [ ] Staff can see only their own attendance unless assigned branch-wide permission
- [ ] Staff attendance date is unique per employee
- [ ] Locked attendance cannot be silently edited
- [ ] Correction request preserves old and new values
- [ ] Leave overlap and insufficient balance are rejected
- [ ] Leave passes Manager, Principal and HR stages
- [ ] Leave balance is reserved and released correctly
- [ ] Teacher leave creates a substitution-ready outbox event
- [ ] Payroll uses attendance and HR-verified leave
- [ ] Finalised payroll cannot be recalculated
- [ ] Salary information is permission protected
- [ ] Parent can request certificates only for mapped children
- [ ] Issued certificate PDF contains QR verification
- [ ] Public certificate verification exposes no unrelated student data
- [ ] Inventory stock cannot become negative
- [ ] Asset tags are unique per branch
- [ ] PTM slot capacity cannot be overbooked
- [ ] Parent cannot book for an unmapped child
- [ ] Internal helpdesk comments are hidden from parents
- [ ] Parent sees only their own helpdesk tickets
- [ ] Cross-school and cross-branch IDs are rejected
- [ ] Closed academic years are protected
- [ ] Important actions create audit/outbox records
- [ ] No library module exists

---

## Suggested Git Commit

```text
feat: complete phase 10 staff and administration workflows
```
