import { Worker } from 'bullmq';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { OutboxEventModel } from '../modules/outboxEvents/outboxEvent.model.js';
import { bullmqConnection } from '../queues/bullmq.connection.js';
import { enqueueOutboxProcessing } from '../queues/outbox.queue.js';
import { OUTBOX_SCHEDULER_QUEUE_NAME } from '../queues/outboxScheduler.queue.js';

const PROCESSING_LEASE_MS = 5 * 60 * 1000;

export const outboxSchedulerWorker = new Worker(
  OUTBOX_SCHEDULER_QUEUE_NAME,
  async () => {
    let queued = 0;
    for (let index = 0; index < 200; index += 1) {
      const now = new Date();
      const staleBefore = new Date(now.getTime() - PROCESSING_LEASE_MS);
      const event = await OutboxEventModel.findOneAndUpdate(
        {
          attempts: { $lt: 10 },
          $or: [
            { status: { $in: ['pending', 'failed'] }, availableAt: { $lte: now } },
            { status: 'processing', updatedAt: { $lte: staleBefore } },
          ],
        },
        {
          $set: { status: 'processing', availableAt: now },
          $inc: { attempts: 1 },
        },
        { sort: { createdAt: 1 }, new: true },
      );
      if (!event) break;

      try {
        await enqueueOutboxProcessing(String(event._id), event.attempts);
        queued += 1;
      } catch (error) {
        event.status = 'failed';
        event.lastError = error instanceof Error ? error.message : 'Failed to enqueue outbox event';
        event.availableAt = new Date(Date.now() + 30_000);
        await event.save();
        throw error;
      }
    }
    return { queued };
  },
  { connection: bullmqConnection, concurrency: 1 },
);

outboxSchedulerWorker.on('failed', (job, error) =>
  logger.error({ jobId: job?.id, error }, 'Outbox scheduler failed'),
);
