# Phase 3: School Master Data

## Objectives

Phase 3 extends the Phase 2 repository without changing the modular-monolith architecture. It implements the school configuration required by later admissions, attendance, timetable, syllabus, examinations, fees, HR, transport, and reporting phases.

Completed modules:

1. Organisation
2. School
3. Branch
4. Academic Year
5. Standard
6. Class
7. Division
8. Subject
9. Shift
10. Lecture Period
11. Term
12. Holiday

The implementation includes tenant isolation, validation, indexes, soft deletion, audit logging, permission-aware APIs, React create/edit/archive screens, responsive context selectors, seed data, tests, and Postman requests.

No library management module has been added.

---

## Folder Structure

### Backend files introduced

```text
server/src/
  middlewares/
    permissionCode.middleware.ts

  modules/
    masterData/
      masterData.access.ts
      masterData.types.ts
      masterData.validation.ts
      payload.utils.ts
      reference.service.ts
      scopedCrud.controller.ts
      scopedCrud.service.ts

    organisations/
      organisation.model.ts
      organisation.validation.ts
      organisation.service.ts
      organisation.controller.ts
      organisation.routes.ts

    schools/
      school.model.ts
      school.validation.ts
      school.service.ts
      school.controller.ts
      school.routes.ts

    branches/
      branch.model.ts
      branch.validation.ts
      branch.service.ts
      branch.controller.ts
      branch.routes.ts

    academicYears/
      academicYear.model.ts
      academicYear.validation.ts
      academicYear.service.ts
      academicYear.controller.ts
      academicYear.routes.ts

    standards/
      standard.model.ts
      standard.validation.ts
      standard.service.ts
      standard.controller.ts
      standard.routes.ts

    classes/
      class.model.ts
      class.validation.ts
      class.service.ts
      class.controller.ts
      class.routes.ts

    divisions/
      division.model.ts
      division.validation.ts
      division.service.ts
      division.controller.ts
      division.routes.ts

    subjects/
      subject.model.ts
      subject.validation.ts
      subject.service.ts
      subject.controller.ts
      subject.routes.ts

    shifts/
      shift.model.ts
      shift.validation.ts
      shift.service.ts
      shift.controller.ts
      shift.routes.ts

    lecturePeriods/
      lecturePeriod.model.ts
      lecturePeriod.validation.ts
      lecturePeriod.service.ts
      lecturePeriod.controller.ts
      lecturePeriod.routes.ts

    terms/
      term.model.ts
      term.validation.ts
      term.service.ts
      term.controller.ts
      term.routes.ts

    holidays/
      holiday.model.ts
      holiday.validation.ts
      holiday.service.ts
      holiday.controller.ts
      holiday.routes.ts

  scripts/
    createIndexes.ts

  seed/
    masterData.seed.ts

  tests/api/
    masterData.api.test.ts
```

### Existing backend files expanded

```text
server/src/
  modules/audit/audit.service.ts
  modules/permissions/permission.constants.ts
  modules/permissions/permission.service.ts
  routes/v1.routes.ts
  seed/development.seed.ts
  seed/roles.seed.ts
  seed/seed.constants.ts
```

### Frontend files introduced

```text
client/src/
  components/layout/
    SchoolContextSwitcher.tsx

  features/masterData/
    masterData.api.ts
    masterData.types.ts

  features/schoolContext/
    schoolContext.slice.ts

  pages/
    ConfigurationPages.tsx
    MasterDataPage.tsx
```

### Existing frontend files expanded

```text
client/src/
  app/router.tsx
  app/store.ts
  components/layout/Header.tsx
  components/layout/navigation.ts
  features/auth/auth.listener.ts
  locales/en/common.json
  locales/hi/common.json
  locales/mr/common.json
  services/baseApi.ts
```

---

## Installation Commands

From the root folder:

```bash
npm run install:all
```

Or install separately:

```bash
npm install
npm install --prefix server
npm install --prefix client
```

No new infrastructure service is required beyond the Phase 1 MongoDB replica set and Redis containers.

---

## Environment Variables

Phase 3 adds no new mandatory environment variables.

Create local files using the existing examples:

```powershell
Copy-Item server/.env.example server/.env
Copy-Item client/.env.example client/.env
```

Important existing variables:

```env
# Server
NODE_ENV=development
PORT=8000
MONGODB_URI=mongodb://localhost:27017/?replicaSet=rs0
MONGODB_DATABASE_NAME=school_management_erp
REDIS_URL=redis://localhost:6379
CLIENT_URL=http://localhost:5173
ENABLE_DEV_SEED=true
DEV_EXPOSE_AUTH_SECRETS=true

# Client
VITE_API_BASE_URL=http://localhost:8000/api/v1
VITE_SOCKET_URL=http://localhost:8000
VITE_DEFAULT_LANGUAGE=en
VITE_SUPPORTED_LANGUAGES=en,hi,mr
```

Production must use real secrets and must disable development credential exposure.

---

## Backend Implementation

### Shared scoped CRUD layer

`server/src/modules/masterData/` provides reusable implementation for:

- Pagination
- Search
- Allowlisted filtering
- Tenant-aware query construction
- Resource-level access checks
- Soft deletion
- Audit integration
- Object ID conversion
- Relationship validation helpers

The shared layer does not replace module services. Every module supplies its own model, validation, permissions, searchable fields, tenant level, relationship checks, and create/update preparation.

### Tenant access behaviour

The access filter understands:

- `platform`
- `all_branches`
- `complete_school`
- `complete_branch`
- `assigned_standards`
- `assigned_classes`
- `assigned_division`

Examples:

- Super Admin may manage organisations and any selected tenant.
- Head Office may list schools and branches inside its organisation.
- Principal may manage only its assigned branch while still viewing that branch’s parent School and Branch records through `_id`-based scope mapping.
- Subject Teacher may resolve the assigned academic year and view assigned standards, classes, divisions, related subjects, shifts, and calendar configuration.
- A document ID from another branch returns `404` after scope validation.

Frontend headers are treated only as requested context. Access continues to be derived from authenticated role assignments.

### Relationship validation

The server validates the complete hierarchy before saving:

```text
Organisation
  └── School
        └── Branch
              └── Academic Year
                    ├── Standard
                    ├── Shift
                    ├── Term
                    ├── Holiday
                    └── Class
                          └── Division
```

Additional rules:

- A class standard must belong to the same branch and academic year.
- A class shift must belong to the same branch and academic year.
- A division class must match its standard.
- Subject classes must match the subject standard.
- Lecture periods must belong to the selected shift, remain inside shift timing, and cannot overlap another period.
- A shift cannot be shortened past an existing lecture period.
- Term and holiday dates must remain inside the academic year.
- Class-specific holidays require at least one standard or class.

### Academic-year locking

Academic-year states:

```text
Draft → Active → Closing → Closed → Archived
```

Implemented rules:

- Only one active academic year is allowed per branch.
- Only a draft year can be edited or archived.
- Only a draft year can be activated.
- An active or closing year can be closed.
- Closed and archived years are read-only for create, update, and archive operations.
- Standards, classes, divisions, subjects, shifts, lecture periods, terms, and holidays cannot be created, changed, or archived in a closed year.
- Academic years are created as Draft and must use the activation workflow.
- Historical data is preserved instead of overwritten.

---

## Database Models and Indexes

### Organisations

Important fields:

```text
name
code
legalName
defaultLanguage
timezone
contactEmail
contactPhone
status
```

Indexes:

```text
unique code where isDeleted=false
name + status + isDeleted
```

### Schools

Important fields:

```text
organisationId
name
code
registrationNumber
defaultLanguage
timezone
contact information
address
status
```

Indexes:

```text
unique organisationId + code where isDeleted=false
organisationId + name + status + isDeleted
```

### Branches

Important fields:

```text
organisationId
schoolId
name
code
timezone
contact information
address
status
```

Indexes:

```text
unique schoolId + code where isDeleted=false
organisationId + schoolId + status + isDeleted
```

### Academic Years

Important fields:

```text
organisationId
schoolId
branchId
name
code
startDate
endDate
status
closedAt
closedBy
```

Indexes:

```text
unique branchId + code where isDeleted=false
unique branchId + status where status=active and isDeleted=false
organisationId + schoolId + branchId + startDate
```

### Standards

Important fields:

```text
organisationId
schoolId
branchId
academicYearId
name
code
numericLevel
order
description
status
```

Unique index:

```text
branchId + academicYearId + code
```

### Classes

A class is an academic-year offering of a standard in a shift.

Important fields:

```text
standardId
shiftId
name
code
capacity
roomLabel
status
```

Unique index:

```text
branchId + academicYearId + code
```

### Divisions

Important fields:

```text
standardId
classId
name
code
capacity
roomLabel
order
status
```

Unique index:

```text
classId + code
```

### Subjects

Important fields:

```text
standardId
classIds
name
code
shortName
subjectType
weeklyLectureTarget
hasPractical
status
```

Subject types:

```text
core
elective
co_curricular
practical
```

Unique index:

```text
branchId + academicYearId + standardId + code
```

### Shifts

Important fields:

```text
name
code
startTime
endTime
workingDays
status
```

Unique index:

```text
branchId + academicYearId + code
```

Weekday values use `0` to `6`, where `0` is Sunday.

### Lecture Periods

Important fields:

```text
shiftId
name
code
periodNumber
startTime
endTime
isBreak
status
```

Unique index:

```text
shiftId + periodNumber
```

### Terms

Important fields:

```text
name
code
termType
sequence
startDate
endDate
status
```

Term types:

```text
term
semester
quarter
```

Unique index:

```text
branchId + academicYearId + code
```

### Holidays

Multilingual fields:

```text
title.en
title.hi
title.mr
description.en
description.hi
description.mr
```

Holiday types:

```text
public
school
class_specific
examination
vacation
festival
teacher_training
working_saturday
emergency_closure
```

Other fields:

```text
startDate
endDate
isWorkingDay
standardIds
classIds
status
```

---

## Permissions

New permission codes:

```text
branch.view
branch.manage
academicYear.view
academicYear.manage
academicYear.close
standard.view
standard.manage
class.view
class.manage
division.view
division.manage
subject.view
subject.manage
shift.view
shift.manage
lecturePeriod.view
lecturePeriod.manage
term.view
term.manage
holiday.view
holiday.manage
```

The existing `organisation.view`, `organisation.manage`, `school.view`, and `school.manage` permissions remain in use.

Role seeds were extended so that:

- Super Admin receives platform-valid permissions.
- Head Office receives organisation-wide valid permissions.
- Principal and Vice Principal receive complete-branch permissions.
- Academic Coordinator and Office Administrator can manage branch academic master data.
- Teachers receive only relevant view permissions inside assigned scopes.
- Accountant, Examination Coordinator, HR, and Transport Manager receive only the master-data views required by their responsibilities.

---

## APIs

All endpoints use:

```text
/api/v1
```

### Standard CRUD pattern

