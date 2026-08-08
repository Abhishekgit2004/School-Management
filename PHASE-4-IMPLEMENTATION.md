# Phase 4: Admissions and Profiles

## Objectives

Phase 4 extends the Phase 3 modular monolith with complete admission and profile foundations:

- Admission applications and workflow
- Student profiles and yearly enrollment records
- Parent and guardian profiles
- Multiple children per parent account
- Multiple guardians per student with per-link permissions
- Teacher and staff employee profiles
- Staff account activation
- Teacher-subject-class-division mapping
- Private document storage and controlled downloads
- Student Excel import, template and export
- Tenant, role and resource-scope enforcement
- Development seeds, tests and Postman flows

The phase does not include attendance, timetable, fees, examinations or a library module.

## Folder Structure

### New backend modules

```text
server/src/modules/
  admissions/
    admission.model.ts
    admission.validation.ts
    admission.service.ts
    admission.controller.ts
    admission.routes.ts

  students/
    student.model.ts
    student.validation.ts
    student.service.ts
    student.controller.ts
    student.routes.ts

  studentEnrollments/
    studentEnrollment.model.ts
    studentEnrollment.validation.ts
    studentEnrollment.service.ts
    studentEnrollment.controller.ts
    studentEnrollment.routes.ts

  guardians/
    guardian.model.ts
    studentGuardianLink.model.ts
    guardian.validation.ts
    guardian.service.ts
    guardian.controller.ts
    guardian.routes.ts

  employees/
    employee.model.ts
    employee.validation.ts
    employee.service.ts
    employee.controller.ts
    employee.routes.ts

  teacherAssignments/
    teacherAssignment.model.ts
    teacherAssignment.validation.ts
    teacherAssignment.service.ts
    teacherAssignment.controller.ts
    teacherAssignment.routes.ts

  files/
    fileAsset.model.ts
    storage.service.ts
    file.validation.ts
    file.service.ts
    file.controller.ts
    file.routes.ts

  profiles/
    profile.types.ts
    profile.validation.ts
    profileAccess.service.ts

  counters/
    counter.model.ts
    counter.service.ts
```

### Other backend files added or updated

```text
server/src/middlewares/fileUpload.middleware.ts
server/src/config/env.ts
server/src/routes/v1.routes.ts
server/src/modules/permissions/permission.constants.ts
server/src/seed/profiles.seed.ts
server/src/seed/development.seed.ts
server/src/seed/seed.constants.ts
server/src/scripts/createIndexes.ts
server/src/tests/unit/admission.validation.test.ts
server/src/tests/unit/student.validation.test.ts
server/src/tests/api/profiles.api.test.ts
server/package.json
server/.env.example
```

### Frontend files

```text
client/src/features/phase4/
  phase4.types.ts
  phase4.api.ts

client/src/pages/
  Phase4Pages.tsx

client/src/app/router.tsx
client/src/services/baseApi.ts
client/src/components/layout/navigation.ts
client/src/locales/en/common.json
client/src/locales/hi/common.json
client/src/locales/mr/common.json
```

### Root and operational files

```text
docker-compose.yml
package.json
README.md
PHASE-4-IMPLEMENTATION.md
postman/School-ERP-Phase-4.postman_collection.json
postman/School-ERP-Phase-4-Local.postman_environment.json
```

## Installation Commands

### Docker-first development

```bash
docker compose up --build -d
docker compose exec server npm run seed
docker compose exec server npm run indexes
```

### Local client and server with Docker databases

```bash
docker compose up -d mongo mongo-init redis
```

Windows PowerShell:

```powershell
Copy-Item server/.env.example server/.env
Copy-Item client/.env.example client/.env
npm run install:all
npm run seed
npm run dev
```

Bash:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
npm run install:all
npm run seed
npm run dev
```

## Environment Variables

Phase 4 adds:

```env
APP_VERSION=0.4.0

