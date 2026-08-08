# Phase 8: Examination and Results

## Objectives

Phase 8 adds the complete examination lifecycle to the existing School ERP modular monolith:

- Exam cycles and subject schedules
- Date, division, room and invigilator conflict detection
- Secure question-paper versioning and staged approval
- Student-wise and bulk marks entry
- Excel marks import and export template
- Marks verification, locking and correction approval
- Marks corrections are blocked after a result batch exists; result corrections become the authoritative post-result workflow
- Transactional result generation
- Result approval, locking and parent publication
- PDF report cards and hall tickets
- Result analytics
- Parent-only published result access
- Audit records, outbox events and multilingual alerts

No library-management functionality is included.

## Folder Structure

### Backend files added

```text
server/src/modules/
  examinations/
    examination.model.ts
    examination.validation.ts
    examination.service.ts
    examination.controller.ts
    examination.routes.ts

  questionPapers/
    questionPaper.model.ts
    questionPaper.validation.ts
    questionPaper.service.ts
    questionPaper.controller.ts
    questionPaper.routes.ts

  marks/
    marks.model.ts
    marks.validation.ts
    marks.service.ts
    marks.controller.ts
    marks.routes.ts

  results/
    result.model.ts
    result.validation.ts
    result.service.ts
    result.controller.ts
    result.routes.ts

server/src/seed/phase8.seed.ts
server/src/tests/unit/phase8.validation.test.ts
server/src/tests/api/examinationsResults.api.test.ts
```

### Existing backend files extended

```text
server/src/routes/v1.routes.ts
server/src/modules/permissions/permission.constants.ts
server/src/middlewares/permissionCode.middleware.ts
server/src/modules/files/fileAsset.model.ts
server/src/modules/files/file.service.ts
server/src/modules/files/file.controller.ts
server/src/jobs/outbox.worker.ts
server/src/seed/roles.seed.ts
server/src/seed/profiles.seed.ts
server/src/seed/development.seed.ts
server/src/seed/seed.constants.ts
server/src/scripts/createIndexes.ts
server/package.json
```

### Frontend files added

```text
client/src/features/phase8/
  phase8.types.ts
  phase8.api.ts

client/src/pages/Phase8Pages.tsx
```

### Existing frontend files extended

```text
client/src/app/router.tsx
client/src/components/layout/navigation.ts
client/src/services/baseApi.ts
client/src/locales/en/common.json
client/src/locales/hi/common.json
client/src/locales/mr/common.json
client/package.json
```

### Postman

```text
postman/School-ERP-Phase-8.postman_collection.json
postman/School-ERP-Phase-8-Local.postman_environment.json
```

## Installation Commands

From the root repository:

```bash
npm run install:all
```

Phase 8 adds PDFKit to the server:

```bash
npm install pdfkit --prefix server
npm install -D @types/pdfkit --prefix server
```

## Environment Variables

Phase 8 reuses the existing Phase 7 environment variables. No new secret is required for PDF generation.

Private question-paper files continue to use the existing storage configuration:

```env
STORAGE_PROVIDER=local
LOCAL_PRIVATE_STORAGE_PATH=./private-storage

# Production S3-compatible alternative
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
AWS_REGION=
AWS_S3_BUCKET=
AWS_S3_ENDPOINT=
AWS_S3_FORCE_PATH_STYLE=false
SIGNED_URL_EXPIRY_SECONDS=300
```

Notifications and result-publication alerts reuse:

```env
REDIS_URL=redis://localhost:6379
BULLMQ_OUTBOX_CONCURRENCY=5
BULLMQ_NOTIFICATION_CONCURRENCY=10
```

Do not expose storage credentials or JWT secrets through `VITE_` variables.

## Backend Implementation

### Examination setup

Exam cycles store:

- Organisation, school and branch
- Academic year and optional term
- Exam name, code and type
- Participating standards and divisions
- Start and end date
- Result-publication date
- Configurable grade rules
- Draft, published, completed or cancelled status

Exam schedules store:

- Exam cycle
- Standard, class and division
- Subject
- Date and start/end time
- Room
- Invigilator
- Theory, practical and internal maximum marks
- Passing and total marks
- Publication and rescheduling history

Conflict detection checks:

- Overlapping exams for one division
- Same room during overlapping time
- Same invigilator during overlapping time
- Invalid class, division, subject or academic year
- Exam dates outside the cycle
- Component totals not matching total maximum marks

Parents receive only published or rescheduled schedules for actively mapped children.

### Secure question papers

Question papers use private file storage and separate version documents.

Workflow:

```text
Draft
  → Subject Head Approved
  → Examination Coordinator Approved
  → Principal Approved
  → Final Locked
```

Security rules:

- An assigned teacher may access only the exact subject/class/division paper.
- The first approval requires an active teacher assignment with `isSubjectHead=true`.
- Examination Coordinator and Principal workflow steps are role-restricted.
- Parents do not have question-paper permissions.
- Files cannot be added or archived after approval begins.
- Final lock requires at least one registered paper version.
- Final version, answer key, marking scheme and blueprint use private storage.
- Downloads and prints create append-only access logs.
- Question-paper records are never publicly served from a static folder.

### Marks management

Marksheets are created for one published exam schedule.

Workflow:

```text
Draft → Submitted → Verified → Locked
```

Rules:

- Only the assigned subject teacher or authorised examination staff can enter marks.
- Every active student in the division must have a marks row before submission.
- Theory, practical and internal marks cannot exceed schedule maximums.
- Supported statuses: normal, absent, medical, exempted and malpractice.
- Non-normal statuses reset entered numeric components according to workflow rules.
- Verification is separate from entry.
- Locking marks the corresponding exam schedule completed.
- Locked marks cannot be silently edited.
- Corrections require request, reason, approval or rejection, transaction and audit history.

Excel support:

- Download populated marks-entry template
- Import `.xlsx` rows
- Validate headers and student IDs
- Apply the same server-side calculation and maximum-mark rules as manual entry

### Results

Result generation requires:

- Published or completed exam cycle
- Completed subject schedules
- One locked marksheet for every completed schedule
- Marks for every active student and subject

Generation runs in a MongoDB transaction and creates:

- One result batch per exam cycle and division
- One student result per active enrollment
- Subject totals and grades
- Overall total, percentage and grade
- Pass/fail state
- Attendance percentage
- Class average
- Promotion status placeholder

Workflow:

```text
Generated → Approved and Locked → Published to Parents
```

Result publication creates durable outbox events for mapped guardians.

Published result corrections require an approval workflow. Corrections can update:

- A selected subject's obtained marks
- Overall totals, percentage, grade and pass state after recalculation
- Teacher remarks
- Promotion status

### PDFs

PDFKit generates:

- Parent-accessible report cards for published results
- Hall tickets for published exam cycles

Report card includes:

- School and branch
- Exam cycle
- Student and enrollment information
- Subject marks, grades and pass state
- Total, percentage and overall grade
- Attendance percentage
- Teacher remarks
- Publication date

Hall ticket includes:

- Student and enrollment information
- Date, time, subject and room for every published schedule
- Student and Principal signature areas

### Analytics

The result analytics endpoint provides:

- Student count
- Class average
- Highest and lowest percentage
- Result distribution
- Top performers
- Weak-student list
- Subject averages
- Subject failure counts

Public rankings are not exposed to parents by these APIs.

## Frontend Implementation

Routes:

```text
/examinations
/question-papers
/marks
/results
/result-analytics
```

Screens include:

- Exam cycle creation and publishing
- Subject schedule creation and publishing
- Schedule list and status display
- Secure question-paper file upload
- Version registration and approval actions
- Marks-entry table
- Excel template download/import
- Submit, verify and lock actions
- Result generation, approval and publication
- Parent result and PDF downloads
- Result distribution and subject analytics

Every route and action uses permission checks and the selected organisation, school, branch and academic-year context.

## Database Models and Indexes

Collections added:

```text
examcycles
examschedules
questionpapers
questionpaperversions
questionpaperaccesslogs
marksheets
studentmarks
markscorrectionrequests
resultbatches
studentresults
resultcorrectionrequests
```

Important indexes:

- Unique exam-cycle code per branch and academic year
- Unique active subject schedule per cycle/division/subject
- Room/date/time schedule indexes
- Invigilator/date/time indexes
- One question paper per exam schedule
- One version number per question paper
- One marksheet per exam schedule
- One student mark per marksheet
- One pending correction per student mark
- One active result batch per exam cycle and division
- One student result per result batch
- One pending correction per student result

## APIs

### Examinations

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/api/v1/examinations/cycles` | `exam.view` |
| POST | `/api/v1/examinations/cycles` | `exam.manage` |
| PATCH | `/api/v1/examinations/cycles/:id` | `exam.manage` |
| POST | `/api/v1/examinations/cycles/:id/publish` | `exam.publish` |
| GET | `/api/v1/examinations/schedules` | `exam.view` |
| POST | `/api/v1/examinations/schedules` | `exam.manage` |
| GET | `/api/v1/examinations/schedules/:id` | `exam.view` |
| PATCH | `/api/v1/examinations/schedules/:id` | `exam.manage` |
| POST | `/api/v1/examinations/schedules/:id/publish` | `exam.publish` |
| POST | `/api/v1/examinations/schedules/:id/reschedule` | `exam.manage` |
| POST | `/api/v1/examinations/schedules/:id/cancel` | `exam.manage` |

### Question papers

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/api/v1/question-papers` | `questionPaper.view` |
| POST | `/api/v1/question-papers` | `questionPaper.upload` |
| GET | `/api/v1/question-papers/:id` | `questionPaper.view` |
| PATCH | `/api/v1/question-papers/:id` | `questionPaper.upload` |
| POST | `/api/v1/question-papers/:id/versions` | `questionPaper.upload` |
| POST | `/api/v1/question-papers/:id/actions` | Workflow-specific permission |
| POST | `/api/v1/question-papers/:id/print-track` | `questionPaper.view` |
| GET | `/api/v1/question-papers/:id/access-logs` | `questionPaper.audit` |

