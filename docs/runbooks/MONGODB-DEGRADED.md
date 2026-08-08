# MongoDB Degraded Runbook

1. Confirm whether all nodes or only one application instance are affected.
2. Check replica-set primary, replication lag, storage capacity and connection count.
3. Pause imports, payroll finalisation, result publication and fee transaction operations if transaction safety is uncertain.
4. Never convert production to a standalone MongoDB instance.
5. If a restore is required, preserve the current database and restore into a new cluster first.
6. Run application smoke tests and transaction reconciliation before reopening writes.
