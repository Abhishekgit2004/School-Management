# Phase 5: Attendance and Timetable

## Objectives

Phase 5 completes the first operational academic layer of the ERP:

- Daily student attendance
- Lecture-wise student attendance
- Bulk marking for complete divisions
- Submit-and-lock attendance
- Approval-based attendance corrections
- Attendance reports and alert events
- Form-based class timetable
- Conflict detection
- Dated lecture tracking
- Substitute teacher assignment

All operations remain scoped by organisation, school, branch, academic year, standard, class, and division. No library module is present.

## Folder Structure

New and updated files in this phase:

```text
server/src/
  modules/
    attendance/
      attendanceSession.model.ts
      studentAttendanceEntry.model.ts
      attendance.validation.ts
      attendance.service.ts
      attendance.controller.ts
      attendance.routes.ts
    attendanceCorrections/
      attendanceCorrection.model.ts
      attendanceCorrection.validation.ts
      attendanceCorrection.service.ts
      attendanceCorrection.controller.ts
      attendanceCorrection.routes.ts
    timetable/
      timetable.model.ts
      timetable.validation.ts
      timetable.service.ts
      timetable.controller.ts
      timetable.routes.ts
    lectureInstances/
      lectureInstance.model.ts
      lectureInstance.validation.ts
      lectureInstance.service.ts
      lectureInstance.controller.ts
      lectureInstance.routes.ts
    substitutions/
      substitution.model.ts
      substitution.validation.ts
      substitution.service.ts
      substitution.controller.ts
      substitution.routes.ts
    outboxEvents/
      outboxEvent.model.ts
      outboxEvent.service.ts
  routes/v1.routes.ts
  modules/permissions/permission.constants.ts
  seed/seed.constants.ts
  seed/phase5.seed.ts
  seed/development.seed.ts
  seed/roles.seed.ts
  scripts/createIndexes.ts
  tests/unit/attendance.validation.test.ts
  tests/api/attendanceTimetable.api.test.ts

client/src/
  features/phase5/
    phase5.types.ts
    phase5.api.ts
  pages/Phase5Pages.tsx
  app/router.tsx
  components/layout/navigation.ts
  components/layout/Sidebar.tsx
  services/baseApi.ts
  locales/en/common.json
  locales/hi/common.json
  locales/mr/common.json
```

Every file contains complete implementation. Controllers contain HTTP handling, services contain business rules, and models contain persistence/index rules.

## Installation Commands

From the repository root:

```bash
npm run install:all
```

Start MongoDB replica set and Redis with Docker:

```bash
docker compose up -d mongo mongo-init redis
```

Create local environment files:

```powershell
Copy-Item server/.env.example server/.env
Copy-Item client/.env.example client/.env
```

Seed and synchronise indexes:

```bash
npm run seed
npm run indexes --prefix server
```

Run client and server:

```bash
npm run dev
```

Or run the entire stack:

```bash
docker compose up --build -d
docker compose exec server npm run seed
docker compose exec server npm run indexes
```

## Environment Variables

Phase 5 reuses the validated Phase 1–4 variables. No new secret is required.

Important values:

```env
APP_VERSION=0.5.0
MONGODB_URI=mongodb://127.0.0.1:27017/school_management_erp?replicaSet=rs0&directConnection=true
REDIS_URL=redis://127.0.0.1:6379
ACCESS_TOKEN_SECRET=replace-with-a-long-random-secret
REFRESH_TOKEN_PEPPER=replace-with-a-long-random-pepper
CLIENT_URL=http://localhost:5173
CORS_ALLOWED_ORIGINS=http://localhost:5173
```

MongoDB must run as a replica set because attendance creation, locking, correction approval, and substitute assignment use transactions.

## Backend Implementation

### Attendance Sessions

`attendanceSession.model.ts` stores one daily or lecture attendance event. It contains class scope, counts, submission state, and lock metadata.

Daily uniqueness:

```text
branchId + academicYearId + date + divisionId + type=daily
```

Lecture uniqueness:

```text
branchId + academicYearId + lectureInstanceId + type=lecture
```

### Attendance Entries

`studentAttendanceEntry.model.ts` stores one student per session. Entries are kept separate to avoid growing arrays and to support student/month/subject reporting.

