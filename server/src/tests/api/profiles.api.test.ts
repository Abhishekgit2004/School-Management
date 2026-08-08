import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { connectDatabase, disconnectDatabase } from '../../config/database.js';
import { connectRedis, disconnectRedis } from '../../config/redis.js';
import { AdmissionApplicationModel } from '../../modules/admissions/admission.model.js';
import { StudentGuardianLinkModel } from '../../modules/guardians/studentGuardianLink.model.js';
import { StudentModel } from '../../modules/students/student.model.js';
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

(run ? describe : describe.skip)('admissions and profiles API integration', () => {
  const app = createApp();
  let principalToken = '';
  let parentToken = '';

  beforeAll(async () => {
    await connectDatabase();
    await connectRedis();
    await seedDevelopmentData();
    principalToken = (await request(app).post('/api/v1/auth/staff/login').send(DEV_CREDENTIALS.principal)).body.data.accessToken;
    const challenge = await request(app).post('/api/v1/auth/parents/request-otp').send({ mobileNumber: DEV_CREDENTIALS.parent.mobileNumber });
    parentToken = (await request(app).post('/api/v1/auth/parents/verify-otp').send({ challengeId: challenge.body.data.challengeId, otp: DEV_CREDENTIALS.parent.otp })).body.data.accessToken;
  });

  afterAll(async () => {
    await Promise.all([disconnectRedis(), disconnectDatabase()]);
  });

  it('allows a parent to read only a mapped child', async () => {
    const own = await request(app).get(`/api/v1/students/${DEV_IDS.studentId}`).set(headers(parentToken)).expect(200);
    expect(own.body.data._id).toBe(DEV_IDS.studentId);

    const unrelated = await StudentModel.create({
      organisationId: DEV_IDS.organisationId,
      schoolId: DEV_IDS.schoolId,
      branchId: DEV_IDS.branchId,
      enrollmentNumber: `UNRELATED-${Date.now()}`,
      firstName: 'Other',
      lastName: 'Student',
      displayName: 'Other Student',
      dateOfBirth: new Date('2013-01-01'),
      gender: 'male',
      address: { line1: 'Other', city: 'Mumbai', state: 'Maharashtra', postalCode: '400001', country: 'India' },
      emergencyContacts: [],
      transportRequired: false,
      siblingStudentIds: [],
      status: 'active',
      currentAcademicYearId: DEV_IDS.academicYearId,
      currentStandardId: DEV_IDS.standardId,
      currentClassId: DEV_IDS.classId,
      currentDivisionId: DEV_IDS.divisionId,
      currentRollNumber: `U-${Date.now()}`,
      admissionDate: new Date('2026-06-01'),
      isDeleted: false,
    });
    await request(app).get(`/api/v1/students/${unrelated._id.toString()}`).set(headers(parentToken)).expect(404);
    await StudentModel.deleteOne({ _id: unrelated._id });
  });

  it('completes an approved admission atomically and blocks a second enrollment', async () => {
    const suffix = String(Date.now()).slice(-8);
    const create = await request(app).post('/api/v1/admissions').set(headers(principalToken)).send({
      organisationId: DEV_IDS.organisationId,
      schoolId: DEV_IDS.schoolId,
      branchId: DEV_IDS.branchId,
      academicYearId: DEV_IDS.academicYearId,
      appliedStandardId: DEV_IDS.standardId,
      student: {
        firstName: 'Integration',
        lastName: 'Student',
        dateOfBirth: '2013-10-10',
        gender: 'female',
        address: { line1: 'Test Road', city: 'Mumbai', state: 'Maharashtra', postalCode: '400001', country: 'India' },
      },
      guardians: [{
        firstName: 'Integration',
        lastName: 'Parent',
        mobileNumber: `+9199${suffix}`,
        relationship: 'mother',
        isPrimary: true,
        preferredLanguage: 'en',
        address: { line1: 'Test Road', city: 'Mumbai', state: 'Maharashtra', postalCode: '400001', country: 'India' },
      }],
    }).expect(201);
    const admissionId = create.body.data._id as string;

    await request(app).post(`/api/v1/admissions/${admissionId}/submit`).set(headers(principalToken)).expect(200);
    await request(app).post(`/api/v1/admissions/${admissionId}/decision`).set(headers(principalToken)).send({
      decision: 'approved',
      allocatedStandardId: DEV_IDS.standardId,
      allocatedClassId: DEV_IDS.classId,
      allocatedDivisionId: DEV_IDS.divisionId,
      admissionFeeMinor: 0,
    }).expect(200);
    const enrolled = await request(app).post(`/api/v1/admissions/${admissionId}/enroll`).set(headers(principalToken)).send({
      rollNumber: `I-${suffix}`,
      admissionDate: '2026-06-01',
    }).expect(201);

    expect(enrolled.body.data.application.status).toBe('enrolled');
    expect(enrolled.body.data.student.enrollmentNumber).toContain('/STU/');
    const link = await StudentGuardianLinkModel.findOne({ studentId: enrolled.body.data.student._id, status: 'active' });
    expect(link?.isPrimary).toBe(true);
    await request(app).post(`/api/v1/admissions/${admissionId}/enroll`).set(headers(principalToken)).send({
      rollNumber: `I-${suffix}`,
      admissionDate: '2026-06-01',
    }).expect(409);

    await AdmissionApplicationModel.deleteOne({ _id: admissionId });
  });
});
