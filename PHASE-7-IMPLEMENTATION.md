# Phase 7: Homework and Communication

## Objectives

Phase 7 extends the Phase 6 modular-monolith repository with parent-facing academic communication.

Completed capabilities:

- Homework, classwork, assignment, project, worksheet, revision material and notes
- Per-student completion status
- Study material with private files and external links
- Multilingual notices in English, Hindi and Marathi
- Notice approval, scheduling, cancellation and queued delivery
- Parent notification centre
- Read and acknowledgement tracking
- Web push subscription support
- Socket.IO real-time notifications
- BullMQ notification and outbox workers
- Recipient language and channel preference resolution
- Durable retries and delivery status
- Mapped-child server-side access enforcement

No library management module is included.

---

## Folder Structure

### Backend files introduced in Phase 7

```text
server/src/
  config/
    sms.ts

  jobs/
    notification.worker.ts
    outbox.worker.ts
    outbox.scheduler.ts

  queues/
    bullmq.connection.ts
    notification.queue.ts
    outbox.queue.ts
    outboxScheduler.queue.ts

  modules/
    homework/
      homework.model.ts
      homework.validation.ts
      homework.service.ts
      homework.controller.ts
      homework.routes.ts

    studyMaterials/
      studyMaterial.model.ts
      studyMaterial.validation.ts
      studyMaterial.service.ts
      studyMaterial.controller.ts
      studyMaterial.routes.ts

    notices/
      notice.model.ts
      notice.validation.ts
      notice.service.ts
      notice.controller.ts
      notice.routes.ts

    notifications/
      notification.model.ts
      notification.validation.ts
      notification.service.ts
      notification.delivery.ts
      notification.controller.ts
      notification.routes.ts

  seed/
    phase7.seed.ts

  tests/
    api/
      communication.api.test.ts
    unit/
      homework.validation.test.ts
      notice.validation.test.ts

  worker.ts
```

### Frontend files introduced in Phase 7

```text
client/src/
  components/layout/
    NotificationBell.tsx

  features/phase7/
    phase7.api.ts
    phase7.types.ts
    NotificationRealtime.tsx

  pages/
    Phase7Pages.tsx

  services/
    pushNotifications.ts

  sw.ts
```

The existing route registry, Redux API, navigation, permissions, file module, environment validation, indexes and seed pipeline were extended without changing the architecture.

---

## Installation Commands

From the repository root:

```bash
npm run install:all
```

Phase 7 adds these packages:

```text
server:
  bullmq
  web-push
  @types/web-push

client:
  workbox-precaching
```

Generate VAPID keys for web push when required:

```bash
npx web-push generate-vapid-keys
```

Do not commit private VAPID keys.

---

## Environment Variables

### Server

```env
BULLMQ_NOTIFICATION_CONCURRENCY=5
BULLMQ_OUTBOX_CONCURRENCY=5

VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=mailto:admin@example.com

SMS_DELIVERY_MODE=disabled
SMS_WEBHOOK_URL=
SMS_WEBHOOK_API_KEY=
SMS_SENDER_ID=SCHOOLERP
```

`SMS_DELIVERY_MODE` accepts:

- `disabled`
- `webhook`

When webhook delivery is enabled, the server sends:

```json
{
  "to": "+919876543210",
  "message": "Notification content",
  "senderId": "SCHOOLERP"
}
```

The configured SMS endpoint must accept a bearer token.

### Client

```env
VITE_SOCKET_PATH=/socket.io
VITE_VAPID_PUBLIC_KEY=
```

Web push remains disabled when the public key is empty.

---

## Backend Implementation

### Homework

Homework is tenant-owned and linked to:

- Organisation
- School
- Branch
- Academic year
- Standard
- Class
- Division
- Subject
- Teacher employee
- Teacher assignment
- Optional lesson plan
- Optional syllabus nodes

Supported types:

```text
homework
classwork
assignment
project
worksheet
revision_material
notes
```

Workflow:

```text
Draft → Published → Closed → Archived
```

Rules:

- Only draft homework can be edited.
- Only writable academic years allow creation and publication.
- Teacher assignment must match the subject, standard, class and division.
- Publishing creates one status record for every active student in the division.
- Parents see only Published or Closed homework.
- Parent access requires an active guardian-child mapping with `viewAcademics=true`.
- Parents cannot access another division by sending its ID.
- Private attachments use the authenticated file API.
- Files can only be added while homework is Draft.

Per-student statuses:

```text
pending
completed
late
exempted
```

Publishing creates an outbox event rather than synchronously contacting parents.

### Study Materials

Supported material types:

```text
notes
pdf
image
video_link
worksheet
revision_material
presentation
other
```

Workflow:

```text
Draft → Published → Archived
```

Rules:

