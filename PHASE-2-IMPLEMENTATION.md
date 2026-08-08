# Phase 2: Authentication and Permissions

## Objectives

Phase 2 extends the Phase 1 modular-monolith repository with production-oriented identity and access foundations:

- Staff email/password authentication
- Super Admin email/password authentication
- Parent mobile-number OTP authentication
- JWT access tokens
- Opaque refresh tokens stored in HTTP-only cookies
- Refresh-token hashing, rotation, concurrency grace window, and reuse detection
- Forgot password, reset password, and authenticated password change
- Temporary-password and first-login password-change enforcement
- Failed-login tracking and timed account lock
- Active device/session management
- Logout, individual session revocation, and logout from all devices
- User, role, permission, and scoped role-assignment modules
- Role-based and scope-based access enforcement
- Permission-aware frontend navigation and route protection
- Local development seeds and critical authentication tests

The Phase 1 architecture remains unchanged: one TypeScript Express modular monolith, one React client, MongoDB, Redis, and Docker Compose.

## Folder Structure

### Backend files introduced or expanded

```text
server/src/
  config/
    cookies.ts
    env.ts
    mailer.ts
    otpDelivery.ts
    socket.ts

  constants/
    auth.constants.ts

  enums/
    auth.enums.ts
    permission.enums.ts

  middlewares/
    authentication.middleware.ts
    permission.middleware.ts
    rateLimit.middleware.ts
    trustedOrigin.middleware.ts
    validation.middleware.ts

  modules/
    audit/
      audit.model.ts
      audit.service.ts

    auth/
      auth.controller.ts
      auth.routes.ts
      auth.service.ts
      auth.validation.ts
      otp.model.ts
      password.service.ts
      passwordReset.model.ts
      token.service.ts

    permissions/
      accessPolicy.service.ts
      permission.constants.ts
      permission.controller.ts
      permission.model.ts
      permission.routes.ts
      permission.service.ts
      permissionScope.ts

    roles/
      role.controller.ts
      role.model.ts
      role.routes.ts
      role.service.ts
      role.validation.ts
      userRoleAssignment.model.ts

    sessions/
      session.controller.ts
      session.model.ts
      session.repository.ts
      session.routes.ts
      session.types.ts

    users/
      user.controller.ts
      user.mapper.ts
      user.model.ts
      user.repository.ts
      user.routes.ts
      user.service.ts
      user.types.ts
      user.validation.ts

  seed/
    development.seed.ts
    permissions.seed.ts
    roles.seed.ts
    seed.constants.ts
    seed.ts

  tests/
    api/auth.api.test.ts
    unit/password.service.test.ts
    unit/permissionScope.test.ts
    unit/token.service.test.ts

  types/
    auth.types.ts
    express.d.ts

  utils/
    normalization.ts
    security.ts
```

### Frontend files introduced or expanded

```text
client/src/
  app/
    router.tsx
    store.ts

  components/
    layout/
      Header.tsx
      navigation.ts
    permissions/
      Can.tsx

  features/
    access/
      access.api.ts
    auth/
      AuthInitializer.tsx
      auth.api.ts
      auth.listener.ts
      auth.slice.ts
      auth.storage.ts

  hooks/
    useAppDispatch.ts
    useAppSelector.ts
    usePermission.ts

  layouts/
    AuthenticatedLayout.tsx

  pages/
    AccessControlPage.tsx
    ChangePasswordPage.tsx
    ForbiddenPage.tsx
    ForgotPasswordPage.tsx
    LoginPage.tsx
    ResetPasswordPage.tsx
    SessionsPage.tsx
    UsersPage.tsx

  routes/
    PermissionRoute.tsx
    ProtectedRoute.tsx

  services/
    baseApi.ts
    socket.ts

  types/
    auth.types.ts

  utils/
    apiError.ts
```

## Installation Commands

From the repository root:

```bash
npm run install:all
```

Docker users can build and install dependencies inside the containers:

