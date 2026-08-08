# Phase 6: Syllabus and Academic Tracking

## Objectives

Phase 6 completes the academic planning and monitoring layer of the School ERP.

It implements:

- Syllabus definitions and hierarchy
- Syllabus cloning between academic years
- Weekly and monthly lesson plans
- Lesson-plan review and approval
- Daily teaching logs connected to dated lectures
- Automatic syllabus completion calculations
- Planned-versus-actual lecture comparison
- Delay classification, reasons and corrective actions
- Missing teaching-log alerts
- Principal academic monitoring dashboard

Every operation remains scoped by organisation, school, branch, academic year, standard, class and division. Teachers receive only assigned academic scope. Closed academic years remain read-only.

No library management module is included.

## Folder Structure

New and updated files in Phase 6:

```text
server/src/
  modules/
    syllabus/
      syllabus.model.ts
      syllabusNode.model.ts
      syllabus.validation.ts
      syllabus.service.ts
      syllabus.controller.ts
      syllabus.routes.ts
    lessonPlans/
      lessonPlan.model.ts
      lessonPlan.validation.ts
      lessonPlan.service.ts
      lessonPlan.controller.ts
      lessonPlan.routes.ts
    teachingLogs/
      teachingLog.model.ts
      teachingLog.validation.ts
      teachingLog.service.ts
      teachingLog.controller.ts
      teachingLog.routes.ts
    syllabusProgress/
      syllabusProgress.model.ts
      syllabusDelay.model.ts
      syllabusProgress.validation.ts
      syllabusProgress.service.ts
      syllabusProgress.controller.ts
      syllabusProgress.routes.ts
  routes/v1.routes.ts
  modules/permissions/permission.constants.ts
  seed/seed.constants.ts
  seed/phase6.seed.ts
  seed/development.seed.ts
  seed/roles.seed.ts
  scripts/createIndexes.ts
  tests/unit/phase6.validation.test.ts
  tests/api/academicTracking.api.test.ts

client/src/
  features/phase6/
    phase6.types.ts
    phase6.api.ts
  pages/Phase6Pages.tsx
  app/router.tsx
  components/layout/navigation.ts
  components/layout/Sidebar.tsx
  components/layout/MobileDrawer.tsx
  services/baseApi.ts
  locales/en/common.json
  locales/hi/common.json
  locales/mr/common.json

postman/
  School-ERP-Phase-6.postman_collection.json
  School-ERP-Phase-6-Local.postman_environment.json
```

Controllers contain HTTP handling, services contain business rules, and models contain persistence and index rules.

## Installation Commands

From the repository root:

```bash
npm run install:all
```

Start MongoDB replica set and Redis:

```bash
docker compose up -d mongo mongo-init redis
```

Create environment files in PowerShell:

```powershell
Copy-Item server/.env.example server/.env
Copy-Item client/.env.example client/.env
```

Seed local data and synchronise indexes:

```bash
npm run seed
npm run indexes --prefix server
```

Start client and server:

```bash
npm run dev
```

## Environment Variables

Phase 6 does not introduce new secrets. It uses the existing Phase 1–5 environment variables.

Important development variables:

```env
NODE_ENV=development
ENABLE_DEV_SEED=true
DEV_EXPOSE_AUTH_SECRETS=true
MONGODB_URI=mongodb://localhost:27017/school_erp?replicaSet=rs0
REDIS_URL=redis://localhost:6379
CLIENT_URL=http://localhost:5173
```

Never enable development credentials or secret exposure in production.

## Backend Implementation

### Syllabus

Main files:

```text
server/src/modules/syllabus/syllabus.model.ts
server/src/modules/syllabus/syllabusNode.model.ts
server/src/modules/syllabus/syllabus.service.ts
```

A syllabus is scoped by:

```text
organisationId
schoolId
branchId
academicYearId
termId
standardId
subjectId
```

Syllabus statuses:

```text
draft
published
archived
```

Only draft syllabus structures can be edited. A syllabus requires at least one node before publication.

Supported node types:

```text
unit
chapter
topic
subtopic
practical
project
```

Each node can store:

- Parent node
- Title and code
- Description
- Learning objectives
- Display order
- Planned lecture count
- Expected completion date
- Examination weightage
- Mandatory flag

A child node cannot be archived until its child nodes are archived. Published hierarchy cannot be silently modified.

### Syllabus Cloning