Statuses:

```text
present
absent
late
half_day
approved_leave
medical_leave
school_activity
holiday
```

Each session must contain every active enrollment in the selected division. Students from another class, division, branch, or academic year are rejected.

### Attendance Lifecycle

```text
Draft → Submitted and Locked
```

The submit operation:

1. Verifies every active student has one entry.
2. Locks the session and every entry in one transaction.
3. Records submitter and lock timestamps.
4. Emits absence events for absent students.
5. Emits an attendance-locked event.

After locking, direct updates return `409 Conflict`.

### Attendance Correction Workflow

```text
Teacher request
  → Pending
  → Coordinator/Principal approval or rejection
  → Entry updated only when approved
  → Session counts recalculated
  → Audit and outbox event created
```

The correction stores old status, requested status, old/new remarks, reason, requester, reviewer, and complete timestamps. Only one pending request is allowed per attendance entry.

### Attendance Reports

Implemented reports:

- Date-range student attendance summary
- Attendance percentage
- Warning and critical defaulters
- Late-coming count
- Consecutive absence count
- Lectures for which attendance is not marked
- Parent-accessible mapped-child attendance history

Percentage calculation:

- Present, Late, and School Activity = `1.0`
- Half Day = `0.5`
- Absent and approved/medical leave = `0`
- Holiday is excluded from the denominator

Warning and critical percentages are request-configurable, with defaults of 75% and 60%.

### Timetable

A timetable slot stores a recurring weekday, lecture period, division, subject, teacher assignment, effective dates, and optional room.

Conflict checks prevent:

- Division overlap
- Teacher overlap
- Room overlap
- Invalid subject/class/division mapping
- Invalid or inactive teacher assignment
- Dates outside the academic year
- Scheduling beyond the assignment’s weekly lecture count

The coverage endpoint compares published slots against each subject’s required weekly lecture target and reports shortfalls.

### Lecture Instances

Published timetable slots are converted into dated lecture instances for a maximum range of 31 days per request.

Generation:

- Skips holidays
- Respects effective-from and effective-until dates
- Prevents duplicates
- Copies teacher, subject, room, and period data

Lecture statuses:

```text
scheduled
conducted
cancelled
missed
substituted
extra_lecture
```

Finalised conducted, cancelled, and missed lectures cannot be silently changed.

### Substitute Teachers

The availability service:

1. Loads the affected lecture.
2. Excludes the original teacher.
3. Excludes teachers already scheduled in the same period.
4. Excludes teachers already acting as substitutes in the same period.
5. Prioritises teachers with an active assignment for the same subject.

Assignment updates the lecture and substitution record in one transaction and emits a real-time-ready outbox event.

### Alert Architecture

Phase 5 automatically emits durable outbox events for:

- Student absent
- Attendance locked
- Attendance correction approved
- Lecture conducted/cancelled/missed
- Substitute assigned/conducted/not conducted

The delivery layer is intentionally connected in Phase 7, when multilingual notifications, Socket.IO delivery, and BullMQ communication workers are implemented. No attendance event is lost from the business transaction.

## Database Models and Indexes

Important new collections:

```text
attendanceSessions
studentAttendanceEntries
attendanceCorrections
timetableSlots
lectureInstances
substitutions
outboxEvents
```

Important indexes:

- Unique daily attendance per division/date
- Unique attendance per lecture instance
- Unique student entry per attendance session
- Student/date/status reporting index
- Division/date/status reporting index
- Teacher/day/period timetable conflict index
- Division/day/period timetable conflict index
- Room/day/period timetable conflict index
- Unique timetable-instance/date combination
- Unique active substitution per lecture
- Pending correction uniqueness per entry
- Pending outbox processing index

Run:

```bash
npm run indexes --prefix server
```

## APIs

All endpoints use `/api/v1` and require authentication unless stated otherwise.

### Timetable