```bash
docker compose up --build -d
```

## Environment Variables

Copy the examples:

### Windows PowerShell

```powershell
Copy-Item server/.env.example server/.env
Copy-Item client/.env.example client/.env
```

### macOS/Linux/Git Bash

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Important Phase 2 server variables:

```text
ACCESS_TOKEN_SECRET
ACCESS_TOKEN_EXPIRES_SECONDS
REFRESH_TOKEN_PEPPER
REFRESH_TOKEN_EXPIRES_DAYS
PASSWORD_RESET_PEPPER
PASSWORD_RESET_EXPIRES_MINUTES
OTP_PEPPER
OTP_EXPIRES_MINUTES
OTP_RESEND_COOLDOWN_SECONDS
OTP_MAX_ATTEMPTS
OTP_DELIVERY_MODE
OTP_WEBHOOK_URL
OTP_WEBHOOK_API_KEY
OTP_SENDER_ID
BCRYPT_ROUNDS
MAX_LOGIN_ATTEMPTS
ACCOUNT_LOCK_MINUTES
COOKIE_DOMAIN
COOKIE_SECURE
COOKIE_SAME_SITE
STAFF_REFRESH_COOKIE_NAME
PARENT_REFRESH_COOKIE_NAME
SUPER_ADMIN_REFRESH_COOKIE_NAME
MAIL_MODE
SMTP_HOST
SMTP_PORT
SMTP_SECURE
SMTP_USER
SMTP_PASSWORD
ENABLE_DEV_SEED
DEV_EXPOSE_AUTH_SECRETS
DEV_PARENT_OTP
```

Production validation rejects:

- Console-only email delivery
- Console-only OTP delivery
- `SameSite=None` without secure cookies
- Exposed development authentication secrets
- Missing SMTP configuration when SMTP mode is enabled
- Missing webhook configuration when OTP webhook mode is enabled

## Backend Implementation

### Authentication flow

1. A staff member or Super Admin submits an identifier and password.
2. A parent requests an OTP using the registered mobile number.
3. The server validates account state and credentials.
4. The server creates a MongoDB session document.
5. A short-lived JWT access token is returned in the response body.
6. An opaque refresh token is written to an account-specific HTTP-only cookie.
7. Only the refresh-token HMAC is stored in MongoDB.
8. Each refresh rotates the token and preserves a brief concurrency grace hash.
9. Reuse outside that grace window revokes the complete token family.

### Access-token validation

Protected requests validate:

- HS256 signature
- Issuer and audience
- Token expiry
- Active user
- User token version
- Active, non-expired session
- Account type

### OTP delivery

Development can use console delivery and expose the configured local OTP only when explicitly enabled.

Production uses the generic OTP webhook adapter:

```json
{
  "to": "+919876543210",
  "senderId": "SCHOOLERP",
  "template": "parent_login_otp",
  "variables": {
    "otp": "123456",
    "expiresInMinutes": 5
  }
}
```

The adapter sends an authenticated POST request to `OTP_WEBHOOK_URL`. A school can connect this contract to its selected SMS gateway without changing authentication business logic.

### Permission evaluation

A request is allowed only when:

```text
active user
AND active session
AND permission code granted by a role
AND active user-role assignment
AND assignment date range valid
AND requested tenant/resource matches the grant scope
```

Supported scopes:

```text
own
assigned_students
assigned_division
assigned_classes
assigned_standards
complete_branch
complete_school
all_branches
platform
```

Assigned-resource scopes fail closed when the request does not identify the required student, division, class, or standard.

### Tenant safety

- Role assignments contain organisation, school, branch, academic-year, and optional academic-resource scopes.
- Custom roles cannot be silently moved into another tenant during update.
- A role cannot be assigned to a user from an incompatible account type or tenant.
- Resource-level access failures return a not-found response where revealing existence would be unsafe.
- Controllers do not rely on an ID alone to authorise access.

## Frontend Implementation

