# School Management ERP — Phase 13

A production-oriented MERN School Management ERP using a modular-monolith backend, role/scope access control, parent-first access, multilingual communication and complete school operations.

Phase 13 extends the completed Phase 0–12 roadmap with:

- Production-like staging
- Release metadata and drain-aware readiness
- Protected Prometheus-compatible metrics
- Grafana dashboard and alert provisioning
- Playwright desktop/mobile UAT
- API smoke testing
- k6 load testing
- UAT sign-off plan
- SLOs and release gates
- Incident, rollback and restore runbooks

## Start locally

```bash
docker compose up --build -d
docker compose exec server npm run seed
docker compose exec server npm run indexes
npm run smoke
```

Open:

```text
Frontend: http://localhost:5173
API: http://localhost:8000/api/v1
Readiness: http://localhost:8000/api/v1/operations/readiness
Release: http://localhost:8000/api/v1/operations/release
```

## Quality gate

```bash
npm run install:all
npm run typecheck
npm run lint
npm run test
npm run build
npm run e2e:install
npm run e2e
```

## Key documentation

- `PHASE-13-IMPLEMENTATION.md`
- `UAT-PLAN.md`
- `RELEASE-CHECKLIST.md`
- `SLO.md`
- `OPERATIONS.md`
- `DEPLOYMENT.md`
- `SECURITY-REVIEW.md`
- `PRODUCTION-CHECKLIST.md`
- `docs/runbooks/`

## Architecture status

The original implementation roadmap from Phase 0 through Phase 12 is preserved. Phase 13 is a launch-stabilisation extension and does not add a library module or React Native application.

---

# School Management ERP

Production-oriented modular-monolith School ERP built with React, TypeScript, Vite, Node.js, Express, MongoDB, Redis, BullMQ and Socket.IO.

## Current status

All planned phases 0–12 are represented in this repository, including:

- Multi-organisation, school and branch configuration
- Staff, parent and Super Admin authentication
- Scoped roles and permissions
- Admissions, students, guardians, teachers and staff
- Attendance, timetable and substitutions
- Syllabus, lesson plans, teaching logs and academic progress
- Homework, notices and multilingual communication
- Examinations, question papers, marks and results
- Fees, payments, refunds, expenses and finance reports
- Staff attendance, leaves, payroll and administration
- Warnings, activities, sports and transport
- Role-aware dashboards, advanced reports, approval inbox and audit viewer
- Production deployment, backup, CI and security guidance

No library management module is included.

## Local development

```bash
docker compose up --build -d
docker compose exec server npm run seed
docker compose exec server npm run indexes
```

Open:

- Client: `http://localhost:5173`
- API: `http://localhost:8000/api/v1`
- Health: `http://localhost:8000/api/v1/health`

## Quality commands

```bash
npm run install:all
npm run typecheck
npm run lint
npm run test
npm run build
npm run security:audit --prefix server
```

## Production

Read:

- `DEPLOYMENT.md`
- `SECURITY-REVIEW.md`
- `PRODUCTION-CHECKLIST.md`
- `PHASE-12-IMPLEMENTATION.md`

Use `.env.production.example` only as a variable inventory. Replace all placeholder values through a secret manager.
