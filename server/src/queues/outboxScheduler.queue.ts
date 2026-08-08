import { Queue } from 'bullmq';
import { env } from '../config/env.js';
import { bullmqConnection } from './bullmq.connection.js';
export const OUTBOX_SCHEDULER_QUEUE_NAME = `${env.REDIS_PREFIX}-outbox-scheduler`;
export const outboxSchedulerQueue = new Queue(OUTBOX_SCHEDULER_QUEUE_NAME, {
  connection: bullmqConnection,
});
export const ensureOutboxSchedule = async () =>
  outboxSchedulerQueue.upsertJobScheduler(
    'outbox-scan',
    { every: 10000 },
    { name: 'scan-outbox', data: {}, opts: { removeOnComplete: 100, removeOnFail: 100 } },
  );
