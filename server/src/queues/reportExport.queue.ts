import { Queue } from 'bullmq';
import { env } from '../config/env.js';
import { bullmqConnection } from './bullmq.connection.js';

export const REPORT_EXPORT_QUEUE_NAME=`${env.REDIS_PREFIX}-report-export`;
export const reportExportQueue=new Queue(REPORT_EXPORT_QUEUE_NAME,{
  connection:bullmqConnection,
  defaultJobOptions:{
    attempts:3,
    backoff:{type:'exponential',delay:5000},
    removeOnComplete:{age:86400,count:500},
    removeOnFail:{age:604800,count:2000},
  },
});
