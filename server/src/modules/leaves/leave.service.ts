import mongoose, { type ClientSession } from 'mongoose';
import { ApiError } from '../../utils/apiError.js';
import { currentEmployee, employeeScopedFilter, hasAdministrativeScope, oid, assertEmployeeResourceAccess, assertOpenYear } from '../administration/administration.access.js';
import { nextSequence } from '../counters/counter.service.js';
import { EmployeeModel } from '../employees/employee.model.js';
import { assertMasterAccess, contextFromRecord } from '../masterData/masterData.access.js';
import { enqueueOutboxEvent } from '../outboxEvents/outboxEvent.service.js';
import { LeaveBalanceModel, LeaveRequestModel, LeaveTypeModel } from './leave.model.js';

const tenantOf=(x:any)=>({organisationId:x.organisationId,schoolId:x.schoolId,branchId:x.branchId,...(x.academicYearId?{academicYearId:x.academicYearId}:{})});
interface Query { page:number; limit:number; organisationId?:string; schoolId?:string; branchId?:string; academicYearId?:string; employeeId?:string; status?:string; fromDate?:Date; toDate?:Date; }
const daysBetween=(a:Date,b:Date,half:boolean)=>half?0.5:Math.floor((Date.UTC(b.getUTCFullYear(),b.getUTCMonth(),b.getUTCDate())-Date.UTC(a.getUTCFullYear(),a.getUTCMonth(),a.getUTCDate()))/86400000)+1;
const inTransaction=async<T>(fn:(session:ClientSession)=>Promise<T>)=>{const session=await mongoose.startSession();try{return await session.withTransaction(()=>fn(session));}finally{await session.endSession();}};

export const listLeaveTypes=async(userId:string,q:Query)=>{await assertMasterAccess(userId,'leave.view',q);return LeaveTypeModel.find({...(q.branchId?{branchId:q.branchId}:{}),isActive:true}).sort({name:1});};
export const createLeaveType=async(userId:string,input:Record<string,any>)=>{await assertMasterAccess(userId,'leave.manage',input);const item=new LeaveTypeModel({...input,code:String(input.code).toUpperCase(),createdBy:oid(userId)});return item.save();};
export const allocateLeaveBalance=async(userId:string,input:Record<string,any>)=>{await assertMasterAccess(userId,'leave.manage',input);await assertOpenYear(input);const [employee,type]=await Promise.all([EmployeeModel.findOne({_id:input.employeeId,branchId:input.branchId,isDeleted:false}),LeaveTypeModel.findOne({_id:input.leaveTypeId,branchId:input.branchId,isActive:true})]);if(!employee||!type)throw new ApiError(422,'Employee or leave type is invalid');return LeaveBalanceModel.findOneAndUpdate({branchId:input.branchId,academicYearId:input.academicYearId,employeeId:input.employeeId,leaveTypeId:input.leaveTypeId},{$set:{allocated:input.allocated,carriedForward:input.carriedForward,updatedBy:oid(userId)},$setOnInsert:{...input,used:0,pending:0,createdBy:oid(userId)}},{upsert:true,new:true,runValidators:true});};
export const listLeaveBalances=async(userId:string,q:Query)=>{const filter=await employeeScopedFilter(userId,'leave.view',q);return LeaveBalanceModel.find(filter).populate('employeeId','displayName employeeId').populate('leaveTypeId','name code paid').sort({createdAt:-1});};

export const createLeaveRequest=async(userId:string,input:Record<string,any>)=>inTransaction(async session=>{
  await assertOpenYear(input); const own=await currentEmployee(userId); const employeeId=input.employeeId??String(own._id);
  if(String(employeeId)!==String(own._id))await assertMasterAccess(userId,'leave.manage',input);
  const [employee,type]=await Promise.all([EmployeeModel.findOne({_id:employeeId,branchId:input.branchId,status:'active',isDeleted:false}).session(session),LeaveTypeModel.findOne({_id:input.leaveTypeId,branchId:input.branchId,isActive:true}).session(session)]);
  if(!employee||!type||!type.applicableEmployeeTypes.includes(employee.employeeType))throw new ApiError(422,'Employee or leave type is invalid');
  const totalDays=daysBetween(input.startDate,input.endDate,input.dayPart!=='full_day');
  const overlap=await LeaveRequestModel.exists({employeeId:employee._id,status:{$in:['submitted','manager_approved','principal_approved','hr_verified']},startDate:{$lte:input.endDate},endDate:{$gte:input.startDate}}).session(session); if(overlap)throw new ApiError(409,'Leave dates overlap an existing request');
  const balance=await LeaveBalanceModel.findOne({branchId:input.branchId,academicYearId:input.academicYearId,employeeId:employee._id,leaveTypeId:type._id}).session(session); if(!balance)throw new ApiError(422,'Leave balance is not configured');
  if(balance.allocated+balance.carriedForward-balance.used-balance.pending<totalDays)throw new ApiError(422,'Insufficient leave balance');
  const requestNumber=await nextSequence({organisationId:oid(input.organisationId),branchId:oid(input.branchId),academicYearId:oid(input.academicYearId),key:'leave_request',prefix:'LEV-',session});
  const [request]=await LeaveRequestModel.create([{...input,employeeId:employee._id,requestNumber,totalDays,status:'submitted',substituteRequired:employee.employeeType==='teacher',reviewHistory:[{stage:'employee',action:'submitted',by:oid(userId),at:new Date()}],createdBy:oid(userId)}],{session}); if(!request)throw new ApiError(500,'Leave request could not be created');
  balance.pending+=totalDays; balance.updatedBy=oid(userId); await balance.save({session});
  await enqueueOutboxEvent({...tenantOf(request),eventType:'leave.submitted',aggregateType:'leaveRequest',aggregateId:request._id,payload:{employeeId:String(employee._id),requestNumber,totalDays,substituteRequired:request.substituteRequired}},session);
  return request;
});

