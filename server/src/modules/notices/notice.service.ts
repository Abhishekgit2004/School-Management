import { Types, type FilterQuery } from 'mongoose';
import { ApiError } from '../../utils/apiError.js';
import { ClassModel } from '../classes/class.model.js';
import { DivisionModel } from '../divisions/division.model.js';
import { EmployeeModel } from '../employees/employee.model.js';
import { GuardianModel, type GuardianRecord } from '../guardians/guardian.model.js';
import { StudentGuardianLinkModel } from '../guardians/studentGuardianLink.model.js';
import { assertMasterAccess } from '../masterData/masterData.access.js';
import { getResolvedAssignments } from '../permissions/permission.service.js';
import { NotificationModel } from '../notifications/notification.model.js';
import { StandardModel } from '../standards/standard.model.js';
import { StudentEnrollmentModel } from '../studentEnrollments/studentEnrollment.model.js';
import { UserModel } from '../users/user.model.js';
import { enqueueNotificationDelivery, enqueueNoticeDispatch } from '../../queues/notification.queue.js';
import {
  NoticeModel,
  type LocalizedContent,
  type NoticeRecord,
  DELIVERY_CHANNELS,
} from './notice.model.js';

interface ListQuery {
  page: number;
  limit: number;
  organisationId?: string;
  schoolId?: string;
  branchId?: string;
  academicYearId?: string;
  noticeType?: string;
  status?: string;
  fromDate?: Date;
  toDate?: Date;
  search?: string;
}

type Channel = typeof DELIVERY_CHANNELS[number];
type Recipient = {
  userId: Types.ObjectId;
  guardian?: GuardianRecord;
};

const contextOf = (notice: NoticeRecord) => ({
  organisationId: String(notice.organisationId),
  ...(notice.schoolId ? { schoolId: String(notice.schoolId) } : {}),
  ...(notice.branchId ? { branchId: String(notice.branchId) } : {}),
  ...(notice.academicYearId ? { academicYearId: String(notice.academicYearId) } : {}),
});

const localizedText = (
  value: LocalizedContent,
  language: 'en' | 'hi' | 'mr',
  fallback: 'en' | 'hi' | 'mr',
) => value[language] ?? value[fallback] ?? value.en;

const parentNoticeIds = async (userId: string) => {
  const notifications = await NotificationModel.find({
    userId: new Types.ObjectId(userId),
    sourceType: 'notice',
  }).distinct('sourceId');
  return notifications;
};