STORAGE_DRIVER=local
PRIVATE_UPLOAD_DIR=./private-uploads
MAX_DOCUMENT_SIZE_MB=10
MAX_IMPORT_SIZE_MB=5
MAX_IMPORT_ROWS=500
FILE_ACCESS_TOKEN_EXPIRES_SECONDS=300

AWS_REGION=ap-south-1
AWS_S3_BUCKET=
AWS_S3_ENDPOINT=
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
AWS_S3_FORCE_PATH_STYLE=false
```

Rules:

- `STORAGE_DRIVER=local` is allowed for local development.
- Production requires `STORAGE_DRIVER=s3`.
- Local files remain outside public web folders.
- S3-compatible providers may use `AWS_S3_ENDPOINT` and path-style access.
- File size and import row limits are validated at startup.
- Never commit real cloud credentials.

## Backend Implementation

### Admission workflow

Files:

```text
server/src/modules/admissions/admission.model.ts
server/src/modules/admissions/admission.validation.ts
server/src/modules/admissions/admission.service.ts
server/src/modules/admissions/admission.controller.ts
server/src/modules/admissions/admission.routes.ts
```

Statuses:

```text
Draft
Submitted
Under Review
Approved
Rejected
Waitlisted
Enrolled
Cancelled
```

Implemented transitions:

```text
Draft → Submitted
Submitted → Under Review
Submitted/Under Review/Waitlisted → Approved, Rejected or Waitlisted
Approved → Enrolled
```

Admission completion uses a MongoDB transaction to create:

1. Student profile
2. Student enrollment record
3. Guardian profiles where required
4. Parent user accounts where required
5. Guardian-child mappings
6. Parent role assignments containing the mapped student IDs
7. Final enrolled application state

The transaction uses an atomic application-state check, so repeated or concurrent enrollment attempts fail.

### Student profiles

Files:

```text
server/src/modules/students/student.model.ts
server/src/modules/students/student.validation.ts
server/src/modules/students/student.service.ts
server/src/modules/students/student.controller.ts
server/src/modules/students/student.routes.ts
```

Implemented fields include:

- Identity and personal details
- Address
- Emergency contacts
- Previous-school details
- Restricted medical notes
- Transport requirement
- Sibling mappings
- Current academic placement
- Admission date
- Student lifecycle status
- Audit and soft-deletion fields

Medical notes are excluded by default and require `student.medical.view`.

Archiving a student also closes active enrollment records in one transaction. Financial, attendance and result records are not deleted.

### Student enrollment

Files:

```text
server/src/modules/studentEnrollments/studentEnrollment.model.ts
server/src/modules/studentEnrollments/studentEnrollment.validation.ts
server/src/modules/studentEnrollments/studentEnrollment.service.ts
server/src/modules/studentEnrollments/studentEnrollment.controller.ts
server/src/modules/studentEnrollments/studentEnrollment.routes.ts
```

The student identity is separated from yearly placement. Each enrollment stores:

- Academic year
- Standard
- Class
- Division
- Roll number
- Start and end dates
- Enrollment status

This prevents promotion or division changes from overwriting history.

### Guardians and parent access

Files:

```text
server/src/modules/guardians/guardian.model.ts
server/src/modules/guardians/studentGuardianLink.model.ts
server/src/modules/guardians/guardian.validation.ts
server/src/modules/guardians/guardian.service.ts
server/src/modules/guardians/guardian.controller.ts
server/src/modules/guardians/guardian.routes.ts
```

Each guardian-child link contains:

- Relationship
- Primary guardian flag
- Emergency guardian flag
- View attendance permission
- View academics permission
- View fees permission
- Payment permission
- Warning notification permission
- Consent permission
- Certificate request permission
- Parent-meeting booking permission
- Link start/end dates and status

A parent account may have active links to multiple children. Its `assigned_students` role assignment is regenerated from active links, preventing access to unlinked children.

### Teachers and staff

Files:

```text
server/src/modules/employees/employee.model.ts
server/src/modules/employees/employee.validation.ts
server/src/modules/employees/employee.service.ts
server/src/modules/employees/employee.controller.ts
server/src/modules/employees/employee.routes.ts
```

`/employees`, `/teachers` and `/staff` use the same employee domain while applying appropriate type filters.

Implemented fields include:

- Employee ID
- Employee type
- Personal and contact information
- Qualifications
- Experience
- Joining date
- Designation and department
- Employment type
- Emergency contacts
- Leave balance
- Restricted bank details
- Restricted salary details
- Account link and status

Bank and salary details are excluded by default and require `employee.sensitive.view`.

Account activation supports a temporary password and first-login password change. Archiving an employee deactivates the linked account.

### Teacher-subject-class mapping

Files:

```text
server/src/modules/teacherAssignments/teacherAssignment.model.ts
server/src/modules/teacherAssignments/teacherAssignment.validation.ts
server/src/modules/teacherAssignments/teacherAssignment.service.ts
server/src/modules/teacherAssignments/teacherAssignment.controller.ts
server/src/modules/teacherAssignments/teacherAssignment.routes.ts
```

The assignment stores:

- Academic year
- Teacher
- Subject
- Standard
- Class
- Division
- Start/end dates
- Weekly lecture count
- Primary, assistant, substitute, class-teacher and subject-head flags

Checks include:

- Teacher must be an active teacher in the branch.
- Subject must be offered for the selected standard and class.
- Standard, class and division must belong to one academic year and branch.
- Duplicate overlapping assignments are rejected.
- Two active class teachers cannot cover the same division and date range.
- Total active weekly workload cannot exceed 60 lectures.
- Teacher role scopes are synchronised from active assignments.

### Private files

Files:

```text
server/src/middlewares/fileUpload.middleware.ts
server/src/modules/files/fileAsset.model.ts
server/src/modules/files/storage.service.ts
server/src/modules/files/file.validation.ts
server/src/modules/files/file.service.ts
server/src/modules/files/file.controller.ts
server/src/modules/files/file.routes.ts
```

Supported profile entity types:

```text
student
guardian
employee
admission
```

Supported document MIME types:

```text
application/pdf
image/jpeg
image/png
image/webp
```

Security controls:

- Memory upload with strict size limits
- MIME allowlist
- File-signature verification
- Random non-public storage keys
- Authenticated resource-scope check before upload, list, download or archive
- Tenant consistency check
- Private local storage for development
- S3-compatible private object storage for production
- Short-lived S3 signed download URLs
- Upload, access and archive audit records
- Soft archive rather than record deletion

### Excel import and export

Student routes provide:

- Downloadable import template
- XLSX upload
- Required-header validation
- Per-row field validation
- Maximum row limit
- Placement validation before import
- Duplicate protection through unique indexes
- Transactional batch insert
- Filtered XLSX export

## Frontend Implementation

Files:

```text
client/src/features/phase4/phase4.types.ts
client/src/features/phase4/phase4.api.ts
client/src/pages/Phase4Pages.tsx
```

Pages:

```text
/admissions
/students
/student-enrollments
/guardians
/teachers
/staff
/teacher-assignments
```

Implemented UI behavior:

- Permission-protected routes
- Tenant and academic-year context use
- List, search and refresh
- Create forms
- Admission submit, approve and enrollment actions
- Student import template and export
- Excel import
- Guardian linking and account activation
- Employee profile creation
- Teacher assignment creation
- Authenticated Blob downloads for private documents
- Loading, empty and error states
- English, Hindi and Marathi navigation labels
- Mobile and desktop navigation integration

## Database Models and Indexes

### Admission applications

```text
Unique: branchId + academicYearId + applicationNumber
Index: branchId + academicYearId + status + createdAt
Index: organisationId + guardian mobile
```

### Students

```text
Unique: schoolId + enrollmentNumber
Index: branchId + currentAcademicYearId + currentDivisionId + status + isDeleted
Index: organisationId + displayName + isDeleted
```

### Student enrollments

```text
Unique: studentId + academicYearId
Unique active roll: branchId + academicYearId + divisionId + rollNumber
Index: branchId + academicYearId + classId + divisionId + status + isDeleted
```

### Guardians

```text
Unique: organisationId + normalizedMobileNumber
Unique when present: organisationId + normalizedEmail
Index: branchId + status + displayName + isDeleted
```

### Guardian-child links

```text
Unique: studentId + guardianId
Index: guardianId + status
Index: studentId + isPrimary + status
```

### Employees

```text
Unique: organisationId + employeeId
Unique: organisationId + normalizedMobileNumber
Index: branchId + employeeType + status + department + isDeleted
```

### Teacher assignments

```text
Unique assignment key:
academicYearId + teacherEmployeeId + subjectId + classId + divisionId + startDate

