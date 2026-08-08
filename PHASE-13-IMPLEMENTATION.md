# Phase 13: UAT, Observability and Launch Stabilisation

Phase 13 is an extension beyond the original Phase 0–12 roadmap. It does not introduce a React Native application or a new school-business module. It converts the completed ERP into a controlled, measurable and repeatable release process.

## Objectives

- Production-like staging deployment
- Drain-aware readiness and release metadata
- Prometheus-compatible API metrics
- Grafana provisioning and alert rules
- Automated API smoke tests
- Playwright desktop/mobile UAT
- k6 load smoke and read-heavy scenarios
- Consolidated release quality gate
- UAT plan and business sign-off criteria
- SLOs and error-budget guidance
- Incident and rollback runbooks
- Backup/restore rehearsal procedure

## New Folder Structure

```text
school-management-erp/
  e2e/
    playwright.config.ts
    tests/
      helpers.ts
      auth.spec.ts
      operations.spec.ts
      role-access.spec.ts

  tests/
    load/
      k6-smoke.js
      k6-read-heavy.js

  observability/
    prometheus/
      prometheus.yml
      alerts.yml
      metrics-token.example
    grafana/
      provisioning/
      dashboards/

  docs/
    runbooks/
      API-OUTAGE.md
      MONGODB-DEGRADED.md
      REDIS-QUEUE-BACKLOG.md
      AUTH-COOKIE-FAILURE.md
      ROLLBACK.md
      BACKUP-RESTORE-DRILL.md

  server/src/
    observability/
      lifecycle.ts
      metrics.ts
    modules/operations/
      operations.controller.ts
      operations.middleware.ts
      operations.routes.ts
      operations.service.ts
      operations.types.ts

  scripts/
    smoke.mjs

  docker-compose.staging.yml
  docker-compose.observability.yml
  .env.staging.example
  UAT-PLAN.md
  SLO.md
  OPERATIONS.md
  RELEASE-CHECKLIST.md
```

## Environment Variables

```text
RELEASE_CHANNEL=development|staging|production
RELEASE_SHA=<immutable-commit-sha>
RELEASE_BUILD_TIME=<ISO-8601-time>
METRICS_ENABLED=true
METRICS_TOKEN=<random-minimum-24-character-secret>
```

`METRICS_TOKEN` is server-only and must never use the `VITE_` prefix.

## Operational APIs

### Release metadata

```text
GET /api/v1/operations/release
Permission: Public
```

Returns only safe release information:

```json
{
  "success": true,
  "message": "Release information retrieved",
  "data": {
    "application": "School Management ERP API",
    "version": "1.1.0",
    "environment": "production",
    "channel": "production",
    "commitSha": "immutable-sha",
    "buildTime": "2026-08-05T07:00:00.000Z",
    "nodeVersion": "v22.x"
  },
  "meta": {},
  "requestId": "request-id"
}
```

### Drain-aware readiness

```text
GET /api/v1/operations/readiness
Permission: Public
```

The endpoint returns HTTP 200 only when:

- Application lifecycle is `ready`
- MongoDB is connected
- Redis is connected

During shutdown, lifecycle changes to `draining` before the HTTP server stops accepting new traffic.

### Prometheus metrics

```text
GET /api/v1/operations/metrics
Authentication: Bearer METRICS_TOKEN or X-Metrics-Token
```

Metrics include:

- HTTP request count by method, normalised route and status
- Request duration histogram
- In-flight requests
- Process uptime
- Resident memory
- Heap usage
- Application readiness gauge

Resource IDs are normalised in route labels to avoid high-cardinality metric series.

## Installation Commands

```bash
npm run install:all
npm run e2e:install
```

Install k6 separately for load tests.

## Local Verification

```bash
docker compose up --build -d
docker compose exec server npm run seed
npm run smoke
npm run e2e
```

## Observability

Create the local metrics secret file:

```bash
cp observability/prometheus/metrics-token.example observability/prometheus/metrics-token
```

Replace the value with the same `METRICS_TOKEN` configured for the API.

```bash
export GRAFANA_ADMIN_PASSWORD='replace-this-password'
docker compose -f docker-compose.observability.yml up -d
```

- Prometheus: `http://localhost:9090`
- Grafana: `http://localhost:3001`

## Staging Deployment

```bash
cp .env.staging.example .env.staging
# Replace every placeholder.
docker compose --env-file .env.staging -f docker-compose.staging.yml build
docker compose --env-file .env.staging -f docker-compose.staging.yml up -d
```

Staging runs the production Node build and production security checks while using isolated non-production services.

## Automated Testing

### Source and API

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

### Smoke

```bash
npm run smoke
```

### Browser UAT

```bash
npm run e2e
```

Projects:

- Chromium desktop
- Chromium mobile

### Load smoke

```bash
K6_API_BASE_URL=http://localhost:8000/api/v1 npm run load:smoke
```

Default thresholds:

- Error rate below 1%
- p95 below 500 ms for readiness smoke
- p99 below 1.2 seconds

## Postman Testing Order

1. Health liveness
2. Operations readiness
3. Release metadata
4. Metrics without token must return 401
5. Metrics with token must return Prometheus text
6. Staff login
7. Principal dashboard smoke

## Verification Checklist

- [ ] Release metadata matches deployed images
- [ ] Readiness changes from starting to ready
- [ ] Readiness changes to draining during graceful shutdown
- [ ] Metrics endpoint rejects missing/invalid token
- [ ] Prometheus scrapes successfully
- [ ] Grafana dashboard loads
- [ ] API smoke script passes
- [ ] Playwright desktop and mobile tests pass
- [ ] k6 thresholds pass in staging
- [ ] Critical UAT journeys are signed
- [ ] Backup/restore drill is recorded
- [ ] Rollback rehearsal succeeds
- [ ] No P0 or P1 defects remain

## Git Commit

```text
feat: add phase 13 UAT observability and launch stabilisation
```