const buildNoticeAccessFilter = async (
  userId: string,
  query: ListQuery,
): Promise<FilterQuery<NoticeRecord>> => {
  const assignments = await getResolvedAssignments(userId);
  const clauses: FilterQuery<NoticeRecord>[] = [];
  for (const assignment of assignments) {
    const grant = assignment.permissions.find((item) => item.code === 'notification.view');
    if (!grant?.scopes.includes(assignment.scopeType)) continue;
    const requested = {
      ...(query.organisationId ? { organisationId: new Types.ObjectId(query.organisationId) } : {}),
      ...(query.schoolId ? { schoolId: new Types.ObjectId(query.schoolId) } : {}),
      ...(query.branchId ? { branchId: new Types.ObjectId(query.branchId) } : {}),
      ...(query.academicYearId ? { academicYearId: new Types.ObjectId(query.academicYearId) } : {}),
    };
    if (assignment.scopeType === 'platform') {
      clauses.push(requested);
      continue;
    }
    if (assignment.scopeType === 'all_branches' && assignment.organisationId) {
      clauses.push({ ...requested, organisationId: new Types.ObjectId(assignment.organisationId) });
      continue;
    }
    if (assignment.scopeType === 'complete_school' && assignment.schoolId) {
      clauses.push({ ...requested, schoolId: new Types.ObjectId(assignment.schoolId) });
      continue;
    }
    if (assignment.scopeType === 'complete_branch' && assignment.branchId) {
      clauses.push({ ...requested, branchId: new Types.ObjectId(assignment.branchId) });
      continue;
    }
    if (!assignment.branchId) continue;
    const targeted: FilterQuery<NoticeRecord>[] = [
      { createdBy: new Types.ObjectId(userId) },
      { targetType: { $in: ['organisation', 'school', 'branch', 'teachers', 'staff'] }, status: 'sent' },
    ];
    if (assignment.standardIds.length) {
      targeted.push({ targetType: 'standard', status: 'sent', standardIds: { $in: assignment.standardIds.map((id) => new Types.ObjectId(id)) } });
    }
    if (assignment.classIds.length) {
      targeted.push({ targetType: 'class', status: 'sent', classIds: { $in: assignment.classIds.map((id) => new Types.ObjectId(id)) } });
    }
    if (assignment.divisionIds.length) {
      targeted.push({ targetType: 'division', status: 'sent', divisionIds: { $in: assignment.divisionIds.map((id) => new Types.ObjectId(id)) } });
    }
    clauses.push({
      ...requested,
      branchId: new Types.ObjectId(assignment.branchId),
      ...(assignment.academicYearId ? { academicYearId: new Types.ObjectId(assignment.academicYearId) } : {}),
      $or: targeted,
    });
  }
  if (!clauses.length) throw new ApiError(403, 'No accessible notification scope is assigned');
  return clauses.length === 1 ? clauses[0]! : { $or: clauses };
};

export const listNotices = async (userId: string, query: ListQuery) => {
  const user = await UserModel.findOne({ _id: userId, status: 'active', isDeleted: false }).select('accountType');
  if (!user) throw new ApiError(401, 'Authentication is required');

  let access: FilterQuery<NoticeRecord>;
  if (user.accountType === 'parent') {
    const ids = await parentNoticeIds(userId);
    access = { _id: { $in: ids }, status: 'sent' };
  } else {
    access = await buildNoticeAccessFilter(userId, query);
  }

  const filters: FilterQuery<NoticeRecord> = { $and: [access, { isDeleted: false }] };
  if (query.noticeType) filters.noticeType = query.noticeType;
  if (query.status && user.accountType !== 'parent') filters.status = query.status;
  if (query.fromDate || query.toDate) {
    filters.createdAt = {
      ...(query.fromDate ? { $gte: query.fromDate } : {}),
      ...(query.toDate ? { $lte: query.toDate } : {}),
    };
  }
  if (query.search) {
    filters.$or = [
      { 'title.en': { $regex: query.search, $options: 'i' } },
      { 'title.hi': { $regex: query.search, $options: 'i' } },
      { 'title.mr': { $regex: query.search, $options: 'i' } },
      { 'content.en': { $regex: query.search, $options: 'i' } },
    ];
  }

  const [items, total] = await Promise.all([
    NoticeModel.find(filters)
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
    NoticeModel.countDocuments(filters),
  ]);
  return { items, total, page: query.page, limit: query.limit, pages: Math.ceil(total / query.limit) };
};

export const getNotice = async (userId: string, id: string) => {
  const notice = await NoticeModel.findOne({ _id: id, isDeleted: false });
  if (!notice) throw new ApiError(404, 'Notice was not found');
  const user = await UserModel.findOne({ _id: userId, status: 'active', isDeleted: false }).select('accountType');
  if (!user) throw new ApiError(404, 'Notice was not found');
  if (user.accountType === 'parent') {
    const delivered = await NotificationModel.exists({ userId, sourceType: 'notice', sourceId: notice._id });
    if (!delivered || notice.status !== 'sent') throw new ApiError(404, 'Notice was not found');
  } else {
    const access = await buildNoticeAccessFilter(userId, {
      page: 1,
      limit: 1,
      organisationId: String(notice.organisationId),
      ...(notice.schoolId ? { schoolId: String(notice.schoolId) } : {}),
      ...(notice.branchId ? { branchId: String(notice.branchId) } : {}),
      ...(notice.academicYearId ? { academicYearId: String(notice.academicYearId) } : {}),
    });
    const accessible = await NoticeModel.exists({ _id: notice._id, $and: [access] });
    if (!accessible) throw new ApiError(404, 'Notice was not found');
  }
  return notice;
};