| Method | Endpoint | Permission | Purpose |
|---|---|---|---|
| GET | `/timetable` | `timetable.view` | Scoped timetable list |
| GET | `/timetable/coverage` | `timetable.view` | Weekly target and shortfall report |
| POST | `/timetable` | `timetable.manage` | Create conflict-checked draft slot |
| PATCH | `/timetable/:id` | `timetable.manage` | Update draft/published slot |
| POST | `/timetable/:id/publish` | `timetable.manage` | Publish slot |
| DELETE | `/timetable/:id` | `timetable.manage` | Soft archive slot |

Create body:

```json
{
  "organisationId": "66a000000000000000000001",
  "schoolId": "66a000000000000000000002",
  "branchId": "66a000000000000000000003",
  "academicYearId": "66a000000000000000000004",
  "standardId": "66a000000000000000000005",
  "classId": "66a000000000000000000006",
  "divisionId": "66a000000000000000000007",
  "subjectId": "66a00000000000000000000a",
  "lecturePeriodId": "66a00000000000000000000b",
  "teacherAssignmentId": "66a200000000000000000005",
  "dayOfWeek": 2,
  "roomLabel": "Room 201",
  "effectiveFrom": "2026-06-01"
}
```

### Lecture Instances

| Method | Endpoint | Permission | Purpose |
|---|---|---|---|
| GET | `/lecture-instances` | `lecture.view` | List actual dated lectures |
| POST | `/lecture-instances/generate` | `timetable.manage` | Generate from published timetable |
| POST | `/lecture-instances/extra` | `timetable.manage` | Create extra lecture |
| PATCH | `/lecture-instances/:id/status` | `lecture.update` | Mark conducted/cancelled/missed |

Generation body:

```json
{
  "organisationId": "66a000000000000000000001",
  "schoolId": "66a000000000000000000002",
  "branchId": "66a000000000000000000003",
  "academicYearId": "66a000000000000000000004",
  "fromDate": "2026-08-03",
  "toDate": "2026-08-09"
}
```

### Attendance

| Method | Endpoint | Permission | Purpose |
|---|---|---|---|
| GET | `/attendance` | `attendance.view` | List authorised sessions |
| POST | `/attendance` | `attendance.mark` | Create full division draft |
| GET | `/attendance/:id` | `attendance.view` | Session with student entries |
| PUT | `/attendance/:id/entries` | `attendance.mark` | Replace entries while draft |
| POST | `/attendance/:id/submit` | `attendance.mark` | Submit and lock |
| GET | `/attendance/students/:studentId` | `attendance.view` | Mapped child/student history |

Lecture attendance body:

```json
{
  "organisationId": "66a000000000000000000001",
  "schoolId": "66a000000000000000000002",
  "branchId": "66a000000000000000000003",
  "academicYearId": "66a000000000000000000004",
  "type": "lecture",
  "date": "2026-08-03",
  "standardId": "66a000000000000000000005",
  "classId": "66a000000000000000000006",
  "divisionId": "66a000000000000000000007",
  "lectureInstanceId": "66a300000000000000000002",
  "entries": [
    {
      "studentId": "66a000000000000000000008",
      "status": "absent",
      "remarks": "Parent not informed yet"
    }
  ]
}
```