Cloning requires explicit target values:

```text
targetOrganisationId
targetSchoolId
targetBranchId
targetAcademicYearId
targetStandardId
targetSubjectId
targetTermId
versionLabel
```

The target academic year, standard, subject and term are validated. Parent-child mappings are recreated using new node IDs. Expected-completion dates are shifted relative to the target academic-year start date. Cyclic or invalid source hierarchy fails safely.

The cloned syllabus starts in Draft state and must be reviewed before publishing.

### Lesson Plans

Lesson plans connect:

```text
Teacher assignment
Teacher
Published syllabus
Selected syllabus nodes
Standard
Class
Division
Subject
Plan period
```

Supported plan types:

```text
weekly
monthly
```

Workflow:

```text
Draft
  ↓
Submitted
  ├── Approved → Completed
  ├── Rejected → Draft after edit
  └── Revision Required → Draft after edit
```

Lesson plans store:

- Planned teaching dates
- Planned lecture count
- Teaching method
- Resources
- Homework
- Activity
- Expected learning outcome
- Complete review history

Teacher assignments must match the selected published syllabus subject and standard.

### Daily Teaching Logs

Each dated lecture can have only one active teaching log.

A log stores:

- Lecture instance
- Approved lesson plan when used
- Published syllabus
- Syllabus node completion percentages
- Chapter summary
- Topic taught
- Homework assigned
- Material shared
- Student understanding level
- Topic repetition requirement
- Additional lecture requirement
- Remarks
- Attachment file IDs

The actual lecture teacher or an authorised academic administrator can write the log.

Creating a teaching log:

1. Validates the lecture and teacher.
2. Validates the published syllabus.
3. Validates every syllabus node.
4. Prevents duplicate lecture logs.
5. Updates the actual lecture status.
6. Recalculates syllabus progress.
7. Creates an outbox event for academic alerts.

Normal teaching-log edits are limited to seven days. Older changes require a future audited correction workflow instead of silent edits.

### Syllabus Progress

A progress snapshot is unique for:

```text
syllabusId + divisionId + teacherEmployeeId
```

The snapshot stores:

- Total leaf teaching nodes
- Completed leaf teaching nodes
- Total planned lectures
- Conducted lectures
- Remaining lectures
- Completion percentage
- Expected completion date
- Projected completion date
- Delay days
- Progress status
- Last teaching-log date
- Calculation timestamp

Progress statuses:

```text
ahead
on_track
behind
completed
```

Completion is calculated from the highest recorded completion value for each leaf teaching node. Parent units and chapters are excluded from lecture weighting when they contain child nodes, preventing planned lectures from being counted twice. Planned lecture count is used as the leaf-node weight. Dashboard users cannot manually enter a completion percentage.

### Delay Tracking

Delay reasons:

```text
teacher_leave
school_event
holiday
examination
difficult_topic
timetable_issue
administrative_work
lecture_cancellation
student_learning_difficulty
other
```

Corrective actions:

```text
extra_lecture
substitute_teacher
revised_deadline
topic_priority_change
teacher_meeting
remedial_lecture
additional_assignment
weekend_lecture
```

Only one open or in-progress corrective-action record is allowed for a progress snapshot.

Resolution requires resolution notes and is audited.

### Academic Alerts

The academic-alert endpoint returns:

- Delayed syllabus progress
- Severity based on delay days
- Conducted lectures with missing teaching logs

Durable outbox events are generated for:

```text
lesson_plan.submitted
lesson_plan.approved
lesson_plan.rejected
lesson_plan.revision_required
teaching_log.created
syllabus.behind_schedule
```

These events are ready for BullMQ notification delivery in Phase 7.

## Database Models and Indexes

### `syllabi`

Important indexes:

```text
branchId + academicYearId + standardId + subjectId + termId + status
branchId + academicYearId + standardId + subjectId + termId + versionLabel (unique)
```

### `syllabusnodes`

Important indexes:

```text
syllabusId + parentNodeId + order
syllabusId + parentNodeId + title (unique active record)
```

### `lessonplans`

Important indexes:

```text
branchId + academicYearId + teacherEmployeeId + periodStart + status
teacherAssignmentId + periodStart + periodEnd
```

### `teachinglogs`

Important indexes:

```text
lectureInstanceId (unique active record)
branchId + academicYearId + teacherEmployeeId + subjectId + createdAt
branchId + academicYearId + divisionId + subjectId + createdAt
```

