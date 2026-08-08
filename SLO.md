# Service Level Objectives

## API availability

- Target: **99.9% monthly** for authenticated and parent-facing API traffic.
- Excludes pre-announced maintenance agreed with the school organisation.
- Readiness failures and server-side 5xx responses count against availability.

## API latency

- Read-heavy endpoints: p95 below **750 ms**, p99 below **1.5 s**.
- Transaction workflows: p95 below **2 s**, excluding external payment/OTP/email provider latency.
- Background exports and PDFs use asynchronous jobs when row count exceeds the synchronous limit.

## Notification delivery

- In-app notification creation: 99% within **60 seconds** of durable event creation.
- Email/SMS/web-push delivery is provider-dependent and tracked separately.

## Data durability

- Production MongoDB must use a replica set with encrypted backups.
- Target RPO: **15 minutes**.
- Target RTO: **2 hours**.
- Restore drill: at least quarterly.

## Error budget response

- 50% monthly budget consumed: freeze non-essential risky releases.
- 75% consumed: require engineering lead approval for release.
- 100% consumed: reliability work takes priority until service returns within objective.
