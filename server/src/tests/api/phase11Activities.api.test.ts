import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { connectDatabase, disconnectDatabase } from '../../config/database.js';
import { connectRedis, disconnectRedis } from '../../config/redis.js';
import { seedDevelopmentData } from '../../seed/development.seed.js';
import { DEV_CREDENTIALS, DEV_IDS } from '../../seed/seed.constants.js';

const run = process.env.RUN_INTEGRATION_TESTS === 'true';
const headers = (token: string) => ({
  Authorization: `Bearer ${token}`,
  'X-Organisation-Id': DEV_IDS.organisationId,
  'X-School-Id': DEV_IDS.schoolId,
  'X-Branch-Id': DEV_IDS.branchId,
  'X-Academic-Year-Id': DEV_IDS.academicYearId,
});

(run ? describe : describe.skip)('phase 11 activities and transport API', () => {
  const app = createApp();
  let principal = '';
  let parent = '';

  beforeAll(async () => {
    await connectDatabase();
    await connectRedis();
    await seedDevelopmentData();
    principal = (await request(app).post('/api/v1/auth/staff/login').send(DEV_CREDENTIALS.principal)).body.data.accessToken;
    const challenge = await request(app).post('/api/v1/auth/parents/request-otp').send({ mobileNumber: DEV_CREDENTIALS.parent.mobileNumber });
    parent = (await request(app).post('/api/v1/auth/parents/verify-otp').send({ challengeId: challenge.body.data.challengeId, otp: DEV_CREDENTIALS.parent.otp })).body.data.accessToken;
  });

  afterAll(async () => {
    await Promise.all([disconnectRedis(), disconnectDatabase()]);
  });

  it('allows principal to view restricted discipline incidents', async () => {
    const response = await request(app).get('/api/v1/discipline').set(headers(principal)).query({ page: 1, limit: 20 }).expect(200);
    expect(response.body.data.some((item: { _id: string }) => item._id === DEV_IDS.disciplineIncidentId)).toBe(true);
  });

  it('keeps discipline records unavailable to parents', async () => {
    await request(app).get('/api/v1/discipline').set(headers(parent)).query({ page: 1, limit: 20 }).expect(403);
  });

  it('allows parent to see and acknowledge the mapped child warning', async () => {
    const list = await request(app).get('/api/v1/warnings').set(headers(parent)).query({ page: 1, limit: 20, studentId: DEV_IDS.studentId }).expect(200);
    expect(list.body.data.some((item: { _id: string }) => item._id === DEV_IDS.warningId)).toBe(true);
    const acknowledged = await request(app).post(`/api/v1/warnings/${DEV_IDS.warningId}/acknowledge`).set(headers(parent)).send({ comment: 'Acknowledged during API test' }).expect(200);
    expect(acknowledged.body.data.status).toBe('acknowledged');
  });

  it('shows only mapped published events to parent', async () => {
    const response = await request(app).get('/api/v1/events').set(headers(parent)).query({ page: 1, limit: 20 }).expect(200);
    expect(response.body.data.some((item: { _id: string }) => item._id === DEV_IDS.eventId)).toBe(true);
    expect(response.body.data.every((item: { status: string }) => ['published', 'in_progress', 'completed'].includes(item.status))).toBe(true);
  });

  it('shows the mapped child sports participation and sport catalogue', async () => {
    const [sports, participations] = await Promise.all([
      request(app).get('/api/v1/sports').set(headers(parent)).query({ page: 1, limit: 20 }).expect(200),
      request(app).get('/api/v1/sports/participations').set(headers(parent)).query({ page: 1, limit: 20, studentId: DEV_IDS.studentId }).expect(200),
    ]);
    expect(sports.body.data.some((item: { _id: string }) => item._id === DEV_IDS.sportId)).toBe(true);
    expect(participations.body.data.some((item: { _id: string }) => item._id === DEV_IDS.sportsParticipationId)).toBe(true);
  });

  it('limits parent transport catalogue to the mapped child assignment', async () => {
    const [vehicles, routes, assignments, incidents] = await Promise.all([
      request(app).get('/api/v1/transport/vehicles').set(headers(parent)).query({ page: 1, limit: 20 }).expect(200),
      request(app).get('/api/v1/transport/routes').set(headers(parent)).query({ page: 1, limit: 20 }).expect(200),
      request(app).get('/api/v1/transport/assignments').set(headers(parent)).query({ page: 1, limit: 20, studentId: DEV_IDS.studentId }).expect(200),
      request(app).get('/api/v1/transport/incidents').set(headers(parent)).query({ page: 1, limit: 20 }).expect(200),
    ]);
    expect(vehicles.body.data.some((item: { _id: string }) => item._id === DEV_IDS.vehicleId)).toBe(true);
    expect(routes.body.data.some((item: { _id: string }) => item._id === DEV_IDS.transportRouteId)).toBe(true);
    expect(assignments.body.data.some((item: { _id: string }) => item._id === DEV_IDS.studentTransportAssignmentId)).toBe(true);
    expect(incidents.body.data.every((item: { studentIds: string[] }) => item.studentIds.map(String).includes(DEV_IDS.studentId))).toBe(true);
  });

  it('keeps vehicle maintenance records restricted from parent accounts', async () => {
    await request(app).get('/api/v1/transport/maintenance').set(headers(parent)).query({ page: 1, limit: 20 }).expect(403);
  });
});