### `syllabusprogresses`

Important indexes:

```text
syllabusId + divisionId + teacherEmployeeId (unique)
branchId + academicYearId + status + delayDays
```

### `syllabusdelays`

Important indexes:

```text
syllabusProgressId + status
branchId + academicYearId + status + reason
```

## Permissions

New or expanded permission codes:

```text
syllabus.create
syllabus.update
syllabus.monitor
syllabus.delay.manage
academicAlert.view
lessonPlan.view
lessonPlan.create
lessonPlan.update
lessonPlan.approve
teachingLog.view
teachingLog.create
```

Default access:

- Subject Teacher: assigned classes
- Class Teacher: assigned division
- Academic Coordinator: complete branch academic scope
- Principal: complete branch
- Head Office: all authorised branches

List queries use explicit standard, class and division scope fields. A teacher cannot broaden access by omitting filters.

## APIs

### Syllabus

| Method | Endpoint | Permission | Purpose |
|---|---|---|---|
| GET | `/api/v1/syllabi` | `syllabus.monitor` | List authorised syllabi |
| POST | `/api/v1/syllabi` | `syllabus.create` | Create draft syllabus |
| GET | `/api/v1/syllabi/:id` | `syllabus.monitor` | Get syllabus and hierarchy |
| PATCH | `/api/v1/syllabi/:id` | `syllabus.update` | Update draft syllabus |
| POST | `/api/v1/syllabi/:id/publish` | `syllabus.update` | Publish syllabus |
| POST | `/api/v1/syllabi/:id/clone` | `syllabus.create` | Clone to a target year |
| DELETE | `/api/v1/syllabi/:id` | `syllabus.update` | Soft archive syllabus |
| POST | `/api/v1/syllabi/:id/nodes` | `syllabus.update` | Add hierarchy node |
| PATCH | `/api/v1/syllabi/nodes/:nodeId` | `syllabus.update` | Update draft node |
| DELETE | `/api/v1/syllabi/nodes/:nodeId` | `syllabus.update` | Archive draft node |

Create syllabus example:

```json
{
  "organisationId": "{{organisationId}}",
  "schoolId": "{{schoolId}}",
  "branchId": "{{branchId}}",
  "academicYearId": "{{academicYearId}}",
  "termId": "{{termId}}",
  "standardId": "{{standardId}}",
  "subjectId": "{{subjectId}}",
  "title": "Mathematics Term 1",
  "versionLabel": "1.0"
}
```

### Lesson Plans

| Method | Endpoint | Permission | Purpose |
|---|---|---|---|
| GET | `/api/v1/lesson-plans` | `lessonPlan.view` | List lesson plans |
| POST | `/api/v1/lesson-plans` | `lessonPlan.create` | Create draft plan |
| GET | `/api/v1/lesson-plans/:id` | `lessonPlan.view` | Get plan |
| PATCH | `/api/v1/lesson-plans/:id` | `lessonPlan.update` | Update editable plan |
| POST | `/api/v1/lesson-plans/:id/submit` | `lessonPlan.create` | Submit plan |
| POST | `/api/v1/lesson-plans/:id/review` | `lessonPlan.approve` | Approve/reject/request revision |
| POST | `/api/v1/lesson-plans/:id/complete` | `lessonPlan.update` | Mark approved plan complete |

### Teaching Logs

| Method | Endpoint | Permission | Purpose |
|---|---|---|---|
| GET | `/api/v1/teaching-logs` | `teachingLog.view` | Filter teaching logs |
| GET | `/api/v1/teaching-logs/missing` | `teachingLog.view` | Conducted lectures without logs |
| POST | `/api/v1/teaching-logs` | `teachingLog.create` | Create lecture teaching log |
| GET | `/api/v1/teaching-logs/:id` | `teachingLog.view` | Get log |
| PATCH | `/api/v1/teaching-logs/:id` | `teachingLog.create` | Update recent log |

### Syllabus Progress

