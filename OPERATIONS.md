# Operations Guide

## Operational endpoints

```text
GET /health
GET /api/v1/health/live
GET /api/v1/operations/readiness
GET /api/v1/operations/release
GET /api/v1/operations/metrics
```

The metrics endpoint requires either:

```text
Authorization: Bearer <METRICS_TOKEN>
```

or:

```text
X-Metrics-Token: <METRICS_TOKEN>
```

Never expose the metrics token in the frontend.

## Local observability

```bash
cp observability/prometheus/metrics-token.example observability/prometheus/metrics-token
# Replace its content with the same METRICS_TOKEN used by the API.
export GRAFANA_ADMIN_PASSWORD='replace-this'
docker compose -f docker-compose.yml up -d
docker compose -f docker-compose.observability.yml up -d
```

Prometheus: `http://localhost:9090`

Grafana: `http://localhost:3001`

## Smoke test

```bash
npm run smoke
```

Custom endpoints:

```bash
SMOKE_API_BASE_URL=https://staging-api.example.com/api/v1 \
SMOKE_CLIENT_BASE_URL=https://staging.example.com \
npm run smoke
```

## Browser UAT

```bash
npm run e2e:install
npm run e2e
```

## Load smoke

Install k6 separately, then run:

```bash
K6_API_BASE_URL=https://staging-api.example.com/api/v1 npm run load:smoke
```
