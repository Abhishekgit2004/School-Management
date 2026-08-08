# Authentication and Refresh Cookie Failure Runbook

1. Inspect browser cookie attributes: Domain, Path, Secure, HttpOnly and SameSite.
2. Confirm frontend and API origins are both present in the exact CORS allowlist.
3. Confirm credentialed requests use `credentials: include`.
4. Validate reverse-proxy TLS termination and `TRUST_PROXY` configuration.
5. Check whether refresh-token reuse detection revoked the session family.
6. Do not log or manually copy refresh tokens during troubleshooting.
7. Validate staff, parent OTP and Super Admin flows separately.