| Method | Endpoint | Permission | Purpose |
|---|---|---|---|
| GET | `/api/v1/syllabus-progress` | `syllabus.monitor` | Progress list |
| GET | `/api/v1/syllabus-progress/dashboard` | `syllabus.monitor` | Principal monitoring summary |
| GET | `/api/v1/syllabus-progress/alerts` | `academicAlert.view` | Delay and missing-log alerts |
| GET | `/api/v1/syllabus-progress/delays` | `syllabus.monitor` | Corrective-action history |
| POST | `/api/v1/syllabus-progress/delays` | `syllabus.delay.manage` | Create corrective action |
| PATCH | `/api/v1/syllabus-progress/delays/:id` | `syllabus.delay.manage` | Update or resolve action |

## Frontend Implementation

Routes:

```text
/syllabi
/lesson-plans
/teaching-logs
/academic-progress
```

The frontend provides:

- Syllabus creation and publishing
- Hierarchy-node entry
- Standard, subject and term selection
- Weekly/monthly lesson-plan creation
- Topic multi-selection
- Submit, approve, revision and complete actions
- Lecture-linked teaching-log entry
- Topic completion percentage
- Student understanding and remedial flags
- Missing teaching-log count
- Progress cards
- Completion progress bars
- Delay days and status
- Academic alert summary
- Corrective-action creation and resolution
- English, Hindi and Marathi navigation labels
- Permission-protected routes
- Tenant-context enforcement
- Loading, empty and API error behaviour inherited from the shared application structure

## Postman Testing

Import:

```text
postman/School-ERP-Phase-6.postman_collection.json
postman/School-ERP-Phase-6-Local.postman_environment.json
```

Run in this order:

1. Start Docker services.
2. Run development seed.
3. Run the Authentication folder.
4. List the seeded published syllabus.
5. Open the seeded hierarchy.
6. Create a draft syllabus.
7. Add a chapter node.
8. Publish the draft syllabus.
9. List lesson plans as Teacher.
10. Create the teaching log for the seeded lecture.
11. Load syllabus progress.
12. Open the Principal academic dashboard.
13. Load academic alerts.
14. Create a corrective action.
15. Resolve the corrective action.

The teaching-log request permits `409` in the collection test so the same collection can be rerun without silently creating a duplicate log.

## Seed Data

Phase 6 development seed creates:

- Published Mathematics Term 1 syllabus
- Unit: Number Systems
- Chapter: Rational Numbers
- Topic: Properties of Rational Numbers
- Approved weekly lesson plan
- Stable IDs for Postman and integration tests

The first teaching log is intentionally not seeded, allowing the API flow to test automatic progress generation.

## Tests

Unit tests cover:

- Valid syllabus and hierarchy payloads
- Lesson-plan date boundaries
- Duplicate teaching-log syllabus nodes

API integration tests cover:

- Teacher visibility of published syllabus
- Teacher visibility of approved lesson plan
- One teaching log per lecture
- Automatic progress creation
- Principal dashboard
- Academic-alert endpoint

Run:

```bash
npm run test
```

Run integration tests in PowerShell:

```powershell
$env:RUN_INTEGRATION_TESTS="true"
npm run test --prefix server
```

## Run Instructions

Docker:

```bash
docker compose up --build -d
docker compose exec server npm run seed
docker compose exec server npm run indexes
```

Logs:

```bash
docker compose logs -f server
docker compose logs -f client
```

Stop:

```bash
docker compose down
```

Reset all local data:

```bash
docker compose down -v --remove-orphans
```

## Verification Checklist

- [ ] Seed completes without duplicate-key errors
- [ ] Teacher can view only authorised syllabus records
- [ ] Draft syllabus can be edited
- [ ] Published syllabus structure cannot be changed
- [ ] Syllabus cannot publish without a node
- [ ] Cross-year clone requires matching target master records
- [ ] Teacher assignment must match syllabus subject and standard
- [ ] Lesson plan supports submit and review workflow
- [ ] Only one teaching log can exist per lecture
- [ ] Invalid syllabus nodes are rejected
- [ ] Teaching log marks the actual lecture delivery
- [ ] Progress is recalculated after log creation
- [ ] Progress shows planned and conducted lectures separately
- [ ] Behind-schedule rows show delay days
- [ ] Principal dashboard identifies teacher, subject and division delays
- [ ] Missing teaching logs appear in academic alerts
- [ ] Corrective action requires a valid progress record
- [ ] Resolving corrective action requires resolution notes
- [ ] Closed academic year cannot be modified
- [ ] English, Hindi and Marathi navigation labels appear
- [ ] No library management module exists

## Git Commit

```bash
git add .
git commit -m "feat: complete phase 6 syllabus and academic tracking"
```
