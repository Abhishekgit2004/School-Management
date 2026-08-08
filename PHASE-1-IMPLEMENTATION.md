# Phase 1: Project Foundation

## Objectives

This phase delivers the complete runnable foundation for the School Management ERP:

- One root repository with separate `client` and `server` applications
- TypeScript on frontend and backend
- Express API with versioned routes
- MongoDB connection using a development replica set
- Redis connection
- Socket.IO foundation
- Zod environment validation
- CORS, Helmet, cookies, compression and API rate limiting
- Pino structured logs
- Request ID middleware
- Centralised API responses and error handling
- Liveness and readiness routes
- React, Vite, Redux Toolkit and RTK Query
- React Router role-ready layouts
- Tailwind CSS
- English, Hindi and Marathi i18next setup
- Responsive desktop and mobile navigation
- PWA-ready manifest and service worker
- Docker and Docker Compose setup
- Postman collection

Authentication and business modules are intentionally deferred to later phases.

## Folder Structure

```text
school-management-erp-phase1/
  .editorconfig
  .gitignore
  .prettierignore
  .prettierrc.json
  README.md
  client/.dockerignore
  client/.env.example
  client/Dockerfile
  client/eslint.config.js
  client/index.html
  client/nginx.conf
  client/package.json
  client/public/school-icon.svg
  client/src/app/providers.tsx
  client/src/app/router.tsx
  client/src/app/store.ts
  client/src/assets/images/.gitkeep
  client/src/assets/logos/.gitkeep
  client/src/components/charts/.gitkeep
  client/src/components/common/LanguageSwitcher.tsx
  client/src/components/feedback/.gitkeep
  client/src/components/forms/.gitkeep
  client/src/components/layout/AppShell.tsx
  client/src/components/layout/Header.tsx
  client/src/components/layout/MobileDrawer.tsx
  client/src/components/layout/Sidebar.tsx
  client/src/components/layout/navigation.ts
  client/src/components/tables/.gitkeep
  client/src/config/env.ts
  client/src/features/dashboard/components/FoundationCard.tsx
  client/src/features/dashboard/components/ServiceStatusCard.tsx
  client/src/hooks/.gitkeep
  client/src/i18n/index.ts
  client/src/layouts/HeadOfficeLayout.tsx
  client/src/layouts/ParentLayout.tsx
  client/src/layouts/SchoolStaffLayout.tsx
  client/src/layouts/SuperAdminLayout.tsx
  client/src/layouts/TeacherLayout.tsx
  client/src/locales/en/common.json
  client/src/locales/hi/common.json
  client/src/locales/mr/common.json
  client/src/main.tsx
  client/src/pages/DashboardPage.tsx
  client/src/pages/NotFoundPage.tsx
  client/src/pages/PlaceholderPage.tsx
  client/src/pages/SystemStatusPage.tsx
  client/src/routes/.gitkeep
  client/src/services/baseApi.ts
  client/src/services/health.api.ts
  client/src/services/socket.ts
  client/src/styles/index.css
  client/src/types/api.types.ts
  client/src/types/health.types.ts
  client/src/utils/.gitkeep
  client/src/validation/.gitkeep
  client/src/vite-env.d.ts
  client/tsconfig.app.json
  client/tsconfig.json
  client/tsconfig.node.json
  client/vite.config.ts
  docker-compose.yml
  package.json
  postman/School-ERP-Local.postman_environment.json
  postman/School-ERP-Phase-1.postman_collection.json
  scripts/mongo-init.js
  server/.dockerignore
  server/.env.example
  server/Dockerfile
  server/eslint.config.js
  server/package.json
  server/src/app.ts
  server/src/config/cookies.ts
  server/src/config/cors.ts
  server/src/config/database.ts
  server/src/config/env.ts
  server/src/config/logger.ts
  server/src/config/redis.ts
  server/src/config/socket.ts
  server/src/constants/.gitkeep
  server/src/enums/.gitkeep
  server/src/jobs/.gitkeep
  server/src/middlewares/error.middleware.ts
  server/src/middlewares/httpLogger.middleware.ts
  server/src/middlewares/notFound.middleware.ts
  server/src/middlewares/rateLimit.middleware.ts
  server/src/middlewares/requestId.middleware.ts
  server/src/modules/health/health.controller.ts
  server/src/modules/health/health.routes.ts
  server/src/modules/health/health.service.ts
  server/src/modules/health/health.types.ts
  server/src/queues/.gitkeep
  server/src/routes/index.ts
  server/src/routes/v1.routes.ts
  server/src/scripts/.gitkeep
  server/src/seed/.gitkeep
  server/src/server.ts
  server/src/templates/certificates/.gitkeep
  server/src/templates/emails/.gitkeep
  server/src/templates/receipts/.gitkeep
  server/src/templates/reportCards/.gitkeep
  server/src/tests/api/.gitkeep
  server/src/tests/fixtures/.gitkeep
  server/src/tests/helpers/.gitkeep
  server/src/tests/integration/.gitkeep
  server/src/tests/unit/.gitkeep
  server/src/types/api.types.ts
  server/src/types/express.d.ts
  server/src/utils/apiError.ts
  server/src/utils/apiResponse.ts
  server/src/utils/asyncHandler.ts
  server/tsconfig.json
```

## Installation Commands

### Docker-first development

```bash
cd school-management-erp-phase1
docker compose up --build
```

### Local Node.js development