const assertTargetReferences = async (input: Record<string, unknown>) => {
  const organisationId = input.organisationId;
  const schoolId = input.schoolId;
  const branchId = input.branchId;
  const academicYearId = input.academicYearId;
  const targetType = String(input.targetType ?? '');

  const base = {
    ...(organisationId ? { organisationId } : {}),
    ...(schoolId ? { schoolId } : {}),
    ...(branchId ? { branchId } : {}),
    ...(academicYearId ? { academicYearId } : {}),
    isDeleted: false,
  };

  if (targetType === 'standard') {
    const ids = (input.standardIds as unknown[] | undefined) ?? [];
    if ((await StandardModel.countDocuments({ ...base, _id: { $in: ids } })) !== ids.length) {
      throw new ApiError(422, 'One or more standards do not belong to the selected context');
    }
  }
  if (targetType === 'class') {
    const ids = (input.classIds as unknown[] | undefined) ?? [];
    if ((await ClassModel.countDocuments({ ...base, _id: { $in: ids } })) !== ids.length) {
      throw new ApiError(422, 'One or more classes do not belong to the selected context');
    }
  }
  if (targetType === 'division') {
    const ids = (input.divisionIds as unknown[] | undefined) ?? [];
    if ((await DivisionModel.countDocuments({ ...base, _id: { $in: ids } })) !== ids.length) {
      throw new ApiError(422, 'One or more divisions do not belong to the selected context');
    }
  }
  if (targetType === 'selected_students') {
    const ids = (input.studentIds as unknown[] | undefined) ?? [];
    const enrollmentFilter = {
      ...(organisationId ? { organisationId } : {}),
      ...(schoolId ? { schoolId } : {}),
      ...(branchId ? { branchId } : {}),
      ...(academicYearId ? { academicYearId } : {}),
      studentId: { $in: ids },
      status: 'active',
      isDeleted: false,
    };
    const found = await StudentEnrollmentModel.distinct('studentId', enrollmentFilter);
    if (found.length !== ids.length) {
      throw new ApiError(422, 'One or more students do not belong to the selected context');
    }
  }
  if (targetType === 'selected_parents') {
    const ids = (input.guardianIds as unknown[] | undefined) ?? [];
    const guardianFilter = {
      ...(organisationId ? { organisationId } : {}),
      ...(schoolId ? { schoolId } : {}),
      ...(branchId ? { branchId } : {}),
      _id: { $in: ids },
      isDeleted: false,
    };
    if ((await GuardianModel.countDocuments(guardianFilter)) !== ids.length) {
      throw new ApiError(422, 'One or more parents do not belong to the selected context');
    }
  }
};