### Marks

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/api/v1/marks` | `marks.view` |
| POST | `/api/v1/marks` | `marks.enter` |
| GET | `/api/v1/marks/:id` | `marks.view` |
| PUT | `/api/v1/marks/:id/entries` | `marks.enter` |
| POST | `/api/v1/marks/:id/submit` | `marks.enter` |
| POST | `/api/v1/marks/:id/verify` | `marks.verify` |
| POST | `/api/v1/marks/:id/lock` | `marks.lock` |
| GET | `/api/v1/marks/:id/import-template` | `marks.import` |
| POST | `/api/v1/marks/:id/import` | `marks.import` |
| POST | `/api/v1/marks/student-marks/:id/corrections` | `marks.correct` |
| GET | `/api/v1/marks/corrections` | `marks.correct` |
| POST | `/api/v1/marks/corrections/:id/review` | `marks.correct.approve` |

### Results

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/api/v1/results/batches` | `result.view` |
| POST | `/api/v1/results/batches` | `result.generate` |
| POST | `/api/v1/results/batches/:id/approve` | `result.approve` |
| POST | `/api/v1/results/batches/:id/publish` | `result.publish` |
| GET | `/api/v1/results/students` | `result.view` |
| GET | `/api/v1/results/:id` | `result.view` |
| GET | `/api/v1/results/:id/report-card.pdf` | `result.view` |
| GET | `/api/v1/results/hall-tickets/:cycleId/:studentId.pdf` | `hallTicket.generate` |
| GET | `/api/v1/results/analytics` | `result.analytics` |
| POST | `/api/v1/results/students/:id/corrections` | `result.correct` |
| GET | `/api/v1/results/corrections` | `result.correct` |
| POST | `/api/v1/results/corrections/:id/review` | `result.correct.approve` |

All success and error responses preserve the existing Phase 1 API envelope and request ID.

## Postman Testing

Import:

```text
postman/School-ERP-Phase-8.postman_collection.json
postman/School-ERP-Phase-8-Local.postman_environment.json
```

Recommended order:

1. Start MongoDB, Redis, server and worker.
2. Run the development seed.
3. Run Authentication folder.
4. Review seeded exam cycle and schedule.
5. Upload a question-paper file manually.
6. Register a version and run all approval steps.
7. Save marks for every student.
8. Submit, verify and lock the marksheet.
9. Generate, approve and publish the result batch.
10. Login as parent and retrieve result/report card/hall ticket.
11. Test marks and result correction workflows.
12. Reset local volumes before repeating the entire stateful flow.

The Postman request under **6. Optional Schedule Operations** intentionally changes the seeded schedule. Run it only after completing the marks/result flow, or reset the local database before repeating the collection.

## Run Instructions

### Docker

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

Reset:

```bash
docker compose down -v --remove-orphans
```

### Local processes

```bash
docker compose up -d mongo mongo-init redis
npm run install:all
npm run seed
npm run dev
```

Worker in another terminal:

```bash
npm run worker
```

## Testing Commands

```bash
npm run test
npm run typecheck
npm run lint
npm run build
```

Integration tests in PowerShell:

```powershell
$env:RUN_INTEGRATION_TESTS="true"
npm run test --prefix server
```

## Verification Checklist

- [ ] Exam cycles can be created and published.
- [ ] Invalid schedule component totals are rejected.
- [ ] Division, room and invigilator conflicts are rejected.
- [ ] Parents see only mapped-child published schedules.
- [ ] A teacher cannot access an unrelated subject's question paper.
- [ ] Subject-head assignment is required for first paper approval.
- [ ] Question-paper files are private and immutable after approval.
- [ ] Every active student requires a marks row before submission.
- [ ] Marks must be verified before locking.
- [ ] Locked marks require a correction workflow.
- [ ] Result generation rejects missing or unlocked subject marksheets.
- [ ] Result generation rejects any active exam schedule that is not completed.
- [ ] Results remain hidden from parents until publication.
- [ ] Report card and hall-ticket endpoints return PDF files.
- [ ] Result corrections recalculate totals, percentages and grades.
- [ ] Result publication creates parent notification events.
- [ ] Cross-branch IDs return permission denial or not found.
- [ ] Closed academic years remain read-only.

## Git Commit

```bash
git add .
git commit -m "feat: complete phase 8 examinations marks and results"
```
