import type { Request, Response } from 'express';
import { ApiError } from '../../utils/apiError.js';
import { createSuccessResponse } from '../../utils/apiResponse.js';
import { recordAudit } from '../audit/audit.service.js';
import {
  cancelExamSchedule,createExamCycle,createExamSchedule,getExamSchedule,listExamCycles,listExamSchedules,
  publishExamCycle,publishExamSchedule,rescheduleExam,updateExamCycle,updateExamSchedule,
} from './examination.service.js';
const uid=(r:Request)=>{if(!r.auth)throw new ApiError(401,'Authentication is required');return String(r.auth.userId)};
export const listCycles=async(r:Request,s:Response)=>{const x=await listExamCycles(uid(r),r.query as never);s.json(createSuccessResponse({message:'Exam cycles loaded',data:x.items,meta:x,requestId:r.id}))};
export const createCycle=async(r:Request,s:Response)=>{const x=await createExamCycle(uid(r),r.body);await recordAudit(r,{action:'examCycle.create',resource:'examCycle',resourceId:String(x._id),resourceContext:x});s.status(201).json(createSuccessResponse({message:'Exam cycle created',data:x,requestId:r.id}))};
export const updateCycle=async(r:Request,s:Response)=>{const x=await updateExamCycle(uid(r),r.params.id,r.body);await recordAudit(r,{action:'examCycle.update',resource:'examCycle',resourceId:String(x._id),resourceContext:x});s.json(createSuccessResponse({message:'Exam cycle updated',data:x,requestId:r.id}))};
export const publishCycle=async(r:Request,s:Response)=>{const x=await publishExamCycle(uid(r),r.params.id);await recordAudit(r,{action:'examCycle.publish',resource:'examCycle',resourceId:String(x._id),resourceContext:x});s.json(createSuccessResponse({message:'Exam cycle published',data:x,requestId:r.id}))};
export const listSchedules=async(r:Request,s:Response)=>{const x=await listExamSchedules(uid(r),r.query as never);s.json(createSuccessResponse({message:'Exam schedules loaded',data:x.items,meta:x,requestId:r.id}))};
export const getSchedule=async(r:Request,s:Response)=>s.json(createSuccessResponse({message:'Exam schedule loaded',data:await getExamSchedule(uid(r),r.params.id),requestId:r.id}));
export const createSchedule=async(r:Request,s:Response)=>{const x=await createExamSchedule(uid(r),r.body);await recordAudit(r,{action:'examSchedule.create',resource:'examSchedule',resourceId:String(x._id),resourceContext:x});s.status(201).json(createSuccessResponse({message:'Exam schedule created',data:x,requestId:r.id}))};
export const updateSchedule=async(r:Request,s:Response)=>{const x=await updateExamSchedule(uid(r),r.params.id,r.body);await recordAudit(r,{action:'examSchedule.update',resource:'examSchedule',resourceId:String(x._id),resourceContext:x});s.json(createSuccessResponse({message:'Exam schedule updated',data:x,requestId:r.id}))};
export const publishSchedule=async(r:Request,s:Response)=>{const x=await publishExamSchedule(uid(r),r.params.id);await recordAudit(r,{action:'examSchedule.publish',resource:'examSchedule',resourceId:String(x._id),resourceContext:x});s.json(createSuccessResponse({message:'Exam schedule published',data:x,requestId:r.id}))};
export const reschedule=async(r:Request,s:Response)=>{const x=await rescheduleExam(uid(r),r.params.id,r.body);await recordAudit(r,{action:'examSchedule.reschedule',resource:'examSchedule',resourceId:String(x._id),resourceContext:x,metadata:{reason:r.body.reason}});s.json(createSuccessResponse({message:'Exam rescheduled',data:x,requestId:r.id}))};
export const cancel=async(r:Request,s:Response)=>{const x=await cancelExamSchedule(uid(r),r.params.id,String(r.body.reason));await recordAudit(r,{action:'examSchedule.cancel',resource:'examSchedule',resourceId:String(x._id),resourceContext:x,metadata:{reason:r.body.reason}});s.json(createSuccessResponse({message:'Exam schedule cancelled',data:x,requestId:r.id}))};
