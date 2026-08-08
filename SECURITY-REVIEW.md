# Security Review

## Controls implemented

- Short-lived JWT access tokens and opaque rotated refresh tokens
- HTTP-only secure production cookies and token-family reuse detection
- Account lockout, OTP throttling and authentication rate limits
- Role-based plus scope-based access control
- Repository-level organisation/school/branch/academic-year filters
- Parent-child relationship checks on every child resource
- Field-level restrictions for salary, bank, medical, discipline and question-paper data
- Private storage with signed URLs and download audit logs
- Idempotency and MongoDB transactions for financial/result-sensitive operations
- Immutable audit API with request IDs, actor, IP and before/after values
- Helmet, strict CORS, request limits, request timeout and structured logging
- Queue retries with namespaced Redis keys
- Production startup rejection for development seed, console OTP/email, insecure cookies and local private storage

## Pre-release checks

```bash
npm run typecheck
npm run lint
npm run test
npm run build
NODE_ENV=production npm run security:audit --prefix server
```

## Residual risks requiring operational controls

- Database and object-storage credentials must be managed outside source control.
- Provider webhooks need network allowlists and signature verification configured per provider.
- Malware scanning should be attached to the production object-storage upload pipeline.
- Central SIEM alerting should monitor repeated authentication failures, question-paper access, refunds, payroll finalisation and permission changes.
- Penetration testing is required before first real-school onboarding and after major authentication/payment changes.
- Dependency lockfiles and software composition analysis must be generated in the deployment environment before release approval.
