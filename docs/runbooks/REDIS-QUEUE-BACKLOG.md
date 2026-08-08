# Redis and Queue Backlog Runbook

1. Check Redis availability, memory policy and latency.
2. Inspect BullMQ waiting, active, delayed and failed counts for outbox, notification and report queues.
3. Confirm worker release SHA matches the API release SHA.
4. Scale workers only after confirming jobs are idempotent and dependencies are healthy.
5. Do not purge failed financial, result or notification jobs without exporting their identifiers and reasons.
6. After recovery, verify scheduled notices, fee reminders and report exports for duplicates or omissions.
