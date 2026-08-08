# API Outage Runbook

## Trigger

- Readiness endpoint returns `503` for more than two minutes.
- `SchoolErpApiNotReady` alert fires.
- Users cannot load authenticated or public API routes.

## Immediate actions

1. Confirm impact from two networks and check `/health` plus `/api/v1/operations/readiness`.
2. Record the incident start time, affected branches and current release SHA.
3. Stop new deployments.
4. Inspect server logs by request ID and compare 5xx rate and p95 latency.
5. Check MongoDB and Redis dependency status from readiness output.
6. If the incident began after deployment, roll back to the previous immutable image.

## Recovery validation

- Readiness remains `200` for ten minutes.
- Login, dashboard, attendance read and fee invoice read smoke checks pass.
- Error rate is below 1% and p95 latency is below one second.
- Background workers are processing without a growing failed-job count.

## Follow-up

Create a blameless incident review with timeline, detection gap, root cause, corrective actions, owner and due date.