const assertNoticeAuthoringAccess = async (
  userId: string,
  permission: string,
  input: Record<string, unknown>,
) => {
  const base = {
    organisationId: String(input.organisationId),
    ...(input.schoolId ? { schoolId: String(input.schoolId) } : {}),
    ...(input.branchId ? { branchId: String(input.branchId) } : {}),
    ...(input.academicYearId ? { academicYearId: String(input.academicYearId) } : {}),
  };
  const targetType = String(input.targetType ?? '');
  if (targetType === 'standard') {
    const records = await StandardModel.find({ _id: { $in: (input.standardIds as unknown[] | undefined) ?? [] }, isDeleted: false });
    for (const record of records) await assertMasterAccess(userId, permission, { ...base, standardId: String(record._id) });
    return;
  }
  if (targetType === 'class') {
    const records = await ClassModel.find({ _id: { $in: (input.classIds as unknown[] | undefined) ?? [] }, isDeleted: false });
    for (const record of records) await assertMasterAccess(userId, permission, { ...base, standardId: String(record.standardId), classId: String(record._id) });
    return;
  }
  if (targetType === 'division') {
    const records = await DivisionModel.find({ _id: { $in: (input.divisionIds as unknown[] | undefined) ?? [] }, isDeleted: false });
    for (const record of records) await assertMasterAccess(userId, permission, { ...base, standardId: String(record.standardId), classId: String(record.classId), divisionId: String(record._id) });
    return;
  }
  if (targetType === 'selected_students') {
    const records = await StudentEnrollmentModel.find({
      studentId: { $in: (input.studentIds as unknown[] | undefined) ?? [] },
      ...(input.academicYearId ? { academicYearId: input.academicYearId } : {}),
      status: 'active',
      isDeleted: false,
    });
    for (const record of records) await assertMasterAccess(userId, permission, { ...base, standardId: String(record.standardId), classId: String(record.classId), divisionId: String(record.divisionId) });
    return;
  }
  await assertMasterAccess(userId, permission, base);
};

export const createNotice = async (userId: string, input: Record<string, unknown>) => {
  await assertTargetReferences(input);
  await assertNoticeAuthoringAccess(userId, 'notification.create', input);
  const scheduledAt = input.scheduledAt as Date | undefined;
  return NoticeModel.create({
    ...input,
    status: scheduledAt && scheduledAt > new Date() ? 'scheduled' : 'draft',
    createdBy: new Types.ObjectId(userId),
    isDeleted: false,
  });
};

export const updateNotice = async (
  userId: string,
  id: string,
  input: Record<string, unknown>,
) => {
  const notice = await NoticeModel.findOne({ _id: id, isDeleted: false });
  if (!notice) throw new ApiError(404, 'Notice was not found');
  if (!['draft', 'scheduled'].includes(notice.status)) {
    throw new ApiError(409, 'Only draft or scheduled notices can be edited');
  }
  if (input.version !== undefined && notice.version !== input.version) {
    throw new ApiError(409, 'Notice changed since it was loaded');
  }

  const merged = {
    organisationId: notice.organisationId,
    schoolId: notice.schoolId,
    branchId: notice.branchId,
    academicYearId: notice.academicYearId,
    targetType: notice.targetType,
    standardIds: notice.standardIds,
    classIds: notice.classIds,
    divisionIds: notice.divisionIds,
    studentIds: notice.studentIds,
    guardianIds: notice.guardianIds,
    ...input,
  };
  await assertTargetReferences(merged);
  await assertNoticeAuthoringAccess(userId, 'notification.create', merged);

  const { version: _expectedVersion, ...changes } = input;
  Object.assign(notice, changes, { updatedBy: new Types.ObjectId(userId) });
  notice.status = notice.scheduledAt && notice.scheduledAt > new Date() ? 'scheduled' : 'draft';
  await notice.save();
  return notice;
};

export const approveNotice = async (userId: string, id: string) => {
  const notice = await NoticeModel.findOne({ _id: id, isDeleted: false });
  if (!notice) throw new ApiError(404, 'Notice was not found');
  await assertMasterAccess(userId, 'notification.approve', contextOf(notice));
  if (!['draft', 'scheduled'].includes(notice.status)) {
    throw new ApiError(409, 'Notice cannot be approved in its current state');
  }
  notice.status = 'approved';
  notice.approvedAt = new Date();
  notice.approvedBy = new Types.ObjectId(userId);
  await notice.save();
  return notice;
};