export const listLeaveRequests=async(userId:string,q:Query)=>{const access=await employeeScopedFilter(userId,'leave.view',q);const clauses:any[]=[access];if(q.employeeId)clauses.push({employeeId:oid(q.employeeId)});if(q.status)clauses.push({status:q.status});if(q.fromDate||q.toDate)clauses.push({startDate:{...(q.toDate?{$lte:q.toDate}: {})},endDate:{...(q.fromDate?{$gte:q.fromDate}: {})}});const filter={$and:clauses};const[items,total]=await Promise.all([LeaveRequestModel.find(filter).populate('employeeId','displayName employeeId employeeType department').populate('leaveTypeId','name code paid').sort({createdAt:-1}).skip((q.page-1)*q.limit).limit(q.limit),LeaveRequestModel.countDocuments(filter)]);return{items,total,page:q.page,limit:q.limit};};
export const getLeaveRequest=async(userId:string,id:string)=>{const item=await LeaveRequestModel.findById(id).populate('employeeId','displayName employeeId employeeType').populate('leaveTypeId','name code paid');if(!item)throw new ApiError(404,'Leave request was not found');await assertEmployeeResourceAccess(userId,'leave.view',item.toObject());return item;};

export const reviewLeaveRequest=async(userId:string,id:string,input:{action:'approve'|'reject'|'request_revision';comment?:string})=>inTransaction(async session=>{
  const item=await LeaveRequestModel.findById(id).session(session);if(!item)throw new ApiError(404,'Leave request was not found');await assertMasterAccess(userId,'staff.leave.approve',contextFromRecord(item));
  const canAdmin=await hasAdministrativeScope(userId,'staff.leave.approve');if(!canAdmin)throw new ApiError(403,'Leave approval permission is required');
  if(!['submitted','manager_approved','principal_approved'].includes(item.status))throw new ApiError(409,'Leave request is not awaiting approval');
  const currentStage=item.status==='submitted'?'manager':item.status==='manager_approved'?'principal':'hr';
  const nextStatus=currentStage==='manager'?'manager_approved':currentStage==='principal'?'principal_approved':'hr_verified';
  const action=input.action==='request_revision'?'rejected':input.action;
  if(action==='approve')item.status=nextStatus;else item.status='rejected';
  item.reviewHistory.push({stage:currentStage,action,by:oid(userId),at:new Date(),...(input.comment?{comment:input.comment}:{})});item.updatedBy=oid(userId);
  const balance=await LeaveBalanceModel.findOne({branchId:item.branchId,academicYearId:item.academicYearId,employeeId:item.employeeId,leaveTypeId:item.leaveTypeId}).session(session);if(!balance)throw new ApiError(409,'Leave balance is missing');
  if(action!=='approve'){balance.pending=Math.max(0,balance.pending-item.totalDays);}else if(nextStatus==='hr_verified'){balance.pending=Math.max(0,balance.pending-item.totalDays);balance.used+=item.totalDays;}
  await Promise.all([item.save({session}),balance.save({session})]);
  await enqueueOutboxEvent({...tenantOf(item),eventType:`leave.${item.status}`,aggregateType:'leaveRequest',aggregateId:item._id,payload:{employeeId:String(item.employeeId),substituteRequired:item.substituteRequired,startDate:item.startDate,endDate:item.endDate}},session);
  return item;
});

export const cancelLeaveRequest=async(userId:string,id:string,reason:string)=>inTransaction(async session=>{const item=await LeaveRequestModel.findById(id).session(session);if(!item)throw new ApiError(404,'Leave request was not found');await assertEmployeeResourceAccess(userId,'leave.create',item.toObject());if(!['submitted','manager_approved','principal_approved'].includes(item.status))throw new ApiError(409,'Only pending leave can be cancelled');const balance=await LeaveBalanceModel.findOne({branchId:item.branchId,academicYearId:item.academicYearId,employeeId:item.employeeId,leaveTypeId:item.leaveTypeId}).session(session);if(balance){balance.pending=Math.max(0,balance.pending-item.totalDays);await balance.save({session});}item.status='cancelled';item.reviewHistory.push({stage:'employee',action:'cancelled',by:oid(userId),at:new Date(),comment:reason});await item.save({session});return item;});
