import { Worker } from 'bullmq';
import { Types } from 'mongoose';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { EmployeeModel } from '../modules/employees/employee.model.js';
import { GuardianModel, type GuardianRecord } from '../modules/guardians/guardian.model.js';
import { StudentGuardianLinkModel } from '../modules/guardians/studentGuardianLink.model.js';
import { NotificationModel } from '../modules/notifications/notification.model.js';
import { OutboxEventModel, type OutboxEventRecord } from '../modules/outboxEvents/outboxEvent.model.js';
import { RoleModel } from '../modules/roles/role.model.js';
import { UserRoleAssignmentModel } from '../modules/roles/userRoleAssignment.model.js';
import { UserModel } from '../modules/users/user.model.js';
import { bullmqConnection } from '../queues/bullmq.connection.js';
import { enqueueNotificationDelivery } from '../queues/notification.queue.js';
import { OUTBOX_QUEUE_NAME } from '../queues/outbox.queue.js';
import type { SupportedLanguage } from '../enums/auth.enums.js';

type Channel = 'in_app' | 'email' | 'sms' | 'web_push';
type Recipient = {
  userId: string;
  recipientType: 'parent' | 'staff' | 'super_admin';
  language: SupportedLanguage;
  channels: Channel[];
};

type LocalizedMessage = Record<SupportedLanguage, { title: string; content: string }>;

const message = (
  en: { title: string; content: string },
  hi?: { title: string; content: string },
  mr?: { title: string; content: string },
): LocalizedMessage => ({ en, hi: hi ?? en, mr: mr ?? en });

