# Backup Restore Drill

Perform this drill at least quarterly.

1. Select a recent encrypted MongoDB backup and private-file inventory manifest.
2. Restore into an isolated non-production environment.
3. Verify document counts for students, attendance, marks, results, payments, receipts and audit logs.
4. Run transaction reconciliation scripts and sample signed-file downloads.
5. Run smoke and UAT suites against the restored environment.
6. Record achieved RPO/RTO and any missing credentials, files or procedures.
7. Destroy restored sensitive data after the exercise according to retention policy.
