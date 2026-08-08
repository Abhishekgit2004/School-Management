import { Types } from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { logger } from '../config/logger.js';
import { HomeworkModel, HomeworkStudentStatusModel } from '../modules/homework/homework.model.js';
import { NoticeModel } from '../modules/notices/notice.model.js';
import { NotificationModel } from '../modules/notifications/notification.model.js';
import { StudyMaterialModel } from '../modules/studyMaterials/studyMaterial.model.js';
import { DEV_IDS } from './seed.constants.js';

const id = (value: string) => new Types.ObjectId(value);

export const seedPhase7 = async (): Promise<void> => {
  const organisationId = id(DEV_IDS.organisationId);
  const schoolId = id(DEV_IDS.schoolId);
  const branchId = id(DEV_IDS.branchId);
  const academicYearId = id(DEV_IDS.academicYearId);
  const standardId = id(DEV_IDS.standardId);
  const classId = id(DEV_IDS.classId);
  const divisionId = id(DEV_IDS.divisionId);
  const subjectId = id(DEV_IDS.subjectId);
  const teacherEmployeeId = id(DEV_IDS.teacherEmployeeId);

  await HomeworkModel.updateOne(
    { _id: id(DEV_IDS.homeworkId) },
    {
      $set: {
        organisationId,
        schoolId,
        branchId,
        academicYearId,
        standardId,
        classId,
        divisionId,
        subjectId,
        teacherEmployeeId,
        teacherAssignmentId: id(DEV_IDS.teacherAssignmentId),
        lessonPlanId: id(DEV_IDS.lessonPlanId),
        syllabusNodeIds: [id(DEV_IDS.syllabusTopicId)],
        type: 'homework',
        title: 'Rational Numbers Practice',
        instructions: 'Complete questions 1 to 10 from Exercise 1.1.',
        attachmentFileIds: [],
        videoLinks: [],
        assignedDate: new Date('2026-08-04T00:00:00.000Z'),
        dueDate: new Date('2026-08-06T18:30:00.000Z'),
        submissionRequired: true,
        notifyParents: true,
        status: 'published',
        publishedAt: new Date('2026-08-04T08:00:00.000Z'),
        createdBy: id(DEV_IDS.teacherUserId),
        isDeleted: false,
      },
    },
    { upsert: true },
  );

  await HomeworkStudentStatusModel.updateOne(
    { _id: id(DEV_IDS.homeworkStudentStatusId) },
    {
      $set: {
        organisationId,
        schoolId,
        branchId,
        academicYearId,
        homeworkId: id(DEV_IDS.homeworkId),
        studentId: id(DEV_IDS.studentId),
        enrollmentId: id(DEV_IDS.studentEnrollmentId),
        status: 'pending',
      },
    },
    { upsert: true },
  );

  await StudyMaterialModel.updateOne(
    { _id: id(DEV_IDS.studyMaterialId) },
    {
      $set: {
        organisationId,
        schoolId,
        branchId,
        academicYearId,
        standardId,
        classId,
        divisionId,
        subjectId,
        teacherEmployeeId,
        syllabusNodeIds: [id(DEV_IDS.syllabusTopicId)],
        materialType: 'video_link',
        title: 'Rational Numbers Revision Video',
        description: 'A revision resource for rational-number properties.',
        attachmentFileIds: [],
        externalLinks: ['https://example.com/rational-numbers-revision'],
        status: 'published',
        publishedAt: new Date('2026-08-04T08:05:00.000Z'),
        createdBy: id(DEV_IDS.teacherUserId),
        isDeleted: false,
      },
    },
    { upsert: true },
  );

  await NoticeModel.updateOne(
    { _id: id(DEV_IDS.noticeId) },
    {
      $set: {
        organisationId,
        schoolId,
        branchId,
        academicYearId,
        noticeType: 'general',
        title: {
          en: 'Parent Orientation Meeting',
          hi: 'अभिभावक परिचय बैठक',
          mr: 'पालक परिचय बैठक',
        },
        content: {
          en: 'The parent orientation meeting will be held on Saturday at 10:00 AM.',
          hi: 'अभिभावक परिचय बैठक शनिवार सुबह 10:00 बजे आयोजित की जाएगी।',
          mr: 'पालक परिचय बैठक शनिवारी सकाळी 10:00 वाजता आयोजित केली जाईल.',
        },
        defaultLanguage: 'en',
        targetType: 'division',
        standardIds: [],
        classIds: [],
        divisionIds: [divisionId],
        studentIds: [],
        guardianIds: [],
        channels: ['in_app', 'web_push'],
        requireAcknowledgement: true,
        status: 'sent',
        approvedBy: id(DEV_IDS.principalUserId),
        approvedAt: new Date('2026-08-04T08:10:00.000Z'),
        sentAt: new Date('2026-08-04T08:15:00.000Z'),
        createdBy: id(DEV_IDS.principalUserId),
        isDeleted: false,
      },
    },
    { upsert: true },
  );

  await NotificationModel.updateOne(
    { _id: id(DEV_IDS.parentNotificationId) },
    {
      $set: {
        organisationId,
        schoolId,
        branchId,
        academicYearId,
        userId: id(DEV_IDS.parentUserId),
        recipientType: 'parent',
        language: 'hi',
        sourceType: 'notice',
        sourceId: id(DEV_IDS.noticeId),
        notificationType: 'general',
        title: 'अभिभावक परिचय बैठक',
        content: 'अभिभावक परिचय बैठक शनिवार सुबह 10:00 बजे आयोजित की जाएगी।',
        channels: ['in_app', 'web_push'],
        requiresAcknowledgement: true,
        channelStatus: {
          inApp: 'delivered',
          email: 'skipped',
          sms: 'skipped',
          webPush: 'skipped',
        },
        status: 'delivered',
        attempts: 1,
      },
    },
    { upsert: true },
  );
};

if (process.argv[1]?.endsWith('phase7.seed.ts')) {
  await connectDatabase();
  try {
    await seedPhase7();
    logger.info('Phase 7 development fixtures seeded');
  } finally {
    await disconnectDatabase();
  }
}