- The access token remains only in Redux memory.
- The selected account type is persisted only to bootstrap cookie-based refresh after reload.
- RTK Query uses a mutex so concurrent `401` responses produce one refresh request.
- The original request is retried once after a successful refresh.
- Public authentication requests do not trigger recursive refresh attempts.
- Protected routes wait for authentication bootstrap.
- Users with a temporary password are redirected to the password-change page.
- Navigation and routes are filtered using effective permission codes.
- Socket.IO receives the current access token and disconnects on logout.

## Database Models and Indexes

### `users`

Stores identity, account type, tenant references, status, lock state, token version, and password hash where applicable.

Important indexes:

- Scoped unique normalised email
- Scoped unique normalised mobile number
- Tenant/status listing indexes
- Soft-deletion-aware partial indexes

Sensitive fields use `select: false`.

### `sessions`

Stores one refreshable device/browser session.

Important fields:

- User and account type
- Token family ID
- Current and previous refresh-token hashes
- Previous-token grace expiry
- Device, IP, and user agent
- Expiry and revocation information

Indexes:

- TTL expiry index
- User/activity index
- Token-family index

### `otpchallenges`

Stores hashed OTP challenges, attempts, purpose, expiry, and consumption state. Expired challenges are removed by TTL.

### `passwordresettokens`

Stores hashed reset tokens, requester metadata, expiry, and one-time usage state. Expired tokens are removed by TTL.

### `permissiondefinitions`

Stores immutable system permission definitions and allowed scopes. Permission code is unique.

### `roles`

Stores system or tenant-defined roles and their permission grants. Role code is unique inside its tenant scope.

### `userroleassignments`

Maps a user to a role and effective resource scope, including optional validity dates and assigned standards, classes, divisions, and students.

### `auditlogs`

Stores append-only audit records for login, password, user-status, role, and session-sensitive actions. No update or delete API is exposed.

## APIs

All endpoints use `/api/v1`.

### Authentication

| Method | Endpoint | Access | Request body |
|---|---|---|---|
| POST | `/auth/staff/login` | Public/rate-limited | `{ "identifier": "...", "password": "..." }` |
| POST | `/auth/super-admin/login` | Public/rate-limited | Same as staff login |
| POST | `/auth/parents/request-otp` | Public/rate-limited | `{ "mobileNumber": "+91..." }` |
| POST | `/auth/parents/verify-otp` | Public/rate-limited | `{ "challengeId": "...", "otp": "123456" }` |
| POST | `/auth/staff/refresh` | Staff refresh cookie | None |
| POST | `/auth/super-admin/refresh` | Super Admin refresh cookie | None |
| POST | `/auth/parents/refresh` | Parent refresh cookie | None |
| POST | `/auth/staff/logout` | Staff refresh cookie | None |
| POST | `/auth/super-admin/logout` | Super Admin refresh cookie | None |
| POST | `/auth/parents/logout` | Parent refresh cookie | None |
| POST | `/auth/staff/forgot-password` | Public/rate-limited | `{ "identifier": "..." }` |
| POST | `/auth/super-admin/forgot-password` | Public/rate-limited | Same as staff |
| POST | `/auth/staff/reset-password` | Public/rate-limited | `{ "token": "...", "newPassword": "..." }` |
| POST | `/auth/super-admin/reset-password` | Public/rate-limited | Same as staff |
| GET | `/auth/me` | Authenticated | None |
| POST | `/auth/change-password` | Authenticated | `{ "currentPassword": "...", "newPassword": "..." }` |
| POST | `/auth/logout-all` | Authenticated | None |

### Sessions

| Method | Endpoint | Access |
|---|---|---|
| GET | `/sessions` | Current authenticated user |
| DELETE | `/sessions/:sessionId` | Session owner; current session must use logout |

