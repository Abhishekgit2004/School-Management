# Production Go-Live Checklist

## Infrastructure
- [ ] MongoDB replica set, encryption and point-in-time recovery enabled
- [ ] Redis TLS, password, persistence and memory policy configured
- [ ] Private S3 bucket blocks public access and has versioning/lifecycle rules
- [ ] HTTPS, WebSocket forwarding and trusted proxy configuration verified
- [ ] Separate API and worker health alerts configured

## Security
- [ ] All production secrets generated randomly and stored in a secret manager
- [ ] Development seed and exposed OTP disabled
- [ ] Secure cookies and exact CORS origins verified
- [ ] SMTP, OTP, SMS, payment and storage provider credentials tested
- [ ] Security audit, dependency audit and penetration test passed
- [ ] Super Admin accounts use strong passwords and optional 2FA policy

## Data
- [ ] Organisation, school, branch and academic-year scopes reviewed
- [ ] Role and permission matrix approved by school management
- [ ] Import previews validated before production data load
- [ ] Backup completed and restore drill passed
- [ ] Retention and consent policies configured

## Application
- [ ] Typecheck, lint, unit/API tests and production build passed
- [ ] Database indexes created
- [ ] API, worker, Socket.IO, email/SMS/push and report exports smoke-tested
- [ ] Parent multi-child access and cross-branch isolation tests passed
- [ ] Fee payment/refund, result publication and payroll finalisation tested
- [ ] Audit viewer and approval dashboard verified

## Operations
- [ ] Logging redaction and alert thresholds reviewed
- [ ] Incident response contacts documented
- [ ] Rollback image and rollback procedure available
- [ ] Scheduled backup ownership assigned
- [ ] Support/helpdesk escalation process communicated