Index: branchId + academicYearId + teacherEmployeeId + status + isDeleted
Index: branchId + academicYearId + divisionId + isClassTeacher + status + isDeleted
```

### File assets

```text
Index: organisationId + branchId + entityType + entityId + isDeleted
```

### Counters

Tenant-scoped counters generate collision-safe application and enrollment numbers. Counter increments run inside the same transaction when admission completion requires it.

## APIs

All endpoints are under `/api/v1`.

### Admissions

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/admissions` | `admission.view` |
| POST | `/admissions` | `admission.create` |
| GET | `/admissions/:id` | `admission.view` |
| PATCH | `/admissions/:id` | `admission.update` |
| POST | `/admissions/:id/submit` | `admission.update` |
| POST | `/admissions/:id/review` | `admission.approve` |
| POST | `/admissions/:id/decision` | `admission.approve` |
| POST | `/admissions/:id/enroll` | `admission.enroll` |

Example create body:

```json
{
  "organisationId": "66a000000000000000000001",
  "schoolId": "66a000000000000000000002",
  "branchId": "66a000000000000000000003",
  "academicYearId": "66a000000000000000000004",
  "appliedStandardId": "66a000000000000000000005",
  "student": {
    "firstName": "Kavya",
    "lastName": "Deshmukh",
    "dateOfBirth": "2013-08-15",
    "gender": "female",
    "address": {
      "line1": "MG Road",
      "city": "Mumbai",
      "state": "Maharashtra",
      "postalCode": "400001",
      "country": "India"
    }
  },
  "guardians": [
    {
      "firstName": "Suresh",
      "lastName": "Deshmukh",
      "mobileNumber": "+919876543219",
      "relationship": "father",
      "isPrimary": true,
      "preferredLanguage": "mr",
      "address": {
        "line1": "MG Road",
        "city": "Mumbai",
        "state": "Maharashtra",
        "postalCode": "400001",
        "country": "India"
      }
    }
  ]
}
```

