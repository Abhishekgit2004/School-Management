import { describe, expect, it } from 'vitest';
import { warningCreateSchema } from '../../modules/warnings/warning.validation.js';
import { disciplineCreateSchema } from '../../modules/discipline/discipline.validation.js';
import { eventCreateSchema } from '../../modules/events/event.validation.js';
import { fixtureCreateSchema } from '../../modules/sports/sport.validation.js';
import { routeCreateSchema, transportAssignmentSchema } from '../../modules/transport/transport.validation.js';
import { DEV_IDS } from '../../seed/seed.constants.js';

const tenant = {
  organisationId: DEV_IDS.organisationId,
  schoolId: DEV_IDS.schoolId,
  branchId: DEV_IDS.branchId,
  academicYearId: DEV_IDS.academicYearId,
};

const academic = {
  standardId: DEV_IDS.standardId,
  classId: DEV_IDS.classId,
  divisionId: DEV_IDS.divisionId,
};

describe('phase 11 activities and transport validation', () => {
  it('rejects a warning follow-up before its observation date', () => {
    const parsed = warningCreateSchema.safeParse({
      ...tenant,
      ...academic,
      studentId: DEV_IDS.studentId,
      type: 'homework_incomplete',
      severity: 'medium',
      title: 'Repeated homework issue',
      description: 'Homework was incomplete on multiple consecutive dates.',
      observationDate: '2026-08-10',
      followUpDate: '2026-08-09',
      parentNotificationRequired: true,
      attachmentFileIds: [],
    });
    expect(parsed.success).toBe(false);
  });

  it('requires at least one student in a discipline incident', () => {
    const parsed = disciplineCreateSchema.safeParse({
      ...tenant,
      category: 'misconduct',
      incidentDate: '2026-08-10',
      title: 'Restricted incident',
      description: 'This incident contains enough detail for validation.',
      studentIds: [],
      staffIds: [],
      witnesses: [],
      attachmentFileIds: [],
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects an event whose end date is before its start date', () => {
    const parsed = eventCreateSchema.safeParse({
      ...tenant,
      name: 'Science Exhibition',
      type: 'competition',
      description: 'Inter-class science exhibition and judging.',
      startDate: '2026-08-20T10:00:00.000Z',
      endDate: '2026-08-20T09:00:00.000Z',
      venue: 'School Auditorium',
      standardIds: [DEV_IDS.standardId],
      classIds: [DEV_IDS.classId],
      divisionIds: [DEV_IDS.divisionId],
      coordinatorEmployeeId: DEV_IDS.teacherEmployeeId,
      parentConsentRequired: false,
      budgetMinor: 0,
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects a sports fixture whose end time is not after its start time', () => {
    const parsed = fixtureCreateSchema.safeParse({
      ...tenant,
      sportId: DEV_IDS.sportId,
      teamId: DEV_IDS.sportsTeamId,
      type: 'practice',
      title: 'Football practice',
      startAt: '2026-08-22T10:00:00.000Z',
      endAt: '2026-08-22T10:00:00.000Z',
      venue: 'School Ground',
      level: 'school',
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects a transport route ending before it starts', () => {
    const parsed = routeCreateSchema.safeParse({
      ...tenant,
      name: 'Morning Route',
      code: 'MR-01',
      vehicleId: DEV_IDS.vehicleId,
      driverEmployeeId: DEV_IDS.accountantEmployeeId,
      startTime: '08:30',
      endTime: '07:30',
    });
    expect(parsed.success).toBe(false);
  });

  it('accepts a valid student transport assignment', () => {
    const parsed = transportAssignmentSchema.safeParse({
      ...tenant,
      ...academic,
      studentId: DEV_IDS.studentId,
      routeId: DEV_IDS.transportRouteId,
      pickupStopId: DEV_IDS.pickupStopId,
      dropStopId: DEV_IDS.dropStopId,
      effectiveFrom: '2026-06-15',
      parentConsentAt: '2026-06-10',
    });
    expect(parsed.success).toBe(true);
  });
});
