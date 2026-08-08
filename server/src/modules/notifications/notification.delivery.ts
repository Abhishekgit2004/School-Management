import webpush from 'web-push';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { sendMail } from '../../config/mailer.js';
import { sendSms } from '../../config/sms.js';
import { getSocketServer } from '../../config/socket.js';
import { UserModel } from '../users/user.model.js';
import { NotificationModel, PushSubscriptionModel } from './notification.model.js';

if (env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
}

export const deliverNotification = async (id: string) => {
  const notification = await NotificationModel.findById(id);
  if (!notification) return;
  const userState = ['read', 'acknowledged'].includes(notification.status)
    ? notification.status
    : null;

  const user = await UserModel.findOne({
    _id: notification.userId,
    isDeleted: false,
    status: 'active',
  });
  if (!user) {
    notification.status = 'failed';
    notification.lastError = 'Recipient account is inactive';
    await notification.save();
    return notification;
  }

  notification.attempts += 1;
  let delivered = false;
  let attempted = false;

  try {
    if (notification.channels.includes('in_app')) {
      attempted = true;
      if (notification.channelStatus.inApp !== 'delivered') {
        notification.channelStatus.inApp = 'delivered';
        try {
          getSocketServer()
            .to(`user:${String(notification.userId)}`)
            .emit('notification:new', {
              id: String(notification._id),
              type: notification.notificationType,
              title: notification.title,
              content: notification.content,
              requiresAcknowledgement: notification.requiresAcknowledgement,
              createdAt: notification.createdAt,
            });
        } catch (error) {
          logger.debug({ error }, 'Socket server unavailable while delivering notification');
        }
      }
      delivered = true;
    } else {
      notification.channelStatus.inApp = 'skipped';
    }

    if (notification.channels.includes('email') && user.email) {
      attempted = true;
      if (notification.channelStatus.email !== 'delivered') {
        await sendMail({ to: user.email, subject: notification.title, text: notification.content });
        notification.channelStatus.email = 'delivered';
      }
      delivered = true;
    } else {
      notification.channelStatus.email = 'skipped';
    }

    if (notification.channels.includes('sms') && user.mobileNumber) {
      attempted = true;
      if (notification.channelStatus.sms !== 'delivered') {
        const result = await sendSms({ to: user.mobileNumber, message: notification.content });
        notification.channelStatus.sms = result === 'delivered' ? 'delivered' : 'skipped';
      }
      delivered ||= notification.channelStatus.sms === 'delivered';
    } else {
      notification.channelStatus.sms = 'skipped';
    }

    if (
      notification.channels.includes('web_push') &&
      env.VAPID_PUBLIC_KEY &&
      env.VAPID_PRIVATE_KEY
    ) {
      attempted = true;
      if (notification.channelStatus.webPush !== 'delivered') {
        const subscriptions = await PushSubscriptionModel.find({
          userId: notification.userId,
          isActive: true,
        });
        let pushed = false;
        for (const subscription of subscriptions) {
          try {
            await webpush.sendNotification(
              {
                endpoint: subscription.endpoint,
                keys: { p256dh: subscription.p256dh, auth: subscription.auth },
              },
              JSON.stringify({
                title: notification.title,
                body: notification.content,
                url: '/notifications',
                notificationId: String(notification._id),
              }),
            );
            pushed = true;
          } catch (error: unknown) {
            const statusCode =
              typeof error === 'object' && error && 'statusCode' in error
                ? Number((error as { statusCode: unknown }).statusCode)
                : 0;
            if (statusCode === 404 || statusCode === 410) {
              subscription.isActive = false;
              await subscription.save();
            } else {
              throw error;
            }
          }
        }
        notification.channelStatus.webPush = pushed ? 'delivered' : 'skipped';
      }
      delivered ||= notification.channelStatus.webPush === 'delivered';
    } else {
      notification.channelStatus.webPush = 'skipped';
    }

    notification.status = userState ?? (delivered ? 'delivered' : 'sent');
    notification.set('lastError', undefined);
    await notification.save();
    return notification;
  } catch (error) {
    notification.status = 'failed';
    notification.lastError =
      error instanceof Error ? error.message : 'Notification delivery failed';
    await notification.save();
    throw error;
  }
};
