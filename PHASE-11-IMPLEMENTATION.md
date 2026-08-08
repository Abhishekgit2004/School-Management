# Phase 11: School Activities and Transport

## Objectives

Phase 11 extends the existing modular-monolith School ERP with the operational school-activity and student-support domains that were planned after the staff-administration phase.

This phase completes:

- Warning observations, review, parent acknowledgement, escalation and resolution
- Restricted discipline incidents and counselling sessions
- Student achievements with approval and publication
- School events with participants, consent, attendance, results and winners
- Sports, teams, players, practices, fixtures, consent and participation
- Vehicles, routes, stops, student transport assignments, maintenance, fuel and incidents
- Parent-specific visibility derived from mapped children
- Private file policies for activity and transport records
- Role permissions, tenant indexes, seed fixtures, frontend workflows and tests

No library management module is included.

## Folder Structure

New and updated Phase 11 files:

```text
server/src/
  modules/
    phase11/
      phase11.access.ts

    warnings/
      warning.model.ts
      warning.validation.ts
      warning.service.ts
      warning.controller.ts
      warning.routes.ts

    discipline/
      discipline.model.ts
      discipline.validation.ts
      discipline.service.ts
      discipline.controller.ts
      discipline.routes.ts

    achievements/
      achievement.model.ts
      achievement.validation.ts
      achievement.service.ts
      achievement.controller.ts
      achievement.routes.ts

    events/
      event.model.ts
      event.validation.ts
      event.service.ts
      event.controller.ts
      event.routes.ts

    sports/
      sport.model.ts
      sport.validation.ts
      sport.service.ts
      sport.controller.ts
      sport.routes.ts

    transport/
      transport.model.ts
      transport.validation.ts
      transport.service.ts
      transport.controller.ts
      transport.routes.ts

  seed/
    phase11.seed.ts
    seed.constants.ts
    development.seed.ts
    roles.seed.ts

  scripts/
    createIndexes.ts

  tests/
    unit/
      phase11.validation.test.ts
    api/
      phase11Activities.api.test.ts

client/src/
  features/
    phase11/
      phase11.api.ts
      phase11.types.ts

  pages/
    Phase11Pages.tsx

  app/
    router.tsx

  components/layout/
    navigation.ts

  locales/
    en/navigation.json
    hi/navigation.json
    mr/navigation.json

postman/
  School-ERP-Phase-11.postman_collection.json
  School-ERP-Phase-11-Local.postman_environment.json
```

Existing shared files were extended for:

- API route mounting
- Permission definitions and role matrices
- Private-file entity support
- Database-index creation
- Development seed execution
- RTK Query tag types
- Protected frontend routes

## Installation Commands

Phase 11 does not introduce a separate repository. Install all root, server and client dependencies from the project root.

### Docker workflow

```bash
docker compose up --build -d
docker compose exec server npm run seed
docker compose exec server npm run indexes
```

### Local application workflow

Start MongoDB and Redis:

```bash
docker compose up -d mongo mongo-init redis
```

Create local environment files on PowerShell:

```powershell
Copy-Item server/.env.example server/.env
Copy-Item client/.env.example client/.env
```

Install all dependencies:

```bash
npm run install:all
```

Seed the complete development dataset:

```bash
npm run seed
```

Run client and server:

```bash
npm run dev
```

Run the BullMQ worker in another terminal:

```bash
npm run worker
```

Phase 11-only seed command:

```bash
npm run seed:phase11 --prefix server
```

## Environment Variables

Phase 11 uses the environment configuration already introduced in previous phases. No new mandatory secrets are required.

Relevant existing groups are:

```text
MONGODB_URI
REDIS_URL
ACCESS_TOKEN_SECRET
REFRESH_TOKEN_SECRET
CLIENT_URL
CORS_ALLOWED_ORIGINS
STORAGE_PROVIDER
LOCAL_PRIVATE_STORAGE_PATH
AWS_ACCESS_KEY_ID
AWS_SECRET_ACCESS_KEY
AWS_REGION
AWS_S3_BUCKET
SIGNED_URL_EXPIRY_SECONDS
SMS_PROVIDER
SMS_WEBHOOK_URL
MAIL_PROVIDER
VAPID_PUBLIC_KEY
VAPID_PRIVATE_KEY
```