- Draft records can be edited.
- At least one private attachment or external link is required before publication.
- Material may target an entire standard, a class, or one division.
- Parent access is calculated from mapped children and active enrollment.
- Parents never receive Draft material.
- Private files can only be uploaded while the record is Draft.

### Notices

Notices store separate fields for:

```text
title.en
title.hi
title.mr
content.en
content.hi
content.mr
```

If the recipient language is unavailable, the notice default language is used, followed by English.

Supported target types:

```text
organisation
school
branch
standard
class
division
selected_students
selected_parents
teachers
staff
```

Workflow:

```text
Draft/Scheduled → Approved → Queued → Sent
                    └──────────────→ Cancelled before sending
```

Before saving a targeted notice, selected standards, classes, divisions, students and guardians are validated against its tenant context.

### Recipient resolution

Recipient resolution is performed server-side.

- Standard/class/division targets resolve active student enrollments.
- Student targets resolve active guardian links.
- Branch, school and organisation targets also include guardians through child mappings.
- Teacher/staff targets resolve active employee accounts.
- Duplicate users are removed.
- Parent channel preferences are respected independently for in-app, email, SMS and web push.
- A notice is not created for a user when every requested channel is disabled or unavailable.

### Notification centre

Every user has an isolated notification inbox.

Stored delivery state includes:

- Recipient
- Language
- Source type and ID
- Notification type
- Channels
- Per-channel status
- Overall status
- Attempt count
- Read time
- Acknowledgement requirement and time
- Last delivery error

Notification statuses:

```text
queued
sent
delivered
read
acknowledged
failed
```

Users can:

- List only their own notifications
- Mark one notification read
- Mark all notifications read
- Acknowledge a notification only when acknowledgement is required
- Register or disable their own push subscription

### Transactional outbox and BullMQ

Business modules create MongoDB outbox records. A scheduled worker claims pending/failed events and places them on BullMQ.

Workers:

```text
worker.ts
  ├── notification.worker.ts
  ├── outbox.worker.ts
  └── outbox.scheduler.ts
```

The outbox worker supports current academic events such as:

- Homework published
- Student absent
- Attendance correction approved
- Lesson plan submitted/reviewed
- Substitute lecture assigned
- Syllabus behind schedule
- Missed/cancelled lecture
- Teaching-log follow-up required

Unsupported events fail visibly and are retried instead of being silently discarded.

Notification delivery is channel-idempotent: a retry does not resend a channel already marked Delivered.

### Real-time delivery

When an in-app notification is delivered, Socket.IO emits:

```text
notification:new
```

The event is sent to the authenticated user room:

```text
user:<userId>
```

Socket authentication validates the JWT, user, session and token version.

---

## Frontend Implementation

Routes:

```text
/homework
/study-materials
/notices
/notifications
```

Implemented UI:

- Homework create/list/publish/close workflow
- Parent child-homework view
- Study-material create/publish/list workflow
- Multilingual notice creation
- Notice approval and queued sending
- Notification bell with unread count
- Notification inbox
- Mark read and mark all read
- Conditional acknowledgement action
- Web push opt-in
- Real-time toast and RTK Query cache invalidation
- Responsive desktop and mobile navigation
- Permission-protected screens

The service worker is built with Vite PWA Inject Manifest and Workbox precaching.

---

## Database Models and Indexes

### `homeworks`

Important indexes:

```text
branchId + academicYearId + divisionId + assignedDate + status
branchId + academicYearId + teacherEmployeeId + status + dueDate
branchId + academicYearId + subjectId + classId + divisionId + status
```

### `homeworkstudentstatuses`

Unique:

```text
homeworkId + studentId
```

Reporting:

```text
branchId + academicYearId + studentId + status + updatedAt
```

### `studymaterials`

```text
branchId + academicYearId + standardId + classId + divisionId + subjectId + status
branchId + teacherEmployeeId + createdAt
```

### `notices`

```text
organisationId + schoolId + branchId + status + scheduledAt
branchId + academicYearId + noticeType + createdAt
```

### `notifications`

Idempotency unique index:

```text
userId + sourceType + sourceId + notificationType
```

Inbox index:

```text
userId + status + createdAt
```

### `pushsubscriptions`

Unique:

```text
userId + endpoint
```

### `outboxevents`

Workers query by:

```text
status + availableAt + createdAt
```

---

## APIs

All endpoints use `/api/v1`.

