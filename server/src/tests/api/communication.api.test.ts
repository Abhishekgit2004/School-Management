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

(run ? describe : describe.skip)('phase 7 homework and communication API', () => {
  const app = createApp();
  let teacherToken = '';
  let parentToken = '';

  beforeAll(async () => {
    await connectDatabase();
    await connectRedis();
    await seedDevelopmentData();
    teacherToken = (
      await request(app).post('/api/v1/auth/staff/login').send(DEV_CREDENTIALS.teacher)
    ).body.data.accessToken;
    const challenge = await request(app)
      .post('/api/v1/auth/parents/request-otp')
      .send({ mobileNumber: DEV_CREDENTIALS.parent.mobileNumber });
    parentToken = (
      await request(app).post('/api/v1/auth/parents/verify-otp').send({
        challengeId: challenge.body.data.challengeId,
        otp: DEV_CREDENTIALS.parent.otp,
      })
    ).body.data.accessToken;
  });

  afterAll(async () => {
    await Promise.all([disconnectRedis(), disconnectDatabase()]);
  });

  it('allows a mapped parent to view published child homework and its status', async () => {
    const response = await request(app)
      .get(`/api/v1/homework/student/${DEV_IDS.studentId}`)
      .set(headers(parentToken))
      .query({ academicYearId: DEV_IDS.academicYearId })
      .expect(200);
    expect(response.body.data.some((item: { homework: { _id: string } }) => item.homework._id === DEV_IDS.homeworkId)).toBe(true);
  });

  it('allows a mapped parent to view published study material', async () => {
    const response = await request(app)
      .get('/api/v1/study-materials')
      .set(headers(parentToken))
      .query({ academicYearId: DEV_IDS.academicYearId })
      .expect(200);
    expect(response.body.data.some((item: { _id: string }) => item._id === DEV_IDS.studyMaterialId)).toBe(true);
  });

  it('returns child-specific multilingual notifications and enforces acknowledgement', async () => {
    const list = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${parentToken}`)
      .expect(200);
    const seeded = list.body.data.find((item: { _id: string }) => item._id === DEV_IDS.parentNotificationId);
    expect(seeded.language).toBe('hi');
    expect(seeded.requiresAcknowledgement).toBe(true);
    await request(app)
      .post(`/api/v1/notifications/${DEV_IDS.parentNotificationId}/acknowledge`)
      .set('Authorization', `Bearer ${parentToken}`)
      .expect(200);
  });

  it('lets the assigned teacher list homework but not another branch context', async () => {
    await request(app)
      .get('/api/v1/homework')
      .set(headers(teacherToken))
      .query({ academicYearId: DEV_IDS.academicYearId })
      .expect(200);
    const denied = await request(app)
      .get('/api/v1/homework')
      .set({ ...headers(teacherToken), 'X-Branch-Id': '66afffffffffffffffffffff' })
      .query({ branchId: '66afffffffffffffffffffff', academicYearId: DEV_IDS.academicYearId });
    expect([403, 404]).toContain(denied.status);
  });
});