Every master resource supports:

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/<resource>` | Paginated scoped list |
| POST | `/<resource>` | Create record |
| GET | `/<resource>/:id` | Get scoped record |
| PATCH | `/<resource>/:id` | Update record |
| DELETE | `/<resource>/:id` | Soft archive record |

Resources:

```text
organisations
schools
branches
academic-years
standards
classes
divisions
subjects
shifts
lecture-periods
terms
holidays
```

### Academic-year commands

| Method | Endpoint | Permission |
|---|---|---|
| POST | `/academic-years/:id/activate` | `academicYear.manage` |
| POST | `/academic-years/:id/close` | `academicYear.close` |

### Query parameters

```text
page
limit
search
status
organisationId
schoolId
branchId
academicYearId
standardId
classId
shiftId
subjectType
holidayType
```

### Required headers

The selected context is sent using:

```text
Authorization: Bearer <access-token>
X-Organisation-Id: <organisation-id>
X-School-Id: <school-id>
X-Branch-Id: <branch-id>
X-Academic-Year-Id: <academic-year-id>
```

These headers do not grant access. The server validates them against role assignments.

### Example: create standard

```json
{
  "organisationId": "66a000000000000000000001",
  "schoolId": "66a000000000000000000002",
  "branchId": "66a000000000000000000003",
  "academicYearId": "66a000000000000000000004",
  "name": "Standard 9",
  "code": "STD9",
  "numericLevel": 9,
  "order": 9,
  "status": "active"
}
```

### Example: create class

```json
{
  "organisationId": "66a000000000000000000001",
  "schoolId": "66a000000000000000000002",
  "branchId": "66a000000000000000000003",
  "academicYearId": "66a000000000000000000004",
  "standardId": "66a000000000000000000005",
  "shiftId": "66a000000000000000000009",
  "name": "Standard 8 Morning",
  "code": "STD8-M",
  "capacity": 120,
  "roomLabel": "Floor 2",
  "status": "active"
}
```

### Example: create multilingual holiday

```json
{
  "organisationId": "66a000000000000000000001",
  "schoolId": "66a000000000000000000002",
  "branchId": "66a000000000000000000003",
  "academicYearId": "66a000000000000000000004",
  "title": {
    "en": "Festival Holiday",
    "hi": "त्योहार अवकाश",
    "mr": "सणाची सुट्टी"
  },
  "holidayType": "festival",
  "startDate": "2026-10-20",
  "endDate": "2026-10-20",
  "isWorkingDay": false,
  "standardIds": [],
  "classIds": [],
  "status": "published"
}
```

### Success response

```json
{
  "success": true,
  "message": "standard created",
  "data": {},
  "meta": {},
  "requestId": "request-id"
}
```

### Important error responses

| Status | Situation |
|---|---|
| 400 | Invalid input or mismatched relationship |
| 401 | Missing or invalid authentication |
| 403 | Permission code is absent |
| 404 | Resource is absent or outside assigned scope |
| 409 | Duplicate code, active-year conflict, or closed-year write |
| 429 | Rate limit reached |

---

## Frontend Implementation

The frontend now contains:

- School-context state in Redux
- Context initialisation from authenticated user and role assignment
- Organisation, school, branch, and academic-year selectors
- RTK Query endpoints for every Phase 3 module
- Automatic tenant headers from selected context
- Protected routes for each permission
- Permission-filtered sidebar navigation
- Search, list, create, archive, activate, and close actions
- Loading, empty, context-required, and API error states
- English, Hindi, and Marathi navigation labels

Super Admin can select an organisation before managing schools. Head Office can select school and branch inside its organisation. Branch users remain fixed to their assigned branch.

---

## Seed Data

The development seed creates:

```text
Demo Education Organisation
Demo Public School
Mumbai Main Branch
Academic Year 2026-2027
Standard 8
Morning Shift
Standard 8 Morning class
Division A
Mathematics subject
Lecture 1
Term 1
Independence Day holiday in English, Hindi, and Marathi
```

Run:

```bash
npm run seed
```

Synchronise production indexes after review:

```bash
npm run indexes --prefix server
```

---

## Postman Testing

Import:

```text
postman/School-ERP-Phase-3.postman_collection.json
postman/School-ERP-Phase-3-Local.postman_environment.json
```

Recommended order:

1. Run `Login as Super Admin`.
2. List or create an organisation.
3. Create a school under the newly created organisation.
4. Create a branch under that school.
5. Run `Login as Principal`.
6. List the seeded academic year.
7. List shifts and standards.
8. Create a shift.
9. Create a standard.
10. Create a class using the created shift and standard.
11. Create a division using the created class.
12. Create a subject.
13. Create a lecture period.
14. Create a term.
15. Create a multilingual holiday.
16. Verify that attempting to activate a second academic year returns `409` while another year is active.

Postman stores returned IDs in environment variables automatically where later requests need them.

---

## Run Instructions

### Docker

```bash
docker compose up --build -d
docker compose exec server npm run seed
```

### Local frontend and backend with Docker databases

```bash
docker compose up -d mongo mongo-init redis
npm run install:all
npm run seed
npm run dev
```

### Quality checks

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

### Integration tests

```powershell
$env:RUN_INTEGRATION_TESTS="true"
npm run test --prefix server
```

The Phase 3 API test verifies:

- Principal branch-scoped master-data access
- Teacher assigned-class list access
- Teacher create denial
- Cross-branch record denial
- Closed academic-year write protection

---

## Verification Checklist

- [ ] Docker services start successfully
- [ ] `/api/v1/health` reports MongoDB and Redis ready
- [ ] Seed command creates all Phase 3 master data
- [ ] Super Admin can list organisations
- [ ] Head Office cannot cross its organisation boundary
- [ ] Principal can view only its assigned branch
- [ ] Teacher receives only assigned classes
- [ ] Teacher cannot create or archive standards
- [ ] School cannot be created under an unknown organisation
- [ ] Branch cannot be created under another organisation’s school
- [ ] Academic year cannot end before it starts
- [ ] Only one academic year can be active per branch
- [ ] Closed academic-year records cannot be changed
- [ ] Class standard and shift belong to the same branch/year
- [ ] Division class and standard match
- [ ] Subject classes match the subject standard
- [ ] Term dates stay within the academic year
- [ ] Holiday dates stay within the academic year
- [ ] Class-specific holiday requires standards or classes
- [ ] Archive actions set soft-deletion fields
- [ ] Audit records are created for sensitive master-data changes
- [ ] Header context selector changes API tenant headers
- [ ] English, Hindi, and Marathi navigation labels work
- [ ] Postman list and create flows pass

---

## Git Commit

```bash
git add .
git commit -m "feat: add phase 3 school master data and academic configuration"
```
