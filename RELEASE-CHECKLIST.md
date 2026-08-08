# Phase 13 Release Checklist

## Before staging

- [ ] `npm run typecheck`, lint, test and build pass.
- [ ] Security audit has no unresolved high/critical findings.
- [ ] Image tags contain the release version and immutable commit SHA.
- [ ] Staging secrets are loaded from the secret manager.
- [ ] Production data is not present in staging without anonymisation approval.

## Staging gate

- [ ] `/api/v1/operations/release` matches the expected SHA.
- [ ] `/api/v1/operations/readiness` remains ready.
- [ ] `npm run smoke` passes.
- [ ] Playwright desktop and mobile suites pass.
- [ ] k6 smoke thresholds pass.
- [ ] Critical UAT journeys are signed.
- [ ] Metrics and alerts are visible in Grafana/Prometheus.
- [ ] Backup and rollback rehearsals pass.

## Production gate

- [ ] Change window and responsible contacts are confirmed.
- [ ] Current production backup is verified.
- [ ] Previous image set is retained for rollback.
- [ ] Database indexes are applied before traffic increase.
- [ ] API, worker and client release SHA are the same.
- [ ] Synthetic smoke checks pass after deployment.
- [ ] Error rate, latency, memory and queues are monitored for at least 30 minutes.

## After release

- [ ] Business owners confirm login and one critical workflow.
- [ ] No P0/P1 issue is open.
- [ ] Release notes and incident contact are published internally.
- [ ] Temporary staging test accounts are rotated or disabled.
