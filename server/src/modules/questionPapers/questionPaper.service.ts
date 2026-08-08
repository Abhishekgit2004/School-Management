import { Types, type FilterQuery } from 'mongoose';
import { ApiError } from '../../utils/apiError.js';
import { ExamScheduleModel } from '../examinations/examination.model.js';
import { FileAssetModel } from '../files/fileAsset.model.js';
import { buildMasterAccessFilter, assertMasterAccess } from '../masterData/masterData.access.js';
import { TeacherAssignmentModel } from '../teacherAssignments/teacherAssignment.model.js';
import { EmployeeModel } from '../employees/employee.model.js';
import { getPermissionGrants, getResolvedAssignments } from '../permissions/permission.service.js';
import {
  QuestionPaperAccessLogModel,QuestionPaperModel,QuestionPaperVersionModel,
  type QuestionPaperRecord,
} from './questionPaper.model.js';

interface Query{page:number;limit:number;organisationId?:string;schoolId?:string;branchId?:string;academicYearId?:string;examCycleId?:string;standardId?:string;classId?:string;divisionId?:string;subjectId?:string;status?:string}
const oid=(v:unknown)=>new Types.ObjectId(String(v));
const ctx=(p:QuestionPaperRecord)=>({organisationId:String(p.organisationId),schoolId:String(p.schoolId),branchId:String(p.branchId),academicYearId:String(p.academicYearId),standardId:String(p.standardId),classId:String(p.classId),divisionId:String(p.divisionId)});
const teacherEmployee=async(userId:string)=>EmployeeModel.findOne({userId:oid(userId),status:'active',isDeleted:false}).select('_id');
const hasElevatedPaperPermission=async(userId:string,permission:'questionPaper.view'|'questionPaper.upload')=>{
  const accepted=permission==='questionPaper.upload'
    ? new Set(['questionPaper.approve','questionPaper.lock'])
    : new Set(['questionPaper.approve','questionPaper.lock','questionPaper.audit']);
  const grants=await getPermissionGrants(userId);
  return grants.some(grant=>accepted.has(grant.code));
};
const hasExactTeacherAssignment=async(userId:string,paper:{academicYearId:unknown;standardId:unknown;classId:unknown;divisionId:unknown;subjectId:unknown})=>{
  const employee=await teacherEmployee(userId);
  if(!employee)return false;
  return Boolean(await TeacherAssignmentModel.exists({
    teacherEmployeeId:employee._id,academicYearId:paper.academicYearId,standardId:paper.standardId,
    classId:paper.classId,divisionId:paper.divisionId,subjectId:paper.subjectId,status:'active',isDeleted:false,
  }));
};
const assertQuestionPaperContextAccess=async(userId:string,paper:QuestionPaperRecord|{organisationId:unknown;schoolId:unknown;branchId:unknown;academicYearId:unknown;standardId:unknown;classId:unknown;divisionId:unknown;subjectId:unknown},permission:'questionPaper.view'|'questionPaper.upload')=>{
  await assertMasterAccess(userId,permission,{
    organisationId:String(paper.organisationId),schoolId:String(paper.schoolId),branchId:String(paper.branchId),
    academicYearId:String(paper.academicYearId),standardId:String(paper.standardId),classId:String(paper.classId),divisionId:String(paper.divisionId),
  });
  if(await hasExactTeacherAssignment(userId,paper))return;
  if(await hasElevatedPaperPermission(userId,permission))return;
  throw new ApiError(404,'Question paper was not found');
};