### Reports

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/attendance/reports/summary` | Counts and attendance percentage |
| GET | `/attendance/reports/defaulters` | Warning/critical attendance list |
| GET | `/attendance/reports/late-coming` | Student late-coming counts |
| GET | `/attendance/reports/consecutive-absence` | Current consecutive absence streak |
| GET | `/attendance/reports/missing` | Lectures missing attendance |

Example query:

```text
?organisationId=...
&schoolId=...
&branchId=...
&academicYearId=...
&fromDate=2026-08-01
&toDate=2026-08-31
&warningPercentage=75
&criticalPercentage=60
```

### Attendance Corrections

| Method | Endpoint | Permission | Purpose |
|---|---|---|---|
| GET | `/attendance-corrections` | Request/approve permission | Scoped requests |
| POST | `/attendance-corrections` | `attendance.correction.request` | Request change |
| POST | `/attendance-corrections/:id/review` | `attendance.correction.approve` | Approve/reject |
| POST | `/attendance-corrections/:id/cancel` | `attendance.correction.request` | Requester cancellation |

Request body:

```json
{
  "attendanceEntryId": "ENTRY_ID",
  "newStatus": "present",
  "reason": "Student was present and the class register was verified"
}
```

Review body:

```json
{
  "decision": "approved",
  "comment": "Verified with the class register"
}
```

### Substitutions

| Method | Endpoint | Permission | Purpose |
|---|---|---|---|
| GET | `/substitutions` | `substitution.view` | Assignment history |
| GET | `/substitutions/available/:lectureId` | `substitution.view` | Available teachers |
| POST | `/substitutions` | `substitution.assign` | Assign substitute |
| PATCH | `/substitutions/:id` | `substitution.view` plus service check | Conducted/not conducted/cancelled |

Assignment body:

```json
{
  "lectureInstanceId": "66a300000000000000000002",
  "substituteTeacherEmployeeId": "66a200000000000000000007",
  "reason": "Scheduled teacher is absent"
}
```

## API Responses

Success:

```json
{
  "success": true,
  "message": "Attendance submitted and locked",
  "data": {},
  "meta": {},
  "requestId": "request-id"
}
```

Error:

```json
{
  "success": false,
  "message": "Submitted or locked attendance cannot be silently edited",
  "errors": [],
  "requestId": "request-id"
}
```

Typical errors:

- `401` missing/expired authentication
- `403` permission denied
- `404` out-of-scope resource or missing resource
- `409` timetable conflict, duplicate attendance, or locked record
- `422` invalid class mapping or incomplete division attendance

## Frontend Implementation

Routes:

```text
/timetable
/lecture-instances
/attendance
/attendance-corrections
/substitutions
/attendance-reports
```

Implemented screens include:

- Timetable slot form and published schedule table
- Weekly timetable shortfall cards
- Lecture generation and completion controls
- Daily/lecture attendance bulk marking
- Draft session details and submit-and-lock control
- Correction request and approval controls
- Substitute availability and assignment
- Attendance summary, defaulters, late-coming, consecutive absence, and unmarked lecture cards
- Loading, empty, error, and retry states
- Permission-filtered navigation
- English, Hindi, and Marathi menu labels

## Postman Testing

Import:

```text
postman/School-ERP-Phase-5.postman_collection.json
postman/School-ERP-Phase-5-Local.postman_environment.json
```

Recommended order:

1. Seed local data.
2. Staff Login — Principal.
3. Staff Login — Teacher.
4. List Teacher Timetable.
5. List Seeded Lecture.
6. Check Available Substitutes.
7. Create Lecture Attendance as Teacher.
8. Read Attendance Session and save entry ID.
9. Submit and lock attendance.
10. Confirm direct edit returns `409`.
11. Request correction as Teacher.
12. Approve correction as Principal.
13. Run attendance summary and defaulter reports.

## Run Instructions

```bash
docker compose up --build -d
docker compose exec server npm run seed
docker compose exec server npm run indexes
```

Open:

```text
Frontend: http://localhost:5173
API: http://localhost:8000/api/v1
Health: http://localhost:8000/api/v1/health
```

Run source checks:

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

Run integration tests in PowerShell:

```powershell
$env:RUN_INTEGRATION_TESTS="true"
npm run test --prefix server
```

## Verification Checklist

- [ ] Teacher sees only assigned timetable/classes
- [ ] Conflicting division/teacher/room slot returns `409`
- [ ] Weekly lecture count cannot be exceeded
- [ ] Lecture generation skips holidays and duplicates
- [ ] Daily attendance requires all active division students
- [ ] Lecture attendance requires a valid dated lecture
- [ ] Attendance draft can be edited
- [ ] Submitted attendance is locked
- [ ] Locked attendance direct edit returns `409`
- [ ] Correction request stores old/new values and reason
- [ ] Only authorised coordinator/principal can approve
- [ ] Approved correction recalculates session counts
- [ ] Parent can read only mapped child attendance
- [ ] Defaulter thresholds return warning/critical severity
- [ ] Late-coming and consecutive absence reports work
- [ ] Missing attendance report lists unmarked lectures
- [ ] Substitute list excludes busy teachers
- [ ] Subject-matching substitute appears first
- [ ] Cross-branch IDs return `404` or `422`
- [ ] Audit and outbox records are created

## Git Commit

```bash
git add .
git commit -m "feat: complete phase 5 attendance timetable and substitutions"
```
