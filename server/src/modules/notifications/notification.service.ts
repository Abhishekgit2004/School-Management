import { Types } from 'mongoose';
import { ApiError } from '../../utils/apiError.js';
import { NotificationModel, PushSubscriptionModel } from './notification.model.js';

interface ListQuery {
  page: number;
  limit: number;
  status?: string;
  unreadOnly?: boolean;
}

export const listMyNotifications = async (userId: string, query: ListQuery) => {
  const filter: Record<string, unknown> = { userId: new Types.ObjectId(userId) };
  if (query.status) filter.status = query.status;
  if (query.unreadOnly) filter.status = { $in: ['queued', 'sent', 'delivered', 'failed'] };
  const unreadFilter = {
    userId: new Types.ObjectId(userId),
    status: { $in: ['queued', 'sent', 'delivered', 'failed'] },
  };
  const [items, total, unread] = await Promise.all([
    NotificationModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
    NotificationModel.countDocuments(filter),
    NotificationModel.countDocuments(unreadFilter),
  ]);
  return { items, total, unread, page: query.page, limit: query.limit, pages: Math.ceil(total / query.limit) };
};

const ownNotification = async (userId: string, id: string) => {
  const notification = await NotificationModel.findOne({ _id: id, userId });
  if (!notification) throw new ApiError(404, 'Notification was not found');
  return notification;
};

export const markRead = async (userId: string, id: string) => {
  const notification = await ownNotification(userId, id);
  if (notification.status !== 'acknowledged') {
    notification.status = 'read';
    notification.readAt ??= new Date();
    await notification.save();
  }
  return notification;
};

export const acknowledge = async (userId: string, id: string) => {
  const notification = await ownNotification(userId, id);
  if (!notification.requiresAcknowledgement) {
    throw new ApiError(409, 'This notification does not require acknowledgement');
  }
  notification.status = 'acknowledged';
  notification.readAt ??= new Date();
  notification.acknowledgedAt = new Date();
  await notification.save();
  return notification;
};

export const markAllRead = async (userId: string) =>
  NotificationModel.updateMany(
    { userId, status: { $in: ['queued', 'sent', 'delivered', 'failed'] } },
    { $set: { status: 'read', readAt: new Date() } },
  );

export const savePushSubscription = async (
  userId: string,
  input: { endpoint: string; keys: { p256dh: string; auth: string }; deviceLabel?: string },
  userAgent?: string,
) =>
  PushSubscriptionModel.findOneAndUpdate(
    { userId, endpoint: input.endpoint },
    {
      $set: {
        p256dh: input.keys.p256dh,
        auth: input.keys.auth,
        ...(input.deviceLabel ? { deviceLabel: input.deviceLabel } : {}),
        ...(userAgent ? { userAgent } : {}),
        isActive: true,
      },
    },
    { upsert: true, new: true },
  );

export const removePushSubscription = async (userId: string, endpoint: string) =>
  PushSubscriptionModel.updateOne({ userId, endpoint }, { $set: { isActive: false } });