export const queueNotice = async (userId: string, id: string) => {
  const notice = await NoticeModel.findOne({ _id: id, isDeleted: false });
  if (!notice) throw new ApiError(404, 'Notice was not found');
  await assertMasterAccess(userId, 'notification.send', contextOf(notice));
  if (notice.status !== 'approved') throw new ApiError(409, 'Notice must be approved before sending');
  notice.status = 'queued';
  await notice.save();
  const delay = Math.max(0, (notice.scheduledAt?.getTime() ?? Date.now()) - Date.now());
  await enqueueNoticeDispatch(String(notice._id), delay);
  return notice;
};

export const cancelNotice = async (userId: string, id: string) => {
  const notice = await NoticeModel.findOne({ _id: id, isDeleted: false });
  if (!notice) throw new ApiError(404, 'Notice was not found');
  await assertMasterAccess(userId, 'notification.send', contextOf(notice));
  if (['sent', 'cancelled'].includes(notice.status)) {
    throw new ApiError(409, 'Notice can no longer be cancelled');
  }
  notice.status = 'cancelled';
  notice.cancelledAt = new Date();
  await notice.save();
  return notice;
};

const addGuardianRecipients = async (
  recipients: Map<string, Recipient>,
  guardianFilter: Record<string, unknown>,
) => {
  const guardians = await GuardianModel.find({
    ...guardianFilter,
    userId: { $exists: true },
    status: 'active',
    isDeleted: false,
  });
  for (const guardian of guardians) {
    if (guardian.userId) recipients.set(String(guardian.userId), { userId: guardian.userId, guardian });
  }
};

const recipientUsers = async (notice: NoticeRecord): Promise<Recipient[]> => {
  const recipients = new Map<string, Recipient>();

  if (['organisation', 'school', 'branch'].includes(notice.targetType)) {
    const userFilter: Record<string, unknown> = {
      organisationId: notice.organisationId,
      status: 'active',
      isDeleted: false,
    };
    if (notice.targetType !== 'organisation' && notice.schoolId) userFilter.schoolId = notice.schoolId;
    if (notice.targetType === 'branch' && notice.branchId) userFilter.branchId = notice.branchId;
    const users = await UserModel.find(userFilter).select('_id');
    users.forEach((user) => recipients.set(String(user._id), { userId: user._id }));

    const linkFilter: Record<string, unknown> = {
      organisationId: notice.organisationId,
      status: 'active',
    };
    if (notice.targetType !== 'organisation' && notice.schoolId) linkFilter.schoolId = notice.schoolId;
    if (notice.targetType === 'branch' && notice.branchId) linkFilter.branchId = notice.branchId;
    const links = await StudentGuardianLinkModel.find(linkFilter).select('guardianId');
    await addGuardianRecipients(recipients, { _id: { $in: links.map((link) => link.guardianId) } });
  }

  if (['standard', 'class', 'division', 'selected_students'].includes(notice.targetType)) {
    const enrollmentFilter: Record<string, unknown> = {
      organisationId: notice.organisationId,
      schoolId: notice.schoolId,
      branchId: notice.branchId,
      academicYearId: notice.academicYearId,
      status: 'active',
      isDeleted: false,
    };
    if (notice.standardIds.length) enrollmentFilter.standardId = { $in: notice.standardIds };
    if (notice.classIds.length) enrollmentFilter.classId = { $in: notice.classIds };
    if (notice.divisionIds.length) enrollmentFilter.divisionId = { $in: notice.divisionIds };
    if (notice.studentIds.length) enrollmentFilter.studentId = { $in: notice.studentIds };
    const enrollments = await StudentEnrollmentModel.find(enrollmentFilter).select('studentId');
    const links = await StudentGuardianLinkModel.find({
      studentId: { $in: enrollments.map((enrollment) => enrollment.studentId) },
      status: 'active',
    }).select('guardianId');
    await addGuardianRecipients(recipients, { _id: { $in: links.map((link) => link.guardianId) } });
  }

  if (notice.targetType === 'selected_parents') {
    await addGuardianRecipients(recipients, { _id: { $in: notice.guardianIds } });
  }

  if (notice.targetType === 'teachers' || notice.targetType === 'staff') {
    const employees = await EmployeeModel.find({
      organisationId: notice.organisationId,
      schoolId: notice.schoolId,
      branchId: notice.branchId,
      employeeType: notice.targetType === 'teachers' ? 'teacher' : 'staff',
      userId: { $exists: true },
      status: { $in: ['active', 'on_leave'] },
      isDeleted: false,
    }).select('userId');
    employees.forEach((employee) => {
      if (employee.userId) recipients.set(String(employee.userId), { userId: employee.userId });
    });
  }

  return [...recipients.values()];
};