### Homework

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/homework` | `homework.view` |
| GET | `/homework/student/:studentId` | `homework.view` |
| POST | `/homework` | `homework.create` |
| GET | `/homework/:id` | `homework.view` |
| PATCH | `/homework/:id` | `homework.update` |
| POST | `/homework/:id/publish` | `homework.publish` |
| POST | `/homework/:id/close` | `homework.publish` |
| GET | `/homework/:id/statuses` | `homework.view` |
| PUT | `/homework/:id/statuses` | `homework.status.manage` |
| DELETE | `/homework/:id` | `homework.manage` |

Create example:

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
  "teacherAssignmentId": "66a200000000000000000005",
  "type": "homework",
  "title": "Rational Numbers Practice",
  "instructions": "Complete questions 1 to 10.",
  "assignedDate": "2026-08-04T00:00:00.000Z",
  "dueDate": "2026-08-07T18:30:00.000Z",
  "submissionRequired": true,
  "notifyParents": true
}
```

### Study materials

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/study-materials` | `studyMaterial.view` |
| POST | `/study-materials` | `studyMaterial.create` |
| GET | `/study-materials/:id` | `studyMaterial.view` |
| PATCH | `/study-materials/:id` | `studyMaterial.update` |
| POST | `/study-materials/:id/publish` | `studyMaterial.publish` |
| DELETE | `/study-materials/:id` | `studyMaterial.manage` |

### Notices

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/notices` | `notification.view` |
| POST | `/notices` | `notification.create` |
| GET | `/notices/:id` | `notification.view` |
| PATCH | `/notices/:id` | `notification.create` |
| POST | `/notices/:id/approve` | `notification.approve` |
| POST | `/notices/:id/send` | `notification.send` |
| POST | `/notices/:id/cancel` | `notification.send` |

### Personal notifications

| Method | Endpoint | Access |
|---|---|---|
| GET | `/notifications` | Authenticated user, own inbox |
| POST | `/notifications/read-all` | Authenticated user, own inbox |
| POST | `/notifications/:id/read` | Owner only |
| POST | `/notifications/:id/acknowledge` | Owner only; acknowledgement required |
| POST | `/notifications/push-subscriptions` | Owner only |
| DELETE | `/notifications/push-subscriptions` | Owner only |

### Error responses

Examples:

```text
403 No permitted module access
404 Resource outside authorised child/tenant scope
409 Invalid workflow state
422 Invalid target, assignment, date or publish requirement
429 Rate limit exceeded
```

All responses retain the standard `success`, `message`, `data`, `meta` and `requestId` contract.

---

## Postman Testing

Import:

```text
postman/School-ERP-Phase-7.postman_collection.json
postman/School-ERP-Phase-7-Local.postman_environment.json
```

Recommended order:

1. Teacher login
2. Principal login
3. Parent request OTP
4. Parent verify OTP
5. Create and publish homework
6. Load mapped child homework as parent
7. Create and publish study material
8. Load study material as parent
9. Create multilingual notice
10. Approve notice
11. Queue notice
12. Keep the worker running
13. Load parent notifications
14. Mark read or acknowledge

Notice delivery requires the worker process.

---

## Run Instructions

### Docker

```bash
docker compose up --build -d
docker compose exec server npm run seed
docker compose exec server npm run indexes
```

Services:

```text
Frontend: http://localhost:5173
API:      http://localhost:8000/api/v1
Health:   http://localhost:8000/api/v1/health
Worker:   school-erp-worker container
```

Logs:

```bash
docker compose logs -f server
docker compose logs -f worker
docker compose logs -f client
```

### Local server/client with Docker data services

```bash
docker compose up -d mongo mongo-init redis
npm run install:all
npm run seed
npm run dev
```

Run worker in another terminal:

```bash
npm run worker --prefix server
```

### Validation

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

Integration tests:

```powershell
$env:RUN_INTEGRATION_TESTS="true"
npm run test --prefix server
```

---

## Verification Checklist

- [ ] Teacher can create homework only for assigned academic scope
- [ ] Draft homework can be edited and receive private files
- [ ] Publishing creates every active student status exactly once
- [ ] Parent sees only mapped-child Published/Closed homework
- [ ] Parent cannot download another division's attachments
- [ ] Study material requires a file or external link before publishing
- [ ] Parent sees only published material matching a mapped child enrollment
- [ ] Notice target IDs are tenant validated
- [ ] Principal can approve and queue a notice
- [ ] Worker resolves recipient language and preferences
- [ ] English, Hindi and Marathi notice fallback works
- [ ] In-app notification appears in personal inbox
- [ ] Socket.IO emits only to the recipient user room
- [ ] Web push opt-in creates a user-owned subscription
- [ ] Acknowledgement button appears only when required
- [ ] Retry does not resend an already delivered channel
- [ ] Unsupported outbox events remain visible as failed
- [ ] Cross-branch and unmapped-child requests fail
- [ ] Worker and server start through Docker Compose
- [ ] No library management module exists

---

## Git Commit

```bash
git add .
git commit -m "feat: complete phase 7 homework and communication"
```