Transport, discipline and activity attachments remain private and use the configured storage provider.

Development seed credentials require:

```text
ENABLE_DEV_SEED=true
DEV_EXPOSE_AUTH_SECRETS=true
```

Never enable development credentials in production.

## Backend Implementation

### Shared Phase 11 access control

**File: `server/src/modules/phase11/phase11.access.ts`**

Provides reusable access functions for student-linked activity records:

- Permission grant resolution
- Organisation, school, branch and academic-year filters
- Assigned standard/class/division filtering
- `assigned_students` filtering
- Parent mapped-child filtering
- Single-resource access assertion
- Fail-closed handling when assigned-resource IDs are missing

Parent catalogue access for events, sports and transport is not based on branch headers. It is derived from active guardian mappings, participant records and active student transport assignments.

### Warnings

Files:

```text
server/src/modules/warnings/warning.model.ts
server/src/modules/warnings/warning.validation.ts
server/src/modules/warnings/warning.service.ts
server/src/modules/warnings/warning.controller.ts
server/src/modules/warnings/warning.routes.ts
```

Implemented workflow:

```text
Observation created
      ↓
Pending review
      ├── Approved
      ├── Rejected
      └── Escalated
             ↓
Parent acknowledgement
             ↓
Corrective action and follow-up
             ↓
Resolved
```

Stored information includes:

- Student and academic placement
- Warning type and severity
- Observation date
- Description
- Review decision
- Parent acknowledgement
- Corrective action
- Follow-up date
- Resolution notes
- Immutable action history
- Attachment references

An approved warning can only be acknowledged by an active guardian whose student link permits warning reception.

### Discipline and Counselling

Files:

```text
server/src/modules/discipline/discipline.model.ts
server/src/modules/discipline/discipline.validation.ts
server/src/modules/discipline/discipline.service.ts
server/src/modules/discipline/discipline.controller.ts
server/src/modules/discipline/discipline.routes.ts
```

Discipline incidents include:

- Unique branch/year incident number
- One or more involved students
- Involved staff and witnesses
- Restricted or highly restricted confidentiality
- Parent meeting and counselling flags
- Action taken
- Assigned employee
- Follow-up date
- Resolution and closure details

Counselling sessions store confidential notes with `select: false`. Only explicit counselling permissions retrieve those notes. Parent-facing APIs do not expose discipline or counselling records.

### Achievements

Files:

```text
server/src/modules/achievements/achievement.model.ts
server/src/modules/achievements/achievement.validation.ts
server/src/modules/achievements/achievement.service.ts
server/src/modules/achievements/achievement.controller.ts
server/src/modules/achievements/achievement.routes.ts
```

Categories include academic, sports, cultural, art, music, debate, Olympiad, competition, social work and school activity.

Workflow:

```text
Draft → Pending Approval → Approved → Published
                     └────→ Rejected
```

Published achievements become visible to mapped parents. Publication produces a durable outbox event.

### Events

Files:

```text
server/src/modules/events/event.model.ts
server/src/modules/events/event.validation.ts
server/src/modules/events/event.service.ts
server/src/modules/events/event.controller.ts
server/src/modules/events/event.routes.ts
```

Implemented event types:

- Annual Day
- Sports Day
- Cultural Event
- Educational Trip
- Competition
- Parent Meeting
- Workshop
- Seminar
- Celebration
- Examination Event

Features:

- Academic targeting by standard, class and division
- Coordinator assignment
- Parent-consent requirement
- Budget tracking
- Participant records
- Attendance and result entry
- Position and winner tracking
- Approval and publication workflow
- Completion and cancellation

Mapped parents see only published/in-progress/completed events that target their child or contain their child as a participant.

### Sports

Files:

```text
server/src/modules/sports/sport.model.ts
server/src/modules/sports/sport.validation.ts
server/src/modules/sports/sport.service.ts
server/src/modules/sports/sport.controller.ts
server/src/modules/sports/sport.routes.ts
```