### Students

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/students` | `student.view` |
| POST | `/students` | `student.create` |
| GET | `/students/:id` | `student.view` |
| PATCH | `/students/:id` | `student.update` |
| DELETE | `/students/:id` | `student.archive` |
| GET | `/students/import-template` | `student.import` |
| POST | `/students/import` | `student.import` |
| GET | `/students/export` | `student.export` |

`GET /students/:id?includeMedical=true` additionally requires `student.medical.view`.

### Enrollments

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/student-enrollments` | `studentEnrollment.view` |
| POST | `/student-enrollments` | `studentEnrollment.manage` |
| GET | `/student-enrollments/:id` | `studentEnrollment.view` |
| PATCH | `/student-enrollments/:id` | `studentEnrollment.manage` |

### Guardians

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/guardians` | `guardian.view` |
| POST | `/guardians` | `guardian.create` |
| GET | `/guardians/:id` | `guardian.view` |
| PATCH | `/guardians/:id` | `guardian.update` |
| POST | `/guardians/:id/students` | `guardian.link` |
| DELETE | `/guardians/:id/students/:studentId` | `guardian.link` |
| POST | `/guardians/:id/activate-account` | `guardian.account.manage` |

### Employees

The same routes are available through `/employees`, `/teachers` and `/staff`.

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/teachers` | `employee.view` |
| POST | `/teachers` | `employee.create` |
| GET | `/teachers/:id` | `employee.view` |
| PATCH | `/teachers/:id` | `employee.update` |
| DELETE | `/teachers/:id` | `employee.archive` |
| POST | `/teachers/:id/activate-account` | `employee.account.manage` |

