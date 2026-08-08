import { Types } from 'mongoose';
import { ApiError } from '../../utils/apiError.js';
import { StudentModel } from '../students/student.model.js';
import { GuardianModel } from '../guardians/guardian.model.js';
import { StudentGuardianLinkModel } from '../guardians/studentGuardianLink.model.js';
import { assertOpenYear } from '../administration/administration.access.js';
import { assertActivityAccess, buildActivityAccessFilter } from '../phase11/phase11.access.js';
import { enqueueOutboxEvent } from '../outboxEvents/outboxEvent.service.js';
import { WarningActionModel, WarningModel, type WarningRecord } from './warning.model.js';

const oid = (value: string) => new Types.ObjectId(value);
const context = (item: WarningRecord) => ({ organisationId: String(item.organisationId), schoolId: String(item.schoolId), branchId: String(item.branchId), academicYearId: String(item.academicYearId), standardId: String(item.standardId), classId: String(item.classId), divisionId: String(item.divisionId), studentId: String(item.studentId) });
const action = async (item: WarningRecord, actedBy: string, name: string, fromStatus?: string, comment?: string) => WarningActionModel.create({ warningId: item._id, organisationId: item.organisationId, branchId: item.branchId, action: name, ...(fromStatus ? { fromStatus } : {}), toStatus: item.status, ...(comment ? { comment } : {}), actedBy: oid(actedBy) });

export const listWarnings = async (userId: string, query: Record<string, unknown>) => {
  const page = Number(query.page ?? 1), limit = Number(query.limit ?? 25);
  const filter = await buildActivityAccessFilter(userId, 'warning.view', query as never);
  Object.assign(filter, { isDeleted: false, ...(query.status ? { status: query.status } : {}), ...(query.type ? { type: query.type } : {}), ...(query.severity ? { severity: query.severity } : {}) });
  const [items,total] = await Promise.all([WarningModel.find(filter).populate('studentId','displayName enrollmentNumber').sort({ observationDate: -1 }).skip((page-1)*limit).limit(limit),WarningModel.countDocuments(filter)]);
  return { items,page,limit,total };
};

export const getWarning = async (userId: string, id: string) => {
  const item = await WarningModel.findOne({ _id: id, isDeleted: false }).populate('studentId','displayName enrollmentNumber');
  if (!item) throw new ApiError(404,'Warning was not found');
  await assertActivityAccess(userId,'warning.view',context(item));
  const history = await WarningActionModel.find({ warningId: item._id }).sort({ createdAt: 1 });
  return { warning: item, history };
};

export const createWarning = async (userId: string, data: Record<string, any>) => {
  await assertOpenYear(data);
  await assertActivityAccess(userId,'warning.create',data);
  const student = await StudentModel.findOne({ _id:data.studentId, organisationId:data.organisationId, schoolId:data.schoolId, branchId:data.branchId, currentAcademicYearId:data.academicYearId, currentStandardId:data.standardId, currentClassId:data.classId, currentDivisionId:data.divisionId, isDeleted:false });
  if (!student) throw new ApiError(404,'Student was not found in the selected academic context');
  const item = await WarningModel.create({ ...data, createdBy:oid(userId), status:'pending_review', escalationLevel:0, isDeleted:false });
  await action(item,userId,'created');
  await enqueueOutboxEvent({ organisationId:item.organisationId,schoolId:item.schoolId,branchId:item.branchId,academicYearId:item.academicYearId,eventType:'warning.created',aggregateType:'warning',aggregateId:item._id,payload:{ warningId:String(item._id),studentId:String(item.studentId),severity:item.severity } });
  return item;
};

export const reviewWarning = async (userId:string,id:string,data:{action:'approve'|'reject'|'escalate';comment:string;correctiveAction?:string;followUpDate?:Date}) => {
  const item=await WarningModel.findOne({_id:id,isDeleted:false}); if(!item)throw new ApiError(404,'Warning was not found');
  await assertActivityAccess(userId,'warning.review',context(item)); await assertOpenYear(context(item));
  if(!['pending_review','approved','acknowledged'].includes(item.status))throw new ApiError(409,'Warning is not in a reviewable state');
  const previous=item.status;
  if(data.action==='approve'){item.status='approved';item.reviewedBy=oid(userId);item.reviewedAt=new Date();item.reviewComment=data.comment;if(data.correctiveAction)item.correctiveAction=data.correctiveAction;if(data.followUpDate)item.followUpDate=data.followUpDate;}
  else if(data.action==='reject'){item.status='rejected';item.reviewedBy=oid(userId);item.reviewedAt=new Date();item.reviewComment=data.comment;}
  else {item.status='escalated';item.escalationLevel=Math.min(5,item.escalationLevel+1);item.reviewComment=data.comment;}
  await item.save(); await action(item,userId,data.action,previous,data.comment);
  if(item.status==='approved'&&item.parentNotificationRequired)await enqueueOutboxEvent({organisationId:item.organisationId,schoolId:item.schoolId,branchId:item.branchId,academicYearId:item.academicYearId,eventType:'warning.approved',aggregateType:'warning',aggregateId:item._id,payload:{warningId:String(item._id),studentId:String(item.studentId),title:item.title,severity:item.severity}});
  return item;
};

export const acknowledgeWarning = async (userId:string,id:string,comment?:string) => {
  const item=await WarningModel.findOne({_id:id,isDeleted:false});if(!item)throw new ApiError(404,'Warning was not found');await assertActivityAccess(userId,'warning.acknowledge',context(item));
  if(!['approved','escalated'].includes(item.status))throw new ApiError(409,'Only an approved warning can be acknowledged');
  const guardian=await GuardianModel.findOne({userId:oid(userId),status:'active',isDeleted:false});if(!guardian)throw new ApiError(403,'Active guardian profile is required');
  const linked=await StudentGuardianLinkModel.exists({guardianId:guardian._id,studentId:item.studentId,status:'active','permissions.receiveWarnings':true});if(!linked)throw new ApiError(404,'Warning was not found');
  const previous=item.status;item.status='acknowledged';item.acknowledgedByGuardianId=guardian._id;item.acknowledgedAt=new Date();await item.save();await action(item,userId,'acknowledged',previous,comment);return item;
};

export const resolveWarning = async (userId:string,id:string,resolutionNotes:string) => {
  const item=await WarningModel.findOne({_id:id,isDeleted:false});if(!item)throw new ApiError(404,'Warning was not found');await assertActivityAccess(userId,'warning.resolve',context(item));await assertOpenYear(context(item));
  if(!['approved','acknowledged','escalated'].includes(item.status))throw new ApiError(409,'Warning is not open for resolution');const previous=item.status;item.status='resolved';item.resolutionNotes=resolutionNotes;item.resolvedBy=oid(userId);item.resolvedAt=new Date();await item.save();await action(item,userId,'resolved',previous,resolutionNotes);return item;
};

export const warningSummary = async (userId:string,query:Record<string,unknown>) => {
  const filter=await buildActivityAccessFilter(userId,'warning.view',query as never);Object.assign(filter,{isDeleted:false});
  const rows=await WarningModel.aggregate([{ $match:filter },{$group:{_id:{status:'$status',severity:'$severity'},count:{$sum:1}}}]);
  return {total:rows.reduce((sum,row)=>sum+row.count,0),breakdown:rows};
};