Implemented:

- Individual and team sports
- Coaches and practice venue
- Sports equipment references
- Teams and captains
- Player participation
- Parent consent
- Practice, match and tournament fixtures
- Attendance, results and winners
- School through international participation levels

Parent sport, team and fixture catalogues are derived from the child’s active sports participation.

### Transport

Files:

```text
server/src/modules/transport/transport.model.ts
server/src/modules/transport/transport.validation.ts
server/src/modules/transport/transport.service.ts
server/src/modules/transport/transport.controller.ts
server/src/modules/transport/transport.routes.ts
```

Implemented:

- Vehicles and capacity
- Insurance, permit, fitness and pollution expiries
- Drivers and conductors
- Routes with overlap checks
- Ordered pickup/drop stops
- Student route assignments
- Parent consent timestamp
- Route fee linkage
- Capacity validation
- Maintenance and repairs
- Fuel records
- Breakdown, delay and other incidents
- Compliance-expiry summary
- Parent-safe transport catalogue

Parents cannot access vehicle maintenance or fuel expenditure records. They can see only the vehicle, route, stops, assignments and incidents connected to mapped children.

### Private attachments

Updated files:

```text
server/src/modules/files/fileAsset.model.ts
server/src/modules/files/file.service.ts
```

New private-file entity types:

```text
warning
discipline
achievement
event
sport
vehicle
```

File access uses the underlying business resource permission. Event, sport and vehicle file access additionally checks mapped-child catalogue visibility for parent accounts.

### Permissions

Updated files:

```text
server/src/modules/permissions/permission.constants.ts
server/src/seed/roles.seed.ts
```

New permission groups:

```text
warning.view
warning.create
warning.review
warning.acknowledge
warning.resolve

discipline.view
discipline.create
discipline.manage

counselling.view
counselling.create
counselling.manage

achievement.view
achievement.create
achievement.approve

event.view
event.manage
event.approve
event.consent

sports.view
sports.manage
sports.consent

transport.view
transport.manage
transport.assign
transport.maintenance
```

Sensitive discipline and counselling permissions are not granted to parent accounts or general subject teachers.

## Frontend Implementation

### RTK Query API

**File: `client/src/features/phase11/phase11.api.ts`**

Includes queries and mutations for:

- Warnings and acknowledgement
- Discipline and counselling
- Achievements and approval actions
- Events, participants and consent
- Sports, teams, participation and fixtures
- Vehicles, routes, stops and assignments

### Shared types

**File: `client/src/features/phase11/phase11.types.ts`**

Defines typed API models for all Phase 11 records and summaries.

### Pages

**File: `client/src/pages/Phase11Pages.tsx`**

Provides six permission-aware workspaces:

```text
/warnings
/discipline
/achievements
/events
/sports
/transport
```

The pages include:

- Create forms
- Status badges
- Workflow actions
- Parent acknowledgement and consent actions
- Restricted discipline/counselling view
- Student and employee selectors
- Sports team/fixture operations
- Transport vehicle/route/stop operations
- Empty and loading states
- API error toasts
- Responsive mobile and desktop layouts

### Navigation and translations

Updated files:

```text
client/src/components/layout/navigation.ts
client/src/app/router.tsx
client/src/locales/en/common.json
client/src/locales/hi/common.json
client/src/locales/mr/common.json
```

All Phase 11 navigation items are permission filtered and translated into English, Hindi and Marathi.

## Database Models and Indexes

### Warning collections

```text
warnings
warningactions
```

Indexes:

```text
branchId + academicYearId + divisionId + status + observationDate
studentId + status + observationDate
warningId + createdAt
```

### Discipline collections

```text
disciplineincidents
counsellingsessions
```

Indexes:

```text
branchId + academicYearId + incidentNumber (unique)
branchId + status + incidentDate
studentIds + status
branchId + studentId + sessionDate
counsellorEmployeeId + status + sessionDate
```

### Achievement collection

```text
achievements
```

Indexes:

```text
branchId + academicYearId + divisionId + achievementDate
studentId + status + achievementDate
```

### Event collections

```text
events
eventparticipants
```

Indexes:

```text
branchId + academicYearId + startDate + status
divisionIds + status + startDate
eventId + studentId (unique)
studentId + eventId + consentStatus
```

### Sports collections

```text
sports
sportsteams
sportsparticipations
sportsfixtures
```

Indexes:

```text
branchId + academicYearId + name (unique active sport)
branchId + academicYearId + sportId + team name (unique)
sportId + studentId + academicYearId (unique participation)
branchId + academicYearId + startAt + status
```

### Transport collections

```text
vehicles
transportroutes
transportstops
studenttransportassignments
vehiclemaintenances
fuellogs
transportincidents
```

Indexes:

```text
organisationId + vehicleNumber (unique active vehicle)
branchId + vehicle status
branchId + academicYearId + route code (unique)
vehicleId + route status
routeId + stop sequence (unique)
studentId + academicYearId + active status (unique active assignment)
routeId + assignment status
vehicleId + maintenance status + reportedAt
vehicleId + fuel date
branchId + incident status + incidentDate
```

Financial and historical transport records are not permanently deleted.

## API Reference

All endpoints use `/api/v1` and require authentication unless explicitly noted.

### Warnings

| Method | Endpoint | Permission | Purpose |
|---|---|---|---|
| GET | `/warnings` | `warning.view` | Scoped warning list |
| POST | `/warnings` | `warning.create` | Create observation |
| GET | `/warnings/:id` | `warning.view` | Warning and action history |
| POST | `/warnings/:id/review` | `warning.review` | Approve, reject or escalate |
| POST | `/warnings/:id/acknowledge` | `warning.acknowledge` | Guardian acknowledgement |
| POST | `/warnings/:id/resolve` | `warning.resolve` | Resolve warning |
| GET | `/warnings/reports/summary` | `warning.view` | Status/severity summary |

Create body includes tenant context, student placement, type, severity, title, description, dates, corrective action and attachments.

Common errors:

- `403` permission or guardian-link denied
- `404` resource outside scope
- `409` invalid workflow state
- `422` invalid follow-up date

### Discipline and Counselling

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/discipline` | `discipline.view` |
| POST | `/discipline` | `discipline.create` |
| GET | `/discipline/:id` | `discipline.view` |
| PATCH | `/discipline/:id` | `discipline.manage` |
| GET | `/discipline/counselling` | `counselling.view` |
| POST | `/discipline/counselling` | `counselling.create` |
| PATCH | `/discipline/counselling/:id` | `counselling.manage` |
| GET | `/discipline/reports/summary` | `discipline.view` |

Parents receive `403` for these restricted routes.

### Achievements

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/achievements` | `achievement.view` |
| POST | `/achievements` | `achievement.create` |
| GET | `/achievements/:id` | `achievement.view` |
| PATCH | `/achievements/:id` | `achievement.create` |
| POST | `/achievements/:id/actions` | `achievement.create` or `achievement.approve` |
| GET | `/achievements/reports/summary` | `achievement.view` |

Actions: `submit`, `approve`, `reject`, `publish`, `archive`.