const notificationMessage = (event: OutboxEventRecord): LocalizedMessage | null => {
  const payload = event.payload;
  switch (event.eventType) {
    case 'homework.published': {
      const due = payload.dueDate ? ` Due: ${String(payload.dueDate).slice(0, 10)}.` : '';
      return message(
        { title: String(payload.title ?? 'New homework'), content: `New homework has been assigned.${due}` },
        { title: String(payload.title ?? 'नया गृहकार्य'), content: `नया गृहकार्य दिया गया है।${due}` },
        { title: String(payload.title ?? 'नवीन गृहपाठ'), content: `नवीन गृहपाठ देण्यात आला आहे.${due}` },
      );
    }
    case 'attendance.student_absent': {
      const date = String(payload.date ?? '').slice(0, 10);
      return message(
        { title: 'Student absence alert', content: `Your child was marked absent on ${date}.` },
        { title: 'विद्यार्थी अनुपस्थिति सूचना', content: `आपके बच्चे को ${date} को अनुपस्थित दर्ज किया गया है।` },
        { title: 'विद्यार्थी गैरहजेरी सूचना', content: `आपल्या मुलाची ${date} रोजी गैरहजेरी नोंद झाली आहे.` },
      );
    }
    case 'attendance.correction.approved':
      return message(
        { title: 'Attendance correction approved', content: `Attendance was corrected from ${String(payload.oldStatus)} to ${String(payload.newStatus)}.` },
        { title: 'उपस्थिति सुधार स्वीकृत', content: `उपस्थिति ${String(payload.oldStatus)} से ${String(payload.newStatus)} की गई है।` },
        { title: 'उपस्थिती दुरुस्ती मंजूर', content: `उपस्थिती ${String(payload.oldStatus)} वरून ${String(payload.newStatus)} करण्यात आली आहे.` },
      );
    case 'lesson_plan.submitted':
      return message({ title: 'Lesson plan submitted', content: 'A lesson plan is awaiting academic review.' });
    case 'lesson_plan.approved':
      return message({ title: 'Lesson plan approved', content: 'Your submitted lesson plan has been approved.' });
    case 'lesson_plan.rejected':
      return message({ title: 'Lesson plan rejected', content: `Your lesson plan was rejected. ${String(payload.comment ?? '')}`.trim() });
    case 'lesson_plan.revision_required':
      return message({ title: 'Lesson plan revision required', content: `Please revise the submitted lesson plan. ${String(payload.comment ?? '')}`.trim() });
    case 'substitution.assigned':
      return message({ title: 'Substitute lecture assigned', content: `A substitute lecture has been assigned for ${String(payload.date ?? '').slice(0, 10)}.` });
    case 'syllabus.behind_schedule':
      return message({ title: 'Syllabus behind schedule', content: `Academic progress is ${String(payload.delayDays ?? 0)} day(s) behind schedule.` });
    case 'lecture.missed':
      return message({ title: 'Lecture missed', content: `A scheduled lecture was marked missed on ${String(payload.date ?? '').slice(0, 10)}.` });
    case 'lecture.cancelled':
      return message({ title: 'Lecture cancelled', content: `A scheduled lecture was cancelled on ${String(payload.date ?? '').slice(0, 10)}.` });
    case 'teaching_log.created':
      if (!payload.additionalLectureRequired && !payload.topicRepetitionRequired) return null;
      return message({
        title: 'Academic follow-up required',
        content: payload.additionalLectureRequired
          ? 'A teacher has requested an additional lecture.'
          : 'A teacher has marked a topic for repetition.',
      });
    case 'exam.schedule_published': {
      const date = String(payload.examDate ?? '').slice(0, 10);
      const time = String(payload.startTime ?? '');
      return message(
        { title: 'Exam schedule published', content: `An exam has been scheduled for ${date}${time ? ` at ${time}` : ''}.` },
        { title: 'परीक्षा समय-सारणी प्रकाशित', content: `${date}${time ? ` को ${time} बजे` : ''} परीक्षा निर्धारित की गई है।` },
        { title: 'परीक्षा वेळापत्रक प्रकाशित', content: `${date}${time ? ` रोजी ${time} वाजता` : ''} परीक्षा नियोजित करण्यात आली आहे.` },
      );
    }
    case 'exam.rescheduled': {
      const date = String(payload.examDate ?? '').slice(0, 10);
      const time = String(payload.startTime ?? '');
      return message(
        { title: 'Exam rescheduled', content: `An exam has been rescheduled to ${date}${time ? ` at ${time}` : ''}.` },
        { title: 'परीक्षा पुनर्निर्धारित', content: `परीक्षा अब ${date}${time ? ` को ${time} बजे` : ''} होगी।` },
        { title: 'परीक्षा पुनर्नियोजित', content: `परीक्षा आता ${date}${time ? ` रोजी ${time} वाजता` : ''} होईल.` },
      );
    }
    case 'result.published':
      return message(
        { title: 'Result published', content: 'Your child’s examination result is now available in the parent portal.' },
        { title: 'परिणाम प्रकाशित', content: 'आपके बच्चे का परीक्षा परिणाम अब अभिभावक पोर्टल पर उपलब्ध है।' },
        { title: 'निकाल प्रकाशित', content: 'आपल्या मुलाचा परीक्षेचा निकाल आता पालक पोर्टलवर उपलब्ध आहे.' },
      );
    case 'marks.correction_approved':
      return message({ title: 'Marks correction approved', content: 'An approved marks correction has been applied.' });
    case 'marks.correction_rejected':
      return message({ title: 'Marks correction rejected', content: 'A marks correction request was rejected.' });
    case 'result.correction_approved':
      return message(
        { title: 'Result correction approved', content: 'An approved correction has been applied to your child’s result.' },
        { title: 'परिणाम सुधार स्वीकृत', content: 'आपके बच्चे के परिणाम में स्वीकृत सुधार लागू किया गया है।' },
        { title: 'निकाल दुरुस्ती मंजूर', content: 'आपल्या मुलाच्या निकालात मंजूर दुरुस्ती लागू करण्यात आली आहे.' },
      );
    case 'result.correction_rejected':
      return message({ title: 'Result correction rejected', content: 'A result correction request was rejected.' });
    case 'fees.assigned':
      return message(
        { title: 'School fees assigned', content: 'A new school fee invoice is available in the parent portal.' },
        { title: 'स्कूल फीस निर्धारित', content: 'अभिभावक पोर्टल पर नई स्कूल फीस उपलब्ध है।' },
        { title: 'शाळेची फी निश्चित', content: 'पालक पोर्टलवर नवीन शाळा फी उपलब्ध आहे.' },
      );
    case 'fee.payment_received':
      return message(
        { title: 'Fee payment received', content: `Payment of ₹${(Number(payload.amount ?? 0) / 100).toFixed(2)} was received successfully.` },
        { title: 'फीस भुगतान प्राप्त', content: `₹${(Number(payload.amount ?? 0) / 100).toFixed(2)} का भुगतान सफलतापूर्वक प्राप्त हुआ।` },
        { title: 'फी भरणा प्राप्त', content: `₹${(Number(payload.amount ?? 0) / 100).toFixed(2)} चा भरणा यशस्वीरीत्या प्राप्त झाला.` },
      );
    case 'fee.discount_approved':
      return message({ title: 'Fee discount approved', content: `A discount of ₹${(Number(payload.amount ?? 0) / 100).toFixed(2)} was applied.` });
    case 'fee.refund_processed':
      return message({ title: 'Fee refund processed', content: `A refund of ₹${(Number(payload.amount ?? 0) / 100).toFixed(2)} was processed.` });
    case 'fee.receipt_cancelled':
      return message({ title: 'Fee receipt cancelled', content: 'A fee receipt was cancelled and the invoice balance was restored.' });
    case 'fee.reminder_requested': {
      const amount = `₹${(Number(payload.amount ?? 0) / 100).toFixed(2)}`;
      const dueDate = String(payload.dueDate ?? '').slice(0, 10);
      const reminderType = String(payload.reminderType ?? 'due').replaceAll('_', ' ');
      return message(
        { title: 'Fee payment reminder', content: `${amount} is ${reminderType}. Due date: ${dueDate}.` },
        { title: 'फीस भुगतान अनुस्मारक', content: `${amount} का भुगतान ${reminderType} है। अंतिम तिथि: ${dueDate}।` },
        { title: 'फी भरणा स्मरणपत्र', content: `${amount} ची फी ${reminderType} आहे. देय तारीख: ${dueDate}.` },
      );
    }
    default:
      return null;
  }
};