```bash
docker compose up mongo mongo-init redis
npm run install:all
npm run dev
```

### Validation commands

```bash
npm run typecheck
npm run lint
npm run build
npm run format:check
```

## Environment Variables

### Server

Copy `server/.env.example` to `server/.env`.

Required infrastructure variables:

```text
MONGODB_URI
MONGODB_DATABASE_NAME
REDIS_URL
CORS_ALLOWED_ORIGINS
```

The complete validated list is available in `server/.env.example` and `server/src/config/env.ts`.

### Client

Copy `client/.env.example` to `client/.env`.

```text
VITE_APP_NAME
VITE_API_BASE_URL
VITE_SOCKET_URL
VITE_DEFAULT_LANGUAGE
VITE_SUPPORTED_LANGUAGES
VITE_ENABLE_PWA
```

## Backend Implementation

The backend source is under `server/src`.

Main entry points:

```text
server/src/app.ts
server/src/server.ts
```

Infrastructure configuration:

```text
server/src/config/env.ts
server/src/config/database.ts
server/src/config/redis.ts
server/src/config/cors.ts
server/src/config/cookies.ts
server/src/config/logger.ts
server/src/config/socket.ts
```

Cross-cutting middleware:

```text
server/src/middlewares/requestId.middleware.ts
server/src/middlewares/httpLogger.middleware.ts
server/src/middlewares/rateLimit.middleware.ts
server/src/middlewares/notFound.middleware.ts
server/src/middlewares/error.middleware.ts
```

Health module:

```text
server/src/modules/health/health.types.ts
server/src/modules/health/health.service.ts
server/src/modules/health/health.controller.ts
server/src/modules/health/health.routes.ts
```

Every listed file contains complete code and is included in the repository.

## Frontend Implementation

The frontend source is under `client/src`.

Main foundation files:

```text
client/src/main.tsx
client/src/app/store.ts
client/src/app/router.tsx
client/src/app/providers.tsx
client/src/config/env.ts
client/src/services/baseApi.ts
client/src/services/health.api.ts
client/src/services/socket.ts
client/src/i18n/index.ts
```

Role-ready layouts:

```text
client/src/layouts/SuperAdminLayout.tsx
client/src/layouts/HeadOfficeLayout.tsx
client/src/layouts/SchoolStaffLayout.tsx
client/src/layouts/TeacherLayout.tsx
client/src/layouts/ParentLayout.tsx
```

Translations:

```text
client/src/locales/en/common.json
client/src/locales/hi/common.json
client/src/locales/mr/common.json
```

The current UI includes a responsive dashboard and a live system-status page backed by RTK Query.

## Database Models

Phase 1 does not introduce business collections.

MongoDB is connected and configured for future transactions through a single-node development replica set. Business models, indexes and tenant fields begin in Phase 2 and Phase 3.

## APIs

### GET `/health`

- Purpose: Process liveness
- Permission: Public
- Request body: None
- Success: `200 OK`
- Errors: Standard `500` response if an unexpected server error occurs

### GET `/api/v1/health`

- Purpose: API, MongoDB and Redis readiness
- Permission: Public
- Request body: None
- Success: `200 OK` when all dependencies are connected
- Degraded: `503 Service Unavailable` when MongoDB or Redis is unavailable

### GET `/api/v1/health/live`

- Purpose: Versioned liveness
- Permission: Public
- Request body: None
- Success: `200 OK`

### GET `/api/v1/health/ready`

- Purpose: Explicit readiness
- Permission: Public
- Request body: None
- Success: `200 OK`
- Degraded: `503 Service Unavailable`

### Error response example

```json
{
  "success": false,
  "message": "Route not found: GET /api/v1/unknown-route",
  "errors": [
    {
      "code": "ROUTE_NOT_FOUND",
      "message": "The requested route does not exist"
    }
  ],
  "requestId": "generated-request-id"
}
```

## Postman Testing

Import:

```text
postman/School-ERP-Phase-1.postman_collection.json
postman/School-ERP-Local.postman_environment.json
```

Testing order:

1. Start Docker Compose.
2. Select `School ERP Local` in Postman.
3. Run `Root liveness`.
4. Run `API readiness`.
5. Run explicit readiness and liveness requests.
6. Run `Unknown route returns consistent error`.
7. Confirm every response includes `requestId`.

## Run Instructions

```bash
docker compose up --build
```

Then open:

```text
Frontend:       http://localhost:5173
Liveness:       http://localhost:8000/health
API readiness:  http://localhost:8000/api/v1/health
```

## Verification Checklist

- [ ] Root contains only one Git repository
- [ ] `docker compose up --build` starts all five services
- [ ] MongoDB replica set initializes successfully
- [ ] Redis health check passes
- [ ] Server starts on port 8000
- [ ] Client starts on port 5173
- [ ] `/health` returns 200
- [ ] `/api/v1/health` reports MongoDB and Redis as connected
- [ ] Unknown routes return the standard error shape
- [ ] Every API response includes `requestId`
- [ ] English, Hindi and Marathi can be selected
- [ ] Mobile drawer works at small screen sizes
- [ ] RTK Query refreshes the system status
- [ ] PWA manifest is generated during the client build
- [ ] `npm run typecheck` passes after dependencies are installed
- [ ] `npm run lint` passes after dependencies are installed
- [ ] `npm run build` completes after dependencies are installed

## Git Commit

```text
feat: complete phase 1 school ERP project foundation
```
