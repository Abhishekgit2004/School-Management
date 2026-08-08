import { describe, expect, it } from 'vitest';
import { createAdmissionSchema, admissionDecisionSchema } from '../../modules/admissions/admission.validation.js';

const ids = {
  organisationId: '66a000000000000000000001',
  schoolId: '66a000000000000000000002',
  branchId: '66a000000000000000000003',
  academicYearId: '66a000000000000000000004',
  standardId: '66a000000000000000000005',
  classId: '66a000000000000000000006',
  divisionId: '66a000000000000000000007',
};

const guardian = {
  firstName: 'Rohit',
  lastName: 'Patil',
  mobileNumber: '+919876543213',
  relationship: 'father' as const,
  isPrimary: true,
  preferredLanguage: 'mr' as const,
  address: {
    line1: 'Education Campus',
    city: 'Mumbai',
    state: 'Maharashtra',
    postalCode: '400001',
    country: 'India',
  },
};

describe('admission validation', () => {
  it('accepts an admission with exactly one primary guardian', () => {
    const parsed = createAdmissionSchema.parse({
      organisationId: ids.organisationId,
      schoolId: ids.schoolId,
      branchId: ids.branchId,
      academicYearId: ids.academicYearId,
      appliedStandardId: ids.standardId,
      student: {
        firstName: 'Anaya',
        lastName: 'Patil',
        dateOfBirth: '2013-09-10',
        gender: 'female',
        address: guardian.address,
      },
      guardians: [guardian],
    });
    expect(parsed.guardians[0]?.isPrimary).toBe(true);
    expect(parsed.student.dateOfBirth).toBeInstanceOf(Date);
  });

  it('rejects multiple primary guardians', () => {
    const result = createAdmissionSchema.safeParse({
      organisationId: ids.organisationId,
      schoolId: ids.schoolId,
      branchId: ids.branchId,
      academicYearId: ids.academicYearId,
      appliedStandardId: ids.standardId,
      student: {
        firstName: 'Anaya',
        lastName: 'Patil',
        dateOfBirth: '2013-09-10',
        gender: 'female',
        address: guardian.address,
      },
      guardians: [guardian, { ...guardian, mobileNumber: '+919876543214' }],
    });
    expect(result.success).toBe(false);
  });

  it('requires allocation when admission is approved', () => {
    expect(admissionDecisionSchema.safeParse({ decision: 'approved' }).success).toBe(false);
    expect(admissionDecisionSchema.safeParse({
      decision: 'approved',
      allocatedStandardId: ids.standardId,
      allocatedClassId: ids.classId,
      allocatedDivisionId: ids.divisionId,
      admissionFeeMinor: 250000,
    }).success).toBe(true);
  });
});