export const assertQuestionPaperAccess=async(userId:string,paper:QuestionPaperRecord,permission='questionPaper.view')=>{
  if(permission!=='questionPaper.view'&&permission!=='questionPaper.upload')throw new ApiError(403,'Unsupported question paper access request');
  await assertQuestionPaperContextAccess(userId,paper,permission);
};
export const listQuestionPapers=async(userId:string,q:Query)=>{
  const access=await buildMasterAccessFilter(userId,'questionPaper.view',q,{standard:'standardId',class:'classId',division:'divisionId'},'branch');
  const conditions:FilterQuery<QuestionPaperRecord>[]=[access as FilterQuery<QuestionPaperRecord>,{isDeleted:false}];
  if(!await hasElevatedPaperPermission(userId,'questionPaper.view')){
    const employee=await teacherEmployee(userId);
    if(!employee)return{items:[],total:0,page:q.page,limit:q.limit,pages:0};
    const assignments=await TeacherAssignmentModel.find({teacherEmployeeId:employee._id,status:'active',isDeleted:false}).select('academicYearId standardId classId divisionId subjectId');
    if(!assignments.length)return{items:[],total:0,page:q.page,limit:q.limit,pages:0};
    conditions.push({$or:assignments.map(assignment=>({academicYearId:assignment.academicYearId,standardId:assignment.standardId,classId:assignment.classId,divisionId:assignment.divisionId,subjectId:assignment.subjectId}))});
  }
  const f:FilterQuery<QuestionPaperRecord>={$and:conditions};
  if(q.examCycleId)f.examCycleId=oid(q.examCycleId);if(q.subjectId)f.subjectId=oid(q.subjectId);if(q.status)f.status=q.status as never;
  const[items,total]=await Promise.all([QuestionPaperModel.find(f).sort({createdAt:-1}).skip((q.page-1)*q.limit).limit(q.limit),QuestionPaperModel.countDocuments(f)]);
  return{items,total,page:q.page,limit:q.limit,pages:Math.ceil(total/q.limit)};
};
export const getQuestionPaper=async(userId:string,id:string)=>{
  const paper=await QuestionPaperModel.findOne({_id:id,isDeleted:false});if(!paper)throw new ApiError(404,'Question paper was not found');
  await assertQuestionPaperAccess(userId,paper,'questionPaper.view');
  const versions=await QuestionPaperVersionModel.find({questionPaperId:paper._id}).sort({versionNumber:-1});
  return{paper,versions};
};
export const createQuestionPaper=async(userId:string,input:Record<string,unknown>)=>{
  const schedule=await ExamScheduleModel.findOne({_id:input.examScheduleId,organisationId:input.organisationId,schoolId:input.schoolId,branchId:input.branchId,academicYearId:input.academicYearId,isDeleted:false});
  if(!schedule)throw new ApiError(422,'Exam schedule does not match the selected tenant');
  if(schedule.status==='cancelled')throw new ApiError(409,'Question paper cannot be created for a cancelled exam');
  if(String(schedule.examCycleId)!==String(input.examCycleId))throw new ApiError(422,'Exam cycle does not match the selected schedule');
  await assertQuestionPaperContextAccess(userId,{
    organisationId:schedule.organisationId,schoolId:schedule.schoolId,branchId:schedule.branchId,
    academicYearId:schedule.academicYearId,standardId:schedule.standardId,classId:schedule.classId,
    divisionId:schedule.divisionId,subjectId:schedule.subjectId,
  },'questionPaper.upload');
  const existing=await QuestionPaperModel.exists({examScheduleId:schedule._id,isDeleted:false});if(existing)throw new ApiError(409,'A question paper already exists for this exam schedule');
  const paper=await QuestionPaperModel.create({
    ...input,examCycleId:schedule.examCycleId,standardId:schedule.standardId,classId:schedule.classId,
    divisionId:schedule.divisionId,subjectId:schedule.subjectId,status:'draft',currentVersionNumber:0,
    approvalHistory:[],createdBy:oid(userId),isDeleted:false,
  });
  await assertQuestionPaperAccess(userId,paper,'questionPaper.upload');
  return paper;
};
export const updateQuestionPaper=async(userId:string,id:string,input:Record<string,unknown>)=>{
  const paper=await QuestionPaperModel.findOne({_id:id,isDeleted:false});if(!paper)throw new ApiError(404,'Question paper was not found');
  await assertQuestionPaperAccess(userId,paper,'questionPaper.upload');
  if(paper.status!=='draft')throw new ApiError(409,'Only draft question papers can be edited');
  if(input.version!==undefined&&Number(input.version)!==paper.version)throw new ApiError(409,'Question paper changed; reload and retry');
  Object.assign(paper,input,{updatedBy:oid(userId)});await paper.save();return paper;
};
const ensureFile=async(fileId:unknown,paper:QuestionPaperRecord)=>{
  const file=await FileAssetModel.findOne({_id:fileId,entityType:'question_paper',entityId:paper._id,status:'active',isDeleted:false});
  if(!file)throw new ApiError(422,'Question paper file does not belong to this paper');
  return file;
};
export const addQuestionPaperVersion=async(userId:string,id:string,input:Record<string,unknown>)=>{
  const paper=await QuestionPaperModel.findOne({_id:id,isDeleted:false});if(!paper)throw new ApiError(404,'Question paper was not found');
  await assertQuestionPaperAccess(userId,paper,'questionPaper.upload');
  if(paper.status!=='draft')throw new ApiError(409,'New versions can only be added while the paper is draft');
  await ensureFile(input.questionPaperFileId,paper);
  for(const key of ['answerKeyFileId','markingSchemeFileId','blueprintFileId'] as const)if(input[key])await ensureFile(input[key],paper);
  const versionNumber=paper.currentVersionNumber+1;
  const version=await QuestionPaperVersionModel.create({...input,questionPaperId:paper._id,versionNumber,createdBy:oid(userId)});
  paper.currentVersionNumber=versionNumber;paper.updatedBy=oid(userId);await paper.save();return version;
};
const transitions:Record<string,{from:string[];to:string}>={
  subject_head_approve:{from:['draft'],to:'subject_head_approved'},
  exam_coordinator_approve:{from:['subject_head_approved'],to:'exam_coordinator_approved'},
  principal_approve:{from:['exam_coordinator_approved'],to:'principal_approved'},
  lock:{from:['principal_approved'],to:'locked'},
  return_to_draft:{from:['subject_head_approved','exam_coordinator_approved','principal_approved'],to:'draft'},
};
export const actOnQuestionPaper=async(userId:string,id:string,input:{action:string;comment?:string})=>{
  const paper=await QuestionPaperModel.findOne({_id:id,isDeleted:false});if(!paper)throw new ApiError(404,'Question paper was not found');
  if(input.action==='subject_head_approve'){
    await assertMasterAccess(userId,'questionPaper.subjectHeadApprove',ctx(paper));
    const employee=await teacherEmployee(userId);
    const isSubjectHead=employee&&await TeacherAssignmentModel.exists({
      teacherEmployeeId:employee._id,academicYearId:paper.academicYearId,standardId:paper.standardId,
      classId:paper.classId,divisionId:paper.divisionId,subjectId:paper.subjectId,isSubjectHead:true,status:'active',isDeleted:false,
    });
    if(!isSubjectHead)throw new ApiError(404,'Question paper was not found');
  }else{
    const roles=new Set((await getResolvedAssignments(userId)).map(assignment=>assignment.roleCode));
    const allowed=input.action==='exam_coordinator_approve'
      ? ['examination_coordinator','principal','vice_principal','head_office','super_admin']
      : ['principal','head_office','super_admin'];
    if(!allowed.some(role=>roles.has(role)))throw new ApiError(403,'This approval step is assigned to a different authority');
    await assertMasterAccess(userId,input.action==='lock'?'questionPaper.lock':'questionPaper.approve',ctx(paper));
  }
  const transition=transitions[input.action];if(!transition||!transition.from.includes(paper.status))throw new ApiError(409,'Question paper is not in the required workflow state');
  if(input.action==='lock'){
    const latest=await QuestionPaperVersionModel.findOne({questionPaperId:paper._id}).sort({versionNumber:-1});
    if(!latest)throw new ApiError(409,'Upload and register at least one paper version before locking');
    paper.finalVersionId=latest._id;paper.lockedAt=new Date();paper.lockedBy=oid(userId);
  }
  paper.status=transition.to as never;
  paper.approvalHistory.push({action:input.action,by:oid(userId),at:new Date(),...(input.comment?{comment:input.comment}:{})});
  paper.updatedBy=oid(userId);await paper.save();return paper;
};
export const recordQuestionPaperAccess=async(input:{questionPaperId:Types.ObjectId;fileAssetId?:Types.ObjectId;userId:string;action:'download'|'print';ipAddress?:string;userAgent?:string})=>{
  return QuestionPaperAccessLogModel.create({
    questionPaperId:input.questionPaperId,userId:oid(input.userId),action:input.action,
    ...(input.fileAssetId?{fileAssetId:input.fileAssetId}:{}),
    ...(input.ipAddress?{ipAddress:input.ipAddress}:{}),
    ...(input.userAgent?{userAgent:input.userAgent}:{}),
  });
};
export const trackQuestionPaperPrint=async(userId:string,id:string,fileAssetId:string|undefined,meta:{ipAddress?:string;userAgent?:string})=>{
  const paper=await QuestionPaperModel.findOne({_id:id,isDeleted:false});if(!paper)throw new ApiError(404,'Question paper was not found');
  await assertQuestionPaperAccess(userId,paper,'questionPaper.view');
  if(paper.status!=='locked')throw new ApiError(409,'Only locked final papers can be printed');
  return recordQuestionPaperAccess({questionPaperId:paper._id,userId,action:'print',...(fileAssetId?{fileAssetId:oid(fileAssetId)}:{}),...(meta.ipAddress?{ipAddress:meta.ipAddress}:{}),...(meta.userAgent?{userAgent:meta.userAgent}:{})});
};
export const listQuestionPaperAccessLogs=async(userId:string,id:string)=>{
  const paper=await QuestionPaperModel.findOne({_id:id,isDeleted:false});if(!paper)throw new ApiError(404,'Question paper was not found');
  await assertMasterAccess(userId,'questionPaper.audit',ctx(paper));
  return QuestionPaperAccessLogModel.find({questionPaperId:paper._id}).sort({createdAt:-1}).limit(500);
};
