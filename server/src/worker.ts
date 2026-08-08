import { connectDatabase, disconnectDatabase } from './config/database.js';
import { logger } from './config/logger.js';
import { notificationQueue } from './queues/notification.queue.js';
import { outboxQueue } from './queues/outbox.queue.js';
import { reportExportQueue } from './queues/reportExport.queue.js';
import { cleanupExpiredReportExports } from './modules/reports/report.service.js';
import { ensureFeeReminderSchedule, feeReminderQueue } from './queues/feeReminder.queue.js';
import {
  ensureOutboxSchedule,
  outboxSchedulerQueue,
} from './queues/outboxScheduler.queue.js';

await connectDatabase();
await Promise.all([ensureOutboxSchedule(),ensureFeeReminderSchedule()]);

const [{ notificationWorker }, { outboxWorker }, { outboxSchedulerWorker }, { feeReminderWorker }, { reportExportWorker }] = await Promise.all([
  import('./jobs/notification.worker.js'),
  import('./jobs/outbox.worker.js'),
  import('./jobs/outbox.scheduler.js'),
  import('./jobs/feeReminder.worker.js'),
  import('./jobs/reportExport.worker.js'),
]);

const reportCleanupTimer=setInterval(()=>void cleanupExpiredReportExports().catch(error=>logger.error({error},'Expired report cleanup failed')),60*60*1000);reportCleanupTimer.unref();
void cleanupExpiredReportExports().catch(error=>logger.error({error},'Initial expired report cleanup failed'));

logger.info('Communication, finance, and report workers started');

let shuttingDown = false;
const shutdown = async (signal: string) => {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'Worker shutdown started');
  clearInterval(reportCleanupTimer);
  await Promise.allSettled([
    notificationWorker.close(),
    outboxWorker.close(),
    outboxSchedulerWorker.close(),
    feeReminderWorker.close(),
    reportExportWorker.close(),
    notificationQueue.close(),
    outboxQueue.close(),
    outboxSchedulerQueue.close(),
    feeReminderQueue.close(),
    reportExportQueue.close(),
  ]);
  await disconnectDatabase();
  logger.info('Communication worker shutdown completed');
};

process.on('SIGINT', () => void shutdown('SIGINT').finally(() => process.exit(0)));
process.on('SIGTERM', () => void shutdown('SIGTERM').finally(() => process.exit(0)));