const preferredChannels = (
  requested: Channel[],
  recipient: Recipient,
  user: { email?: string; mobileNumber?: string },
): Channel[] => {
  if (!recipient.guardian) {
    return requested.filter(
      (channel) => channel === 'in_app' || channel === 'web_push' || (channel === 'email' && user.email) || (channel === 'sms' && user.mobileNumber),
    );
  }

  const preferences = recipient.guardian.notificationPreferences;
  return requested.filter((channel) => {
    if (channel === 'in_app') return preferences.inApp;
    if (channel === 'email') return preferences.email && Boolean(user.email);
    if (channel === 'sms') return preferences.sms && Boolean(user.mobileNumber);
    return preferences.webPush;
  });
};

export const dispatchNotice = async (id: string) => {
  const notice = await NoticeModel.findOne({ _id: id, status: 'queued', isDeleted: false });
  if (!notice) return;

  const recipientRecords = await recipientUsers(notice);
  const users = await UserModel.find({
    _id: { $in: recipientRecords.map((recipient) => recipient.userId) },
    status: 'active',
    isDeleted: false,
  });
  const recipientMap = new Map(recipientRecords.map((recipient) => [String(recipient.userId), recipient]));

  const operations = users.flatMap((user) => {
    const recipient = recipientMap.get(String(user._id));
    if (!recipient) return [];
    const language = recipient.guardian?.preferredLanguage ?? user.preferredLanguage;
    const channels = preferredChannels(notice.channels, recipient, user);
    if (!channels.length) return [];
    return [{
      updateOne: {
        filter: {
          userId: user._id,
          sourceType: 'notice',
          sourceId: notice._id,
          notificationType: notice.noticeType,
        },
        update: {
          $setOnInsert: {
            organisationId: notice.organisationId,
            ...(notice.schoolId ? { schoolId: notice.schoolId } : {}),
            ...(notice.branchId ? { branchId: notice.branchId } : {}),
            ...(notice.academicYearId ? { academicYearId: notice.academicYearId } : {}),
            userId: user._id,
            recipientType: user.accountType === 'parent' ? 'parent' : user.accountType === 'super_admin' ? 'super_admin' : 'staff',
            language,
            sourceType: 'notice',
            sourceId: notice._id,
            notificationType: notice.noticeType,
            title: localizedText(notice.title, language, notice.defaultLanguage),
            content: localizedText(notice.content, language, notice.defaultLanguage),
            channels,
            requiresAcknowledgement: notice.requireAcknowledgement,
            channelStatus: {
              inApp: channels.includes('in_app') ? 'pending' : 'skipped',
              email: channels.includes('email') ? 'pending' : 'skipped',
              sms: channels.includes('sms') ? 'pending' : 'skipped',
              webPush: channels.includes('web_push') ? 'pending' : 'skipped',
            },
            status: 'queued',
            attempts: 0,
          },
        },
        upsert: true,
      },
    }];
  });

  if (operations.length) await NotificationModel.bulkWrite(operations);
  const notifications = await NotificationModel.find({ sourceType: 'notice', sourceId: notice._id });
  await Promise.all(notifications.map((notification) => enqueueNotificationDelivery(String(notification._id))));
  notice.status = 'sent';
  notice.sentAt = new Date();
  await notice.save();
  return { recipientCount: notifications.length };
};
