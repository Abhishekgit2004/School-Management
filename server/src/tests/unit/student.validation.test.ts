import { describe, expect, it } from 'vitest';
import { createStudentSchema, updateStudentSchema } from '../../modules/students/student.validation.js';

const validStudent = {
  organisationId: '66a000000000000000000001',
  schoolId: '66a000000000000000000002',
  branchId: '66a000000000000000000003',
  academicYearId: '66a000000000000000000004',
  standardId: '66a000000000000000000005',
  classId: '66a000000000000000000006',
  divisionId: '66a000000000000000000007',
  enrollmentNumber: 'AY2627/STU/000099',
  firstName: 'Aarav',
  lastName: 'Sharma',
  dateOfBirth: '2013-05-20',
  gender: 'male' as const,
  address: {
    line1: 'Education Campus',
    city: 'Mumbai',
    state: 'Maharashtra',
    postalCode: '400001',
    country: 'India',
  },
  admissionDate: '2026-06-01',
  rollNumber: '99',
};

describe('student validation', () => {
  it('normalizes dates and supplies safe collection defaults', () => {
    const parsed = createStudentSchema.parse(validStudent);
    expect(parsed.dateOfBirth).toBeInstanceOf(Date);
    expect(parsed.admissionDate).toBeInstanceOf(Date);
    expect(parsed.emergencyContacts).toEqual([]);
    expect(parsed.siblingStudentIds).toEqual([]);
    expect(parsed.transportRequired).toBe(false);
  });

  it('rejects malformed tenant identifiers', () => {
    const result = createStudentSchema.safeParse({ ...validStudent, branchId: 'wrong-branch' });
    expect(result.success).toBe(false);
  });

  it('requires at least one update field', () => {
    expect(updateStudentSchema.safeParse({}).success).toBe(false);
    expect(updateStudentSchema.safeParse({ transportRequired: true }).success).toBe(true);
  });
});
