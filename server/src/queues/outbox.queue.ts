import { Queue } from 'bullmq';
import { env } from '../config/env.js';
import { bullmqConnection } from './bullmq.connection.js';
export const OUTBOX_QUEUE_NAME = `${env.REDIS_PREFIX}-outbox`;
export const outboxQueue = new Queue(OUTBOX_QUEUE_NAME, {
  connection: bullmqConnection,
  defaultJobOptions: { attempts: 1, removeOnComplete: { age: 86400, count: 2000 }, removeOnFail: { age: 604800, count: 5000 } },
});
export const enqueueOutboxProcessing = (eventId: string, attempt: number) =>
  outboxQueue.add('process-outbox', { eventId }, { jobId: `outbox-${eventId}-${attempt}` });
