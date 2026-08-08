# Release Notes — Version 1.1.0

## Phase 13: UAT, Observability and Launch Stabilisation

This release adds no new school-business domain. It strengthens the completed ERP for controlled staging and production rollout.

### Added

- Drain-aware operational readiness endpoint
- Safe release metadata endpoint
- Protected Prometheus-compatible metrics endpoint
- Request count and latency histograms
- Process memory, uptime and in-flight request metrics
- Prometheus alert rules and Grafana dashboard provisioning
- Production-like staging Compose configuration
- Playwright desktop and mobile UAT suite
- API smoke-test command
- k6 smoke and read-heavy load scenarios
- CI release gate with browser artifacts and Docker logs
- UAT, SLO and release checklists
- API, MongoDB, Redis/queue, auth-cookie, rollback and restore runbooks

### Security

- Metrics require a server-only token.
- Release endpoints expose no credentials or tenant data.
- Route labels normalise resource identifiers to reduce cardinality and avoid recording IDs in metrics.
- Production environment validation rejects the default metrics token.

### Upgrade actions

1. Add the new release and metrics variables to the secret manager.
2. Build API, worker and client images from the same commit SHA.
3. Update health probes to `/api/v1/operations/readiness`.
4. Configure Prometheus with the metrics token.
5. Run smoke, browser UAT and staging load tests before production.