### Permissions and roles

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/permissions/me` | Authenticated |
| GET | `/permissions` | `permission.view` |
| GET | `/roles` | `role.view` |
| POST | `/roles` | `role.manage` plus matching tenant scope |
| PATCH | `/roles/:roleId` | `role.manage` plus matching tenant scope |
| POST | `/roles/assignments` | `role.assign` plus matching target scope |
| GET | `/roles/assignments/user/:userId` | `role.view` plus matching target scope |
| DELETE | `/roles/assignments/:assignmentId` | `role.assign` plus matching target scope |

### Users

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/users` | `user.view` |
| POST | `/users/staff` | `user.create` plus matching tenant scope |
| GET | `/users/:userId` | `user.view` plus matching resource scope |
| PATCH | `/users/:userId/status` | `user.status.manage` plus matching resource scope |

### Standard success response

```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": {},
  "meta": {},
  "requestId": "request-id"
}
```

### Standard error response

```json
{
  "success": false,
  "message": "Readable error message",
  "errors": [],
  "requestId": "request-id"
}
```

## Postman Testing

Import:

```text
postman/School-ERP-Phase-2.postman_collection.json
postman/School-ERP-Phase-2-Local.postman_environment.json
```

Recommended order:

1. Health readiness
2. Principal login
3. Current authenticated user
4. Permission grants
5. Active sessions
6. Refresh-token rotation
7. User listing
8. Permission definitions
9. Role listing
10. Teacher login and denied role access
11. Parent OTP request
12. Parent OTP verification
13. Password-change validation
14. Logout or logout-all

Postman retains refresh cookies in its cookie jar and stores access tokens through test scripts.

## Run Instructions

### Docker

```bash
docker compose up --build -d
docker compose exec server npm run seed
```

Open:

```text
Frontend: http://localhost:5173
API: http://localhost:8000/api/v1
Readiness: http://localhost:8000/api/v1/health
```

### Local client and server with Docker databases

```bash
docker compose up -d mongo mongo-init redis
npm run install:all
npm run seed
npm run dev
```

### Validation commands

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

Integration tests require MongoDB and Redis:

```bash
RUN_INTEGRATION_TESTS=true npm run test --prefix server
```

PowerShell:

```powershell
$env:RUN_INTEGRATION_TESTS="true"
npm run test --prefix server
```

## Local Seed Accounts

Created only when `ENABLE_DEV_SEED=true` outside production:

| Account | Login | Credential |
|---|---|---|
| Super Admin | `superadmin@schoolerp.local` | `SuperAdmin@123` |
| Principal | `principal@schoolerp.local` | `Principal@123` |
| Subject Teacher | `teacher@schoolerp.local` | `Teacher@123` |
| Accountant | `accountant@schoolerp.local` | `Accountant@123` |
| Parent | `+919876543210` | OTP `123456` |

Never enable `DEV_EXPOSE_AUTH_SECRETS` in production.

## Verification Checklist

- [ ] Docker services become healthy
- [ ] Seed command creates permission definitions, 14 roles, and local accounts
- [ ] Staff login returns an access token and refresh cookie
- [ ] Super Admin uses the separate authentication route and cookie
- [ ] Parent can request and verify the development OTP
- [ ] Production OTP mode posts to the configured provider webhook
- [ ] Refresh rotates the HTTP-only cookie
- [ ] Refresh-token reuse revokes the token family
- [ ] `/auth/me` returns the current user and effective access
- [ ] Weak passwords are rejected
- [ ] Repeated failed passwords lock the account temporarily
- [ ] Forgot/reset password invalidates prior sessions
- [ ] First-login users are forced to update the temporary password
- [ ] Active sessions can be listed
- [ ] A non-current session can be revoked
- [ ] Logout-all revokes all sessions
- [ ] Teacher cannot open role administration
- [ ] Principal can list branch users
- [ ] Parent sees only parent-permitted navigation
- [ ] Assigned-resource permissions fail closed without a resource ID
- [ ] Cross-tenant role assignment is rejected
- [ ] Unit tests pass
- [ ] Opt-in API integration tests pass

## Git Commit

```text
feat: add phase 2 authentication sessions and scoped RBAC
```
