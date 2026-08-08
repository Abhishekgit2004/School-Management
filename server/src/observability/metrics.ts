import type { Request, RequestHandler } from 'express';
import { env } from '../config/env.js';
import { getLifecycleState } from './lifecycle.js';

const durationBuckets = [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10];
const requestCounters = new Map<string, number>();
const requestDurationSums = new Map<string, number>();
const requestDurationCounts = new Map<string, number>();
const requestDurationBuckets = new Map<string, number>();
let activeRequests = 0;

const escapeLabel = (value: string): string => value.replaceAll('\\', '\\\\').replaceAll('"', '\\"').replaceAll('\n', '\\n');

const sanitizeRoute = (request: Request): string => {
  const routePath = typeof request.route?.path === 'string' ? request.route.path : undefined;
  if (routePath) return `${request.baseUrl}${routePath}` || '/';
  const pathname = request.path
    .replace(/\b[0-9a-f]{24}\b/gi, ':id')
    .replace(/\b[0-9a-f]{8}-[0-9a-f-]{27,}\b/gi, ':id')
    .replace(/\/\d+(?=\/|$)/g, '/:id');
  return `${request.baseUrl}${pathname}` || '/';
};

const increment = (map: Map<string, number>, key: string, amount = 1): void => {
  map.set(key, (map.get(key) ?? 0) + amount);
};

export const httpMetricsMiddleware: RequestHandler = (request, response, next) => {
  if (!env.METRICS_ENABLED || request.path.endsWith('/metrics')) {
    next();
    return;
  }

  activeRequests += 1;
  const startedAt = process.hrtime.bigint();
  let completed = false;

  const record = (): void => {
    if (completed) return;
    completed = true;
    activeRequests = Math.max(0, activeRequests - 1);

    const durationSeconds = Number(process.hrtime.bigint() - startedAt) / 1_000_000_000;
    const route = sanitizeRoute(request);
    const method = request.method.toUpperCase();
    const statusCode = String(response.statusCode);
    const baseKey = `${method}|${route}`;
    const counterKey = `${baseKey}|${statusCode}`;

    increment(requestCounters, counterKey);
    increment(requestDurationSums, baseKey, durationSeconds);
    increment(requestDurationCounts, baseKey);

    for (const bucket of durationBuckets) {
      if (durationSeconds <= bucket) increment(requestDurationBuckets, `${baseKey}|${bucket}`);
    }
    increment(requestDurationBuckets, `${baseKey}|+Inf`);
  };

  response.once('finish', record);
  response.once('close', record);
  next();
};

const labelPair = (name: string, value: string): string => `${name}="${escapeLabel(value)}"`;

export const renderPrometheusMetrics = (): string => {
  const lines: string[] = [];
  lines.push('# HELP school_erp_http_requests_total Total number of completed HTTP requests.');
  lines.push('# TYPE school_erp_http_requests_total counter');
  for (const [key, count] of [...requestCounters.entries()].sort()) {
    const [method, route, statusCode] = key.split('|');
    lines.push(`school_erp_http_requests_total{${labelPair('method', method ?? '')},${labelPair('route', route ?? '')},${labelPair('status_code', statusCode ?? '')}} ${count}`);
  }

  lines.push('# HELP school_erp_http_request_duration_seconds HTTP request duration in seconds.');
  lines.push('# TYPE school_erp_http_request_duration_seconds histogram');
  for (const [baseKey, count] of [...requestDurationCounts.entries()].sort()) {
    const [method, route] = baseKey.split('|');
    for (const bucket of [...durationBuckets.map(String), '+Inf']) {
      const bucketCount = requestDurationBuckets.get(`${baseKey}|${bucket}`) ?? 0;
      lines.push(`school_erp_http_request_duration_seconds_bucket{${labelPair('method', method ?? '')},${labelPair('route', route ?? '')},le="${bucket}"} ${bucketCount}`);
    }
    lines.push(`school_erp_http_request_duration_seconds_sum{${labelPair('method', method ?? '')},${labelPair('route', route ?? '')}} ${requestDurationSums.get(baseKey) ?? 0}`);
    lines.push(`school_erp_http_request_duration_seconds_count{${labelPair('method', method ?? '')},${labelPair('route', route ?? '')}} ${count}`);
  }

  const memory = process.memoryUsage();
  lines.push('# HELP school_erp_http_active_requests Current in-flight HTTP requests.');
  lines.push('# TYPE school_erp_http_active_requests gauge');
  lines.push(`school_erp_http_active_requests ${activeRequests}`);
  lines.push('# HELP school_erp_process_uptime_seconds Process uptime in seconds.');
  lines.push('# TYPE school_erp_process_uptime_seconds gauge');
  lines.push(`school_erp_process_uptime_seconds ${process.uptime()}`);
  lines.push('# HELP school_erp_process_resident_memory_bytes Resident memory size in bytes.');
  lines.push('# TYPE school_erp_process_resident_memory_bytes gauge');
  lines.push(`school_erp_process_resident_memory_bytes ${memory.rss}`);
  lines.push('# HELP school_erp_process_heap_used_bytes JavaScript heap used in bytes.');
  lines.push('# TYPE school_erp_process_heap_used_bytes gauge');
  lines.push(`school_erp_process_heap_used_bytes ${memory.heapUsed}`);
  lines.push('# HELP school_erp_application_ready Whether the application is ready to receive traffic.');
  lines.push('# TYPE school_erp_application_ready gauge');
  lines.push(`school_erp_application_ready ${getLifecycleState().state === 'ready' ? 1 : 0}`);
  lines.push('');
  return lines.join('\n');
};