Restricted query data requires `employee.sensitive.view`.

### Teacher assignments

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/teacher-assignments` | `teacherAssignment.view` |
| POST | `/teacher-assignments` | `teacherAssignment.manage` |
| PATCH | `/teacher-assignments/:id` | `teacherAssignment.manage` |
| DELETE | `/teacher-assignments/:id` | `teacherAssignment.manage` |

### Documents

The file service performs dynamic permission checks based on the linked entity.

| Method | Endpoint | Access rule |
|---|---|---|
| POST | `/files` | Linked resource update permission |
| GET | `/files/entity/:entityType/:entityId` | Linked resource view permission |
| GET | `/files/:id/content` | Linked resource view permission |
| DELETE | `/files/:id` | Linked resource update permission |

### API responses

Success:

```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": {},
  "meta": {},
  "requestId": "unique-request-id"
}
```

Common errors:

- `400` missing file or malformed request
- `401` authentication required
- `403` permission not assigned
- `404` resource absent or outside accessible scope
- `409` duplicate, concurrent update or invalid workflow transition
- `422` validation or business-rule failure
- `429` rate limit exceeded

## Postman Testing

Import:

```text
postman/School-ERP-Phase-4.postman_collection.json
postman/School-ERP-Phase-4-Local.postman_environment.json
```

Recommended order:

1. Run `Login as Principal`.
2. List seeded admissions.
3. Create a new admission.
4. Submit the admission.
5. Approve and allocate it.
6. Complete enrollment.
7. List and retrieve the new student.
8. List the yearly enrollment.
9. Download the Excel template.
10. Export students.
11. Create and link another guardian.
12. Activate the guardian account.
13. List teachers.
14. Create a teacher profile.
15. Create a teacher assignment.
16. Select a local PDF/image and run the document-upload request.
17. List the uploaded student documents.
18. Request and verify the seeded parent OTP.
19. Confirm the parent can read the mapped seed child.

The upload request deliberately leaves its local file path empty because Postman file paths are machine-specific.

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
docker compose logs -f client
```

Tests:

```bash
npm run test
```

Integration tests:

```powershell
$env:RUN_INTEGRATION_TESTS="true"
npm run test --prefix server
```

```bash
RUN_INTEGRATION_TESTS=true npm run test --prefix server
```

Quality checks:

```bash
npm run typecheck
npm run lint
npm run build
```

Reset local data:

```bash
docker compose down -v --remove-orphans
```

## Verification Checklist

- [ ] Principal can create, submit, review and approve an admission.
- [ ] Only an approved and allocated application can be enrolled.
- [ ] Repeated enrollment returns `409`.
- [ ] Student, enrollment, guardian links and parent assignments are created together.
- [ ] One parent account can access multiple mapped children.
- [ ] A parent receives `404` for an unlinked student.
- [ ] Medical notes are hidden without restricted permission.
- [ ] Bank and salary fields are hidden without restricted permission.
- [ ] Student archive closes active enrollment records.
- [ ] Teacher assignment rejects invalid tenant references.
- [ ] Duplicate overlapping assignments are rejected.
- [ ] Class-teacher conflicts are rejected.
- [ ] Teacher workload over 60 lectures is rejected.
- [ ] Excel import rejects invalid headers and rows.
- [ ] Private files cannot be accessed through public static URLs.
- [ ] File content requires authentication and linked-resource access.
- [ ] English, Hindi and Marathi navigation labels display correctly.
- [ ] No cross-school or cross-branch profile access succeeds.
- [ ] No library module exists.

## Git Commit

```bash
git add .
git commit -m "feat: complete phase 4 admissions and profiles"
```