const guardianChannels = (guardian: GuardianRecord, eventType: string): Channel[] => {
  const channels: Channel[] = [];
  if (guardian.notificationPreferences.inApp) channels.push('in_app');
  if (guardian.notificationPreferences.email && guardian.email) channels.push('email');
  if (guardian.notificationPreferences.webPush) channels.push('web_push');
  if (['attendance.student_absent','exam.schedule_published','exam.rescheduled','result.published','fee.reminder_requested','fee.payment_received'].includes(eventType) && guardian.notificationPreferences.sms) channels.push('sms');
  return channels.length ? channels : ['in_app'];
};

const parentRecipients = async (
  studentIds: string[],
  eventType: string,
  permissionField: 'viewAcademics' | 'viewAttendance' | 'viewFees' = 'viewAcademics',
): Promise<Recipient[]> => {
  if (!studentIds.length) return [];
  const links = await StudentGuardianLinkModel.find({
    studentId: { $in: studentIds },
    status: 'active',
    [`permissions.${permissionField}`]: true,
    $or: [{ endDate: { $exists: false } }, { endDate: { $gte: new Date() } }],
  }).select('guardianId');
  const guardians = await GuardianModel.find({
    _id: { $in: links.map((link) => link.guardianId) },
    userId: { $exists: true },
    status: 'active',
    isDeleted: false,
  });
  const unique = new Map<string, Recipient>();
  for (const guardian of guardians) {
    if (!guardian.userId) continue;
    unique.set(String(guardian.userId), {
      userId: String(guardian.userId),
      recipientType: 'parent',
      language: guardian.preferredLanguage,
      channels: guardianChannels(guardian, eventType),
    });
  }
  return [...unique.values()];
};

const employeeRecipient = async (employeeId: unknown): Promise<Recipient[]> => {
  if (!employeeId) return [];
  const employee = await EmployeeModel.findOne({
    _id: employeeId,
    userId: { $exists: true },
    status: { $in: ['active', 'on_leave'] },
    isDeleted: false,
  }).select('userId');
  if (!employee?.userId) return [];
  const user = await UserModel.findOne({ _id: employee.userId, status: 'active', isDeleted: false });
  if (!user) return [];
  return [{
    userId: String(user._id),
    recipientType: 'staff',
    language: user.preferredLanguage,
    channels: ['in_app', 'web_push', ...(user.email ? ['email' as const] : [])],
  }];
};

const academicAdminRecipients = async (event: OutboxEventRecord): Promise<Recipient[]> => {
  if (!event.branchId) return [];
  const roles = await RoleModel.find({
    code: { $in: ['principal', 'vice_principal', 'academic_coordinator'] },
    isDeleted: false,
  }).select('_id');
  const assignments = await UserRoleAssignmentModel.find({
    roleId: { $in: roles.map((role) => role._id) },
    branchId: event.branchId,
    isActive: true,
    $and: [
      { $or: [{ validFrom: { $exists: false } }, { validFrom: { $lte: new Date() } }] },
      { $or: [{ validUntil: { $exists: false } }, { validUntil: { $gte: new Date() } }] },
    ],
  }).select('userId');
  const users = await UserModel.find({
    _id: { $in: assignments.map((assignment) => assignment.userId) },
    status: 'active',
    isDeleted: false,
  });
  return users.map((user) => ({
    userId: String(user._id),
    recipientType: 'staff' as const,
    language: user.preferredLanguage,
    channels: ['in_app', 'web_push', ...(user.email ? ['email' as const] : [])],
  }));
};

