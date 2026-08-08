# Release Rollback Runbook

1. Identify the last known-good image tag and its release SHA.
2. Confirm whether the release introduced an irreversible data migration. Phase 13 does not run destructive automatic migrations.
3. Put the affected instance into draining state and remove it from the load balancer.
4. Deploy the last known-good API, worker and client images as one release set.
5. Verify readiness, release metadata and smoke tests.
6. Re-enable traffic gradually and monitor error rate, latency and queue backlog.
7. Retain the failed release logs and images for incident analysis.
