import { Queue } from 'bullmq';import { env } from '../config/env.js';import { bullmqConnection } from './bullmq.connection.js';
export const NOTIFICATION_QUEUE_NAME=`${env.REDIS_PREFIX}-notifications`;
export const notificationQueue=new Queue(NOTIFICATION_QUEUE_NAME,{connection:bullmqConnection,defaultJobOptions:{attempts:5,backoff:{type:'exponential',delay:2000},removeOnComplete:{age:86400,count:1000},removeOnFail:{age:604800,count:5000}}});
export const enqueueNotificationDelivery=async(notificationId:string,delay=0)=>notificationQueue.add('deliver-notification',{notificationId},{jobId:`notification-${notificationId}`,delay});
export const enqueueNoticeDispatch=async(noticeId:string,delay=0)=>notificationQueue.add('dispatch-notice',{noticeId},{jobId:`notice-${noticeId}`,delay});