const recipientsForEvent = async (event: OutboxEventRecord): Promise<Recipient[]> => {
  const payload = event.payload;
  switch (event.eventType) {
    case 'homework.published':
      return parentRecipients((payload.studentIds as string[] | undefined) ?? [], event.eventType, 'viewAcademics');
    case 'attendance.student_absent':
    case 'attendance.correction.approved':
      return parentRecipients(payload.studentId ? [String(payload.studentId)] : [], event.eventType, 'viewAttendance');
    case 'exam.schedule_published':
    case 'exam.rescheduled':
      return parentRecipients((payload.studentIds as string[] | undefined) ?? [], event.eventType, 'viewAcademics');
    case 'result.published':
    case 'result.correction_approved':
      return parentRecipients(payload.studentId ? [String(payload.studentId)] : [], event.eventType, 'viewAcademics');
    case 'fees.assigned':
    case 'fee.payment_received':
    case 'fee.discount_approved':
    case 'fee.refund_processed':
    case 'fee.receipt_cancelled':
    case 'fee.reminder_requested':
      return parentRecipients(payload.studentId ? [String(payload.studentId)] : [], event.eventType, 'viewFees');
    case 'marks.correction_approved':
    case 'marks.correction_rejected':
    case 'result.correction_rejected':
      return academicAdminRecipients(event);
    case 'lesson_plan.approved':
    case 'lesson_plan.rejected':
    case 'lesson_plan.revision_required':
    case 'substitution.assigned':
      return employeeRecipient(payload.teacherEmployeeId ?? payload.substituteTeacherEmployeeId);
    case 'lesson_plan.submitted':
    case 'syllabus.behind_schedule':
    case 'lecture.missed':
    case 'lecture.cancelled':
    case 'teaching_log.created':
      return academicAdminRecipients(event);
    default:
      return [];
  }
};

const deliberatelyIgnoredEvents = new Set([
  'attendance.locked',
  'substitution.conducted',
  'substitution.not_conducted',
  'substitution.cancelled',
  'lecture.conducted',
  'lecture.scheduled',
  'lecture.substituted',
  'lecture.extra_lecture',
]);

const processEvent = async (event: OutboxEventRecord) => {
  const localized = notificationMessage(event);
  if (!localized) {
    if (!deliberatelyIgnoredEvents.has(event.eventType) && event.eventType !== 'teaching_log.created') {
      throw new Error(`Unsupported outbox event type: ${event.eventType}`);
    }
    return;
  }

  const recipients = await recipientsForEvent(event);
  for (const recipient of recipients) {
    const copy = localized[recipient.language] ?? localized.en;
    const notification = await NotificationModel.findOneAndUpdate(
      {
        userId: new Types.ObjectId(recipient.userId),
        sourceType: event.aggregateType === 'homework' ? 'homework' : 'system',
        sourceId: event.aggregateId,
        notificationType: event.eventType,
      },
      {
        $setOnInsert: {
          ...(event.organisationId ? { organisationId: event.organisationId } : {}),
          ...(event.schoolId ? { schoolId: event.schoolId } : {}),
          ...(event.branchId ? { branchId: event.branchId } : {}),
          ...(event.academicYearId ? { academicYearId: event.academicYearId } : {}),
          userId: new Types.ObjectId(recipient.userId),
          recipientType: recipient.recipientType,
          language: recipient.language,
          sourceType: event.aggregateType === 'homework' ? 'homework' : 'system',
          sourceId: event.aggregateId,
          notificationType: event.eventType,
          title: copy.title,
          content: copy.content,
          channels: recipient.channels,
          requiresAcknowledgement: false,
          channelStatus: {
            inApp: recipient.channels.includes('in_app') ? 'pending' : 'skipped',
            email: recipient.channels.includes('email') ? 'pending' : 'skipped',
            sms: recipient.channels.includes('sms') ? 'pending' : 'skipped',
            webPush: recipient.channels.includes('web_push') ? 'pending' : 'skipped',
          },
          status: 'queued',
          attempts: 0,
        },
      },
      { upsert: true, new: true },
    );
    await enqueueNotificationDelivery(String(notification._id));
  }
};

export const outboxWorker = new Worker(
  OUTBOX_QUEUE_NAME,
  async (job) => {
    const event = await OutboxEventModel.findById(job.data.eventId);
    if (!event || event.status === 'completed') return;
    try {
      await processEvent(event);
      event.status = 'completed';
      event.processedAt = new Date();
      event.set('lastError', undefined);
      await event.save();
    } catch (error) {
      event.status = 'failed';
      event.lastError = error instanceof Error ? error.message : 'Outbox processing failed';
      event.availableAt = new Date(Date.now() + Math.min(60 * 60_000, 2 ** event.attempts * 30_000));
      await event.save();
      throw error;
    }
  },
  { connection: bullmqConnection, concurrency: env.BULLMQ_OUTBOX_CONCURRENCY },
);

outboxWorker.on('failed', (job, error) => {
  logger.error({ jobId: job?.id, error }, 'Outbox job failed');
});
