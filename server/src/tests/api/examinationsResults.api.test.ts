import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { connectDatabase, disconnectDatabase } from '../../config/database.js';
import { connectRedis, disconnectRedis } from '../../config/redis.js';
import { ExamScheduleModel } from '../../modules/examinations/examination.model.js';
import { MarksheetModel, StudentMarkModel } from '../../modules/marks/marks.model.js';
import { QuestionPaperModel } from '../../modules/questionPapers/questionPaper.model.js';
import { ResultBatchModel, ResultCorrectionRequestModel, StudentResultModel } from '../../modules/results/result.model.js';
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

(run ? describe : describe.skip)('phase 8 examinations and results API', () => {
  const app = createApp();
  let teacherToken = '';
  let principalToken = '';
  let parentToken = '';
  let resultBatchId = '';
  let studentResultId = '';

  beforeAll(async () => {
    await connectDatabase();
    await connectRedis();
    await seedDevelopmentData();
    await Promise.all([
      StudentMarkModel.deleteMany({ marksheetId: DEV_IDS.marksheetId }),
      ResultCorrectionRequestModel.deleteMany({}),
      StudentResultModel.deleteMany({ examCycleId: DEV_IDS.examCycleId }),
      ResultBatchModel.deleteMany({ examCycleId: DEV_IDS.examCycleId }),
    ]);
    await MarksheetModel.updateOne(
      { _id: DEV_IDS.marksheetId },
      { $set: { status: 'draft' }, $unset: { submittedAt: 1, submittedBy: 1, verifiedAt: 1, verifiedBy: 1, lockedAt: 1, lockedBy: 1 } },
    );
    await ExamScheduleModel.updateOne({ _id: DEV_IDS.examScheduleId }, { $set: { status: 'published' } });
    await QuestionPaperModel.updateOne(
      { _id: DEV_IDS.questionPaperId },
      { $set: { status: 'draft', approvalHistory: [] }, $unset: { finalVersionId: 1, lockedAt: 1, lockedBy: 1 } },
    );

    teacherToken = (await request(app).post('/api/v1/auth/staff/login').send(DEV_CREDENTIALS.teacher)).body.data.accessToken;
    principalToken = (await request(app).post('/api/v1/auth/staff/login').send(DEV_CREDENTIALS.principal)).body.data.accessToken;
    const challenge = await request(app).post('/api/v1/auth/parents/request-otp').send({ mobileNumber: DEV_CREDENTIALS.parent.mobileNumber });
    parentToken = (await request(app).post('/api/v1/auth/parents/verify-otp').send({ challengeId: challenge.body.data.challengeId, otp: DEV_CREDENTIALS.parent.otp })).body.data.accessToken;
  });

  afterAll(async () => {
    await Promise.all([disconnectRedis(), disconnectDatabase()]);
  });

  it('shows only published mapped-child schedules to the parent', async () => {
    const response = await request(app)
      .get('/api/v1/examinations/schedules')
      .set(headers(parentToken))
      .query({ studentId: DEV_IDS.studentId, academicYearId: DEV_IDS.academicYearId })
      .expect(200);
    expect(response.body.data.some((item: { _id: string }) => item._id === DEV_IDS.examScheduleId)).toBe(true);
  });

  it('restricts question papers to assigned academic staff and approval authorities', async () => {
    await request(app)
      .get(`/api/v1/question-papers/${DEV_IDS.questionPaperId}`)
      .set(headers(teacherToken))
      .expect(200);
    await request(app)
      .get(`/api/v1/question-papers/${DEV_IDS.questionPaperId}`)
      .set(headers(parentToken))
      .expect(403);
    const approval = await request(app)
      .post(`/api/v1/question-papers/${DEV_IDS.questionPaperId}/actions`)
      .set(headers(teacherToken))
      .send({ action: 'subject_head_approve', comment: 'Subject paper reviewed' })
      .expect(200);
    expect(approval.body.data.status).toBe('subject_head_approved');
  });

  it('enters, submits, verifies and locks complete marks', async () => {
    await request(app)
      .put(`/api/v1/marks/${DEV_IDS.marksheetId}/entries`)
      .set(headers(teacherToken))
      .send({ entries: [{ studentId: DEV_IDS.studentId, theoryMarks: 76, practicalMarks: 0, internalMarks: 18, graceMarks: 0, specialStatus: 'normal', teacherRemarks: 'Good performance' }] })
      .expect(200);
    await request(app).post(`/api/v1/marks/${DEV_IDS.marksheetId}/submit`).set(headers(teacherToken)).expect(200);
    await request(app).post(`/api/v1/marks/${DEV_IDS.marksheetId}/verify`).set(headers(principalToken)).expect(200);
    const locked = await request(app).post(`/api/v1/marks/${DEV_IDS.marksheetId}/lock`).set(headers(principalToken)).expect(200);
    expect(locked.body.data.status).toBe('locked');
  });

  it('generates, approves and publishes results transactionally', async () => {
    const generated = await request(app)
      .post('/api/v1/results/batches')
      .set(headers(principalToken))
      .send({
        organisationId: DEV_IDS.organisationId,
        schoolId: DEV_IDS.schoolId,
        branchId: DEV_IDS.branchId,
        academicYearId: DEV_IDS.academicYearId,
        examCycleId: DEV_IDS.examCycleId,
        standardId: DEV_IDS.standardId,
        classId: DEV_IDS.classId,
        divisionId: DEV_IDS.divisionId,
      })
      .expect(201);
    resultBatchId = generated.body.data._id;
    await request(app).post(`/api/v1/results/batches/${resultBatchId}/approve`).set(headers(principalToken)).expect(200);
    await request(app).post(`/api/v1/results/batches/${resultBatchId}/publish`).set(headers(principalToken)).expect(200);

    const results = await request(app)
      .get('/api/v1/results/students')
      .set(headers(parentToken))
      .query({ studentId: DEV_IDS.studentId, examCycleId: DEV_IDS.examCycleId })
      .expect(200);
    expect(results.body.data).toHaveLength(1);
    studentResultId = results.body.data[0]._id;
    expect(results.body.data[0].percentage).toBe(94);
  });

  it('serves mapped-parent hall tickets and PDF report cards', async () => {
    const hallTicket = await request(app)
      .get(`/api/v1/results/hall-tickets/${DEV_IDS.examCycleId}/${DEV_IDS.studentId}.pdf`)
      .set(headers(parentToken))
      .expect(200);
    expect(hallTicket.headers['content-type']).toContain('application/pdf');
    const reportCard = await request(app)
      .get(`/api/v1/results/${studentResultId}/report-card.pdf`)
      .set(headers(parentToken))
      .expect(200);
    expect(reportCard.headers['content-type']).toContain('application/pdf');
  });
});
