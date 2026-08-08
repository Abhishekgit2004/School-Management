import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { env } from '../../config/env.js';

describe('phase 13 operational endpoints', () => {
  const app = createApp();

  it('exposes non-secret release metadata', async () => {
    const response = await request(app).get('/api/v1/operations/release').expect(200);
    expect(response.body.data.version).toBe(env.APP_VERSION);
    expect(response.body.data.commitSha).toBe(env.RELEASE_SHA);
    expect(JSON.stringify(response.body.data)).not.toContain(env.ACCESS_TOKEN_SECRET);
  });

  it('protects Prometheus metrics with an operations token', async () => {
    await request(app).get('/api/v1/operations/metrics').expect(401);
    const response = await request(app)
      .get('/api/v1/operations/metrics')
      .set('Authorization', `Bearer ${env.METRICS_TOKEN}`)
      .expect(200);
    expect(response.headers['content-type']).toContain('text/plain');
    expect(response.text).toContain('school_erp_application_ready');
  });

  it('returns drain-aware readiness without exposing secrets', async () => {
    const response = await request(app).get('/api/v1/operations/readiness');
    expect([200, 503]).toContain(response.status);
    expect(response.body.data.lifecycle.state).toBe('starting');
    expect(JSON.stringify(response.body)).not.toContain(env.METRICS_TOKEN);
  });
});
