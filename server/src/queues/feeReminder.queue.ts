import{Queue}from'bullmq';import{env}from'../config/env.js';import{bullmqConnection}from'./bullmq.connection.js';
export const FEE_REMINDER_QUEUE_NAME=`${env.REDIS_PREFIX}-fee-reminders`;
export const feeReminderQueue=new Queue(FEE_REMINDER_QUEUE_NAME,{connection:bullmqConnection});
export const ensureFeeReminderSchedule=async()=>feeReminderQueue.upsertJobScheduler('fee-reminder-scan',{every:60*60*1000},{name:'scan-fee-reminders',data:{},opts:{removeOnComplete:100,removeOnFail:100}});
