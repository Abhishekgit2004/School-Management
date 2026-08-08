# Production Deployment

## Required infrastructure

- Node.js 22-compatible container runtime
- MongoDB replica set with encrypted backups and point-in-time recovery
- TLS-enabled Redis with persistence and authentication
- S3-compatible private object storage
- SMTP, OTP and SMS providers
- Reverse proxy/load balancer with HTTPS and WebSocket support
- Central log aggregation and alerting

## Build and deploy

1. Copy `.env.production.example` to `.env.production` in a protected deployment environment.
2. Replace every placeholder through a secret manager. Never commit `.env.production`.
3. Build and run:

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml build
docker compose --env-file .env.production -f docker-compose.prod.yml run --rm server npm run security:audit
docker compose --env-file .env.production -f docker-compose.prod.yml up -d
```

4. Create indexes once per release:

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml run --rm server node dist/scripts/createIndexes.js
```

5. Verify `/health`, `/api/v1/health/ready`, authentication, Socket.IO, queue workers and signed-file access.

## Reverse proxy requirements

Forward `X-Forwarded-For`, `X-Forwarded-Proto` and WebSocket upgrade headers. Set `TRUST_PROXY` to the exact proxy hop count or trusted subnet. Route the client and API through HTTPS only. Sticky sessions are not required once the Socket.IO Redis adapter is enabled for horizontal scaling.

## Rolling deployment

- Deploy API instances first while maintaining API compatibility.
- Deploy workers after API instances.
- Deploy the client last.
- Do not run destructive migrations automatically.
- Keep one previous image tag available for rollback.

## Backup and restore

Create a database backup:

```bash
MONGODB_URI='mongodb+srv://...' BACKUP_DIR=/secure/backups ./scripts/backup-mongodb.sh
```

Create a collection/index manifest:

```bash
BACKUP_MANIFEST_PATH=/secure/backups/manifest.json npm run backup:manifest --prefix server
```

Restore only during a controlled maintenance window:

```bash
MONGODB_URI='mongodb+srv://...' ./scripts/restore-mongodb.sh /secure/backups/school-erp-TIMESTAMP.archive.gz
npm run indexes --prefix server
```

Test restore procedures regularly in an isolated environment. Object storage requires separate versioning and lifecycle backups.