### Events

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/events` | `event.view` |
| POST | `/events` | `event.manage` |
| GET | `/events/:id` | `event.view` |
| PATCH | `/events/:id` | `event.manage` |
| POST | `/events/:id/actions` | `event.manage` or `event.approve` |
| POST | `/events/:id/participants` | `event.manage` |
| POST | `/events/:id/consent` | `event.consent` |
| PUT | `/events/:id/attendance` | `event.manage` |
| GET | `/events/reports/summary` | `event.view` |

Actions: `submit`, `approve`, `publish`, `start`, `complete`, `cancel`.

### Sports

| Method | Endpoint | Permission |
|---|---|---|
| GET/POST | `/sports` | `sports.view` / `sports.manage` |
| GET/POST | `/sports/teams` | `sports.view` / `sports.manage` |
| GET/POST | `/sports/participations` | `sports.view` / `sports.manage` |
| POST | `/sports/participations/:id/consent` | `sports.consent` |
| GET/POST | `/sports/fixtures` | `sports.view` / `sports.manage` |
| PATCH | `/sports/fixtures/:id` | `sports.manage` |
| GET | `/sports/reports/summary` | `sports.view` |

### Transport

| Method | Endpoint | Permission |
|---|---|---|
| GET/POST | `/transport/vehicles` | `transport.view` / `transport.manage` |
| GET/POST | `/transport/routes` | `transport.view` / `transport.manage` |
| GET/POST | `/transport/stops` | `transport.view` / `transport.manage` |
| GET/POST | `/transport/assignments` | `transport.view` / `transport.assign` |
| GET/POST | `/transport/maintenance` | `transport.view` / `transport.maintenance` |
| GET/POST | `/transport/fuel` | `transport.view` / `transport.maintenance` |
| GET/POST | `/transport/incidents` | `transport.view` / `transport.manage` |
| POST | `/transport/incidents/:id/resolve` | `transport.manage` |
| GET | `/transport/reports/summary` | `transport.view` |

Parent requests to maintenance and fuel endpoints are deliberately denied.

## Postman Testing

Import:

```text
postman/School-ERP-Phase-11.postman_collection.json
postman/School-ERP-Phase-11-Local.postman_environment.json
```

Run the collection in order after resetting and seeding local data.

Testing order:

1. Principal login
2. Teacher login
3. Parent OTP request and verification
4. Teacher creates a warning
5. Principal approves the warning
6. Parent acknowledges it
7. Principal resolves it
8. Principal creates a discipline incident and counselling session
9. Teacher creates an achievement
10. Principal approves and publishes it
11. Principal creates, approves and publishes an event
12. Parent submits event consent
13. Principal creates sport, team, participation and fixture
14. Parent submits sports consent
15. Principal creates vehicle, route, stops and incident
16. Parent verifies child-linked transport visibility

The collection contains 40 requests and stores generated IDs automatically.

## Run Instructions

### Start

```bash
docker compose up --build -d
docker compose exec server npm run seed
docker compose exec server npm run indexes
```

### Open

```text
Frontend: http://localhost:5173
API:      http://localhost:8000/api/v1
Health:   http://localhost:8000/api/v1/health
```

### Logs

```bash
docker compose logs -f server
docker compose logs -f worker
docker compose logs -f client
```

### Reset

```bash
docker compose down -v --remove-orphans
```

### Validation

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

## Local Seed Data

Phase 11 seed creates:

- Approved homework warning for the mapped student
- Restricted discipline incident
- Scheduled counselling session
- Published district-level achievement
- Published educational trip and participant
- Football sport, team, participation and practice fixture
- Active school bus
- Active route and two stops
- Active student transport assignment
- Resolved transport-delay incident

Stable IDs are included in the Phase 11 Postman environment.

## Verification Checklist

- [ ] Principal can view and manage branch warnings
- [ ] Teacher can create a warning only inside assigned academic scope
- [ ] Parent sees only the mapped child’s warning
- [ ] Parent acknowledgement requires `receiveWarnings`
- [ ] Discipline and counselling routes return `403` to parents
- [ ] Confidential counselling notes are not exposed by normal serializers
- [ ] Achievement workflow reaches Published only after approval
- [ ] Parent sees only mapped-child achievements
- [ ] Event date validation rejects invalid ranges
- [ ] Parent sees only child-targeted or participated published events
- [ ] Parent consent updates only the mapped child participant
- [ ] Sports participation is unique per sport/student/year
- [ ] Parent sports catalogue is derived from participation
- [ ] Transport route overlaps are rejected
- [ ] Vehicle capacity is enforced
- [ ] One active transport assignment exists per student/year
- [ ] Parent sees only assigned vehicle, route and stops
- [ ] Parent cannot view maintenance or fuel records
- [ ] Transport incidents notify affected students’ guardians
- [ ] Closed academic-year writes are rejected
- [ ] Cross-branch IDs return not found or forbidden
- [ ] Private activity attachments inherit business-resource access
- [ ] Phase 11 unit tests pass
- [ ] Phase 11 integration tests pass
- [ ] No library module exists

## Suggested Git Commit

```bash
git add .
git commit -m "feat: complete phase 11 school activities and transport"
```
