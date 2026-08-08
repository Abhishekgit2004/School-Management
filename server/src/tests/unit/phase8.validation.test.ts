import { describe, expect, it } from 'vitest';
import { createExamCycleSchema, createExamScheduleSchema } from '../../modules/examinations/examination.validation.js';
import { bulkMarksSchema } from '../../modules/marks/marks.validation.js';
import { questionPaperActionSchema } from '../../modules/questionPapers/questionPaper.validation.js';
import { resultCorrectionSchema } from '../../modules/results/result.validation.js';
import { DEV_IDS } from '../../seed/seed.constants.js';

const context = {
  organisationId: DEV_IDS.organisationId,
  schoolId: DEV_IDS.schoolId,
  branchId: DEV_IDS.branchId,
  academicYearId: DEV_IDS.academicYearId,
};

describe('phase 8 examination and result validation', () => {
  it('accepts a valid examination cycle', () => {
    const result = createExamCycleSchema.safeParse({
      ...context,
      name: 'Term 1 Examination',
      code: 'T1-2026',
      examType: 'term_examination',
      standardIds: [DEV_IDS.standardId],
      divisionIds: [DEV_IDS.divisionId],
      startDate: '2026-08-20',
      endDate: '2026-08-28',
      resultPublicationDate: '2026-09-05',
      gradeRules: [
        { minimumPercentage: 80, grade: 'A' },
        { minimumPercentage: 35, grade: 'D' },
        { minimumPercentage: 0, grade: 'F' },
      ],
    });
    expect(result.success).toBe(true);
  });

  it('rejects an exam schedule whose component maximums do not equal maximum marks', () => {
    const result = createExamScheduleSchema.safeParse({
      ...context,
      examCycleId: DEV_IDS.examCycleId,
      standardId: DEV_IDS.standardId,
      classId: DEV_IDS.classId,
      divisionId: DEV_IDS.divisionId,
      subjectId: DEV_IDS.subjectId,
      examDate: '2026-08-20',
      startTime: '09:00',
      endTime: '11:00',
      maximumMarks: 100,
      passingMarks: 35,
      theoryMaximumMarks: 70,
      practicalMaximumMarks: 0,
      internalMaximumMarks: 20,
    });
    expect(result.success).toBe(false);
  });

  it('accepts complete marks and valid special statuses', () => {
    const result = bulkMarksSchema.safeParse({
      entries: [{
        studentId: DEV_IDS.studentId,
        theoryMarks: 70,
        practicalMarks: 0,
        internalMarks: 18,
        graceMarks: 0,
        specialStatus: 'normal',
      }],
    });
    expect(result.success).toBe(true);
  });

  it('requires a subject and obtained marks together for result correction', () => {
    expect(resultCorrectionSchema.safeParse({
      reason: 'Verified correction',
      proposedSubjectId: DEV_IDS.subjectId,
    }).success).toBe(false);
    expect(resultCorrectionSchema.safeParse({
      reason: 'Verified correction',
      proposedSubjectId: DEV_IDS.subjectId,
      proposedObtainedMarks: 91,
    }).success).toBe(true);
  });

  it('accepts only defined question-paper workflow actions', () => {
    expect(questionPaperActionSchema.safeParse({ action: 'subject_head_approve' }).success).toBe(true);
    expect(questionPaperActionSchema.safeParse({ action: 'publish_directly' }).success).toBe(false);
  });
});
