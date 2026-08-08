# Phase 12: Reports and Final Production Readiness

## Objectives

Phase 12 completes the planned School ERP roadmap with role-aware dashboards, advanced reports, export jobs, a consolidated approval inbox, immutable audit browsing, production security controls, CI, backup procedures and deployment documentation.

## Folder Structure Added

```text
server/src/modules/dashboards/
server/src/modules/reports/
server/src/modules/approvals/
server/src/modules/audit/audit.query.service.ts
server/src/jobs/reportExport.worker.ts
server/src/queues/reportExport.queue.ts
server/src/middlewares/requestTimeout.middleware.ts
server/src/scripts/securityAudit.ts
server/src/scripts/backupManifest.ts
server/src/tests/unit/phase12.validation.test.ts
server/src/tests/api/phase12Production.api.test.ts
client/src/services/phase12.api.ts
client/src/pages/Phase12Pages.tsx
.github/workflows/ci.yml
docker-compose.prod.yml
.env.production.example
DEPLOYMENT.md
SECURITY-REVIEW.md
PRODUCTION-CHECKLIST.md
scripts/backup-mongodb.sh
scripts/restore-mongodb.sh
```

## Dashboard Architecture

`GET /api/v1/dashboards` resolves the authenticated account and assigned roles, then returns one of:

- Head Office dashboard: branches, students, employees, fees, attendance, syllabus/result branch comparisons and critical operational alerts.
- Principal dashboard: today’s student/staff attendance, missing attendance, low attendance, fee pending, syllabus delay, missed/substitute lectures, exams, marks, leaves and complaints.
- Teacher dashboard: today’s lectures, pending attendance, syllabus progress, lesson plans, missing logs, homework, marks and students requiring attention.
- Parent dashboard: mapped child selector, attendance, timetable, homework, examinations, fee dues, published results, notices, warnings, events and holidays.
- Staff dashboard: role-safe employee summary.

Dashboard queries derive tenant access from resolved role assignments. Parent data is derived from active guardian-child links rather than branch headers.

## Advanced Reports

Available report keys:

```text
student_strength
admissions
student_attendance
staff_attendance
fee_collection
fee_pending
syllabus_completion
teacher_workload
examination_results
inventory
helpdesk
transport
audit_logs
```

Formats:

- JSON preview
- CSV
- Excel/XLSX
- PDF

Small reports are generated synchronously. Large reports create a private `ReportExport` job, run through BullMQ, store the generated file in private storage and expose it only to the requesting authorised user.

## Approval Dashboard

`GET /api/v1/approvals/inbox` consolidates pending module-owned workflows without bypassing module rules. It includes admissions, attendance corrections, lesson plans, question papers, marks/results corrections, discounts, refunds, receipt cancellations, expenses, leaves, certificates, achievements, events, warnings and staff-attendance corrections.

The inbox links users to the owning module for the actual review action.

## Audit Viewer

Audit logs are read-only and tenant scoped. Filters include actor, action, resource, resource ID, request ID and date range. Item-level access is validated against the audit record’s organisation, school, branch and academic year.

## APIs

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/api/v1/dashboards` | Authenticated account |
| GET | `/api/v1/reports/catalog` | `reports.export` |
| POST | `/api/v1/reports/preview` | `reports.export` |
| POST | `/api/v1/reports/exports` | `reports.export` |
| GET | `/api/v1/reports/exports` | `reports.export` |
| GET | `/api/v1/reports/exports/:id` | Request owner + scope |
| GET | `/api/v1/reports/exports/:id/download` | Request owner + scope |
| GET | `/api/v1/approvals/inbox` | `approval.view` |
| GET | `/api/v1/audit` | `audit.view` |
| GET | `/api/v1/audit/:id` | `audit.view` + item scope |

### Report preview body

```json
{
  "reportKey": "student_strength",
  "filters": {
    "branchId": "66a000000000000000000003",
    "academicYearId": "66a000000000000000000004"
  },
  "limit": 100
}
```

### Background export body

```json
{
  "reportKey": "student_attendance",
  "format": "xlsx",
  "filters": {
    "branchId": "66a000000000000000000003",
    "academicYearId": "66a000000000000000000004",
    "fromDate": "2026-06-01",
    "toDate": "2026-08-31"
  },
  "background": true
}
```

## Environment Variables Added

```text
BULLMQ_REPORT_CONCURRENCY
REPORT_SYNC_ROW_LIMIT
REPORT_MAX_ROWS
REPORT_EXPORT_EXPIRY_HOURS
REQUEST_TIMEOUT_MS
```

Production startup also rejects insecure cookies, development seed, development secret markers, console OTP/email delivery and local private-file storage.

## Production Commands

```bash
npm run install:all
npm run typecheck
npm run lint
npm run test
npm run build
npm run security:audit --prefix server
```

Production containers:

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml build
docker compose --env-file .env.production -f docker-compose.prod.yml up -d
```

## Postman Testing Order

1. Run Phase 12 health request.
2. Login as Principal and save the access token.
3. Load Principal dashboard.
4. Load report catalogue.
5. Preview student-strength report.
6. Queue an Excel export and save the export ID.
7. Read export status and download when completed.
8. Load approval inbox.
9. Load audit viewer.
10. Login as Teacher and verify audit access is denied.
11. Login as Parent and load the parent dashboard.

## Verification Checklist

- [ ] Every authenticated account receives the correct dashboard kind.
- [ ] Head Office/Principal metrics stay inside assigned tenant scope.
- [ ] Parents can only see mapped-child dashboard data.
- [ ] Report filters cannot escape tenant scope.
- [ ] Large report exports are queued and privately stored.
- [ ] A user cannot download another user’s export.
- [ ] Approval inbox contains only authorised tenant items.
- [ ] Audit item access uses item-level tenant validation.
- [ ] Production environment validation rejects unsafe settings.
- [ ] CI runs formatting, typecheck, lint, tests, build and container builds.
- [ ] Backup manifest and database backup commands work in the deployment environment.
- [ ] Restore drill, smoke tests and index creation are completed before go-live.

## Git Commit

```text
feat: complete phase 12 dashboards reports and production readiness
```
