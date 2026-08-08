import ExcelJS from 'exceljs';
import mongoose, { Types, type FilterQuery } from 'mongoose';
import { ApiError } from '../../utils/apiError.js';
import { ExamScheduleModel } from '../examinations/examination.model.js';
import { EmployeeModel } from '../employees/employee.model.js';
import { assertMasterAccess, buildMasterAccessFilter } from '../masterData/masterData.access.js';
import { enqueueOutboxEvent } from '../outboxEvents/outboxEvent.service.js';
import { getPermissionGrants } from '../permissions/permission.service.js';
import { StudentEnrollmentModel } from '../studentEnrollments/studentEnrollment.model.js';
import { StudentModel } from '../students/student.model.js';
import { TeacherAssignmentModel } from '../teacherAssignments/teacherAssignment.model.js';
import { ResultBatchModel } from '../results/result.model.js';
import { MarksCorrectionRequestModel, MarksheetModel, StudentMarkModel, type MarksheetRecord } from './marks.model.js';

interface Query{page:number;limit:number;organisationId?:string;schoolId?:string;branchId?:string;academicYearId?:string;examCycleId?:string;examScheduleId?:string;standardId?:string;classId?:string;divisionId?:string;subjectId?:string;studentId?:string;status?:string}
const oid=(v:unknown)=>new Types.ObjectId(String(v));
const ctx=(m:MarksheetRecord)=>({organisationId:String(m.organisationId),schoolId:String(m.schoolId),branchId:String(m.branchId),academicYearId:String(m.academicYearId),standardId:String(m.standardId),classId:String(m.classId),divisionId:String(m.divisionId)});
const loadSheet=async(id:string)=>{const m=await MarksheetModel.findOne({_id:id,isDeleted:false});if(!m)throw new ApiError(404,'Marksheet was not found');return m};
const staffEmployee=async(userId:string)=>EmployeeModel.findOne({userId:oid(userId),status:'active',isDeleted:false}).select('_id');
const hasMarksOverride=async(userId:string)=>{
  const grants=await getPermissionGrants(userId);
  return grants.some(grant=>['marks.verify','marks.lock','marks.correct.approve'].includes(grant.code));
};
const exactAssignment=async(employeeId:Types.ObjectId,schedule:{academicYearId:unknown;standardId:unknown;classId:unknown;divisionId:unknown;subjectId:unknown})=>TeacherAssignmentModel.exists({
  teacherEmployeeId:employeeId,academicYearId:schedule.academicYearId,standardId:schedule.standardId,classId:schedule.classId,
  divisionId:schedule.divisionId,subjectId:schedule.subjectId,status:'active',isDeleted:false,
});
const assignedTeacher=async(userId:string,schedule:Awaited<ReturnType<typeof ExamScheduleModel.findOne>>)=>{
  if(!schedule)throw new ApiError(404,'Exam schedule was not found');
  const employee=await staffEmployee(userId);
  if(employee&&await exactAssignment(employee._id,schedule))return employee._id;
  if(!await hasMarksOverride(userId))throw new ApiError(404,'Exam schedule was not found');
  const assignment=await TeacherAssignmentModel.findOne({academicYearId:schedule.academicYearId,standardId:schedule.standardId,classId:schedule.classId,divisionId:schedule.divisionId,subjectId:schedule.subjectId,status:'active',isDeleted:false}).sort({isPrimaryTeacher:-1});
  if(!assignment)throw new ApiError(422,'No active teacher assignment exists for this exam schedule');
  return assignment.teacherEmployeeId;
};
const assertMarksheetSubjectAccess=async(userId:string,sheet:MarksheetRecord)=>{
  const employee=await staffEmployee(userId);
  if(employee&&String(employee._id)===String(sheet.teacherEmployeeId)){
    const schedule=await ExamScheduleModel.findById(sheet.examScheduleId).select('academicYearId standardId classId divisionId subjectId');
    if(schedule&&await exactAssignment(employee._id,schedule))return;
  }
  if(await hasMarksOverride(userId))return;
  throw new ApiError(404,'Marksheet was not found');
};
const calculate=(schedule:any,entry:Record<string,unknown>)=>{
  const special=String(entry.specialStatus??'normal');
  let theory=Number(entry.theoryMarks??0),practical=Number(entry.practicalMarks??0),internal=Number(entry.internalMarks??0),grace=Number(entry.graceMarks??0);
  if(special!=='normal'){theory=0;practical=0;internal=0;grace=0}
  if(theory>schedule.theoryMaximumMarks||practical>schedule.practicalMaximumMarks||internal>schedule.internalMaximumMarks)throw new ApiError(422,'Marks exceed configured component maximum');
  const raw=theory+practical+internal;const total=Math.min(schedule.maximumMarks,raw+grace);
  return{theoryMarks:theory,practicalMarks:practical,internalMarks:internal,graceMarks:grace,totalMarks:total,specialStatus:special,isPassed:special==='normal'&&total>=schedule.passingMarks};
};
export const listMarksheets=async(userId:string,q:Query)=>{
  const access=await buildMasterAccessFilter(userId,'marks.view',q,{standard:'standardId',class:'classId',division:'divisionId'},'branch');
  const f:FilterQuery<MarksheetRecord>={$and:[access as FilterQuery<MarksheetRecord>,{isDeleted:false}]};
  const employee=await staffEmployee(userId);if(employee&&!await hasMarksOverride(userId))f.teacherEmployeeId=employee._id;
  if(q.examCycleId)f.examCycleId=oid(q.examCycleId);if(q.examScheduleId)f.examScheduleId=oid(q.examScheduleId);if(q.subjectId)f.subjectId=oid(q.subjectId);if(q.status)f.status=q.status as never;
  const[items,total]=await Promise.all([MarksheetModel.find(f).sort({createdAt:-1}).skip((q.page-1)*q.limit).limit(q.limit),MarksheetModel.countDocuments(f)]);
  return{items,total,page:q.page,limit:q.limit,pages:Math.ceil(total/q.limit)};
};
export const getMarksheet=async(userId:string,id:string)=>{
  const sheet=await loadSheet(id);await assertMasterAccess(userId,'marks.view',ctx(sheet));await assertMarksheetSubjectAccess(userId,sheet);
  const entries=await StudentMarkModel.find({marksheetId:sheet._id}).sort({studentId:1});
  return{marksheet:sheet,entries};
};
export const createMarksheet=async(userId:string,input:Record<string,unknown>)=>{
  const schedule=await ExamScheduleModel.findOne({_id:input.examScheduleId,organisationId:input.organisationId,schoolId:input.schoolId,branchId:input.branchId,academicYearId:input.academicYearId,isDeleted:false});
  if(!schedule)throw new ApiError(422,'Exam schedule does not match the selected tenant');
  if(!['published','rescheduled','completed'].includes(schedule.status))throw new ApiError(409,'Exam schedule must be published before marks entry');
  const context={organisationId:String(schedule.organisationId),schoolId:String(schedule.schoolId),branchId:String(schedule.branchId),academicYearId:String(schedule.academicYearId),standardId:String(schedule.standardId),classId:String(schedule.classId),divisionId:String(schedule.divisionId)};
  await assertMasterAccess(userId,'marks.enter',context);
  const teacherEmployeeId=await assignedTeacher(userId,schedule);
  return MarksheetModel.create({...input,examCycleId:schedule.examCycleId,standardId:schedule.standardId,classId:schedule.classId,divisionId:schedule.divisionId,subjectId:schedule.subjectId,teacherEmployeeId,status:'draft',createdBy:oid(userId),isDeleted:false});
};
export const saveMarks=async(userId:string,id:string,input:{entries:Array<Record<string,unknown>>;version?:number})=>{
  const sheet=await loadSheet(id);await assertMasterAccess(userId,'marks.enter',ctx(sheet));await assertMarksheetSubjectAccess(userId,sheet);if(sheet.status!=='draft')throw new ApiError(409,'Marks can only be edited while the marksheet is draft');
  if(input.version!==undefined&&input.version!==sheet.version)throw new ApiError(409,'Marksheet changed; reload and retry');
  const schedule=await ExamScheduleModel.findById(sheet.examScheduleId);if(!schedule)throw new ApiError(409,'Exam schedule no longer exists');
  const studentIds=[...new Set(input.entries.map(e=>String(e.studentId)))];if(studentIds.length!==input.entries.length)throw new ApiError(422,'Duplicate students are not allowed');
  const enrollments=await StudentEnrollmentModel.find({studentId:{$in:studentIds.map(oid)},academicYearId:sheet.academicYearId,divisionId:sheet.divisionId,status:'active',isDeleted:false});
  if(enrollments.length!==studentIds.length)throw new ApiError(422,'One or more students are not actively enrolled in the exam division');
  const enrollmentByStudent=new Map(enrollments.map(e=>[String(e.studentId),e]));
  const operations=input.entries.map(entry=>{const enrollment=enrollmentByStudent.get(String(entry.studentId))!;const values=calculate(schedule,entry);return{
    updateOne:{filter:{marksheetId:sheet._id,studentId:enrollment.studentId},update:{$set:{organisationId:sheet.organisationId,schoolId:sheet.schoolId,branchId:sheet.branchId,academicYearId:sheet.academicYearId,marksheetId:sheet._id,examCycleId:sheet.examCycleId,examScheduleId:sheet.examScheduleId,studentId:enrollment.studentId,studentEnrollmentId:enrollment._id,subjectId:sheet.subjectId,...values,...(entry.teacherRemarks!==undefined?{teacherRemarks:entry.teacherRemarks}:{}),updatedBy:oid(userId)},$setOnInsert:{createdBy:oid(userId)}},upsert:true}
  }});
  await StudentMarkModel.bulkWrite(operations);sheet.updatedBy=oid(userId);await sheet.save();return getMarksheet(userId,id);
};
export const submitMarksheet=async(userId:string,id:string)=>{
  const sheet=await loadSheet(id);await assertMasterAccess(userId,'marks.enter',ctx(sheet));await assertMarksheetSubjectAccess(userId,sheet);if(sheet.status!=='draft')throw new ApiError(409,'Only a draft marksheet can be submitted');
  const active=await StudentEnrollmentModel.countDocuments({academicYearId:sheet.academicYearId,divisionId:sheet.divisionId,status:'active',isDeleted:false});
  const entered=await StudentMarkModel.countDocuments({marksheetId:sheet._id});if(!active||entered!==active)throw new ApiError(409,'Marks must be entered for every active student before submission');
  sheet.status='submitted';sheet.submittedAt=new Date();sheet.submittedBy=oid(userId);await sheet.save();return sheet;
};
export const verifyMarksheet=async(userId:string,id:string)=>{
  const sheet=await loadSheet(id);await assertMasterAccess(userId,'marks.verify',ctx(sheet));if(sheet.status!=='submitted')throw new ApiError(409,'Only a submitted marksheet can be verified');
  sheet.status='verified';sheet.verifiedAt=new Date();sheet.verifiedBy=oid(userId);await sheet.save();return sheet;
};
export const lockMarksheet=async(userId:string,id:string)=>{
  const sheet=await loadSheet(id);await assertMasterAccess(userId,'marks.lock',ctx(sheet));if(sheet.status!=='verified')throw new ApiError(409,'Only a verified marksheet can be locked');
  sheet.status='locked';sheet.lockedAt=new Date();sheet.lockedBy=oid(userId);await sheet.save();
  await ExamScheduleModel.updateOne({_id:sheet.examScheduleId},{$set:{status:'completed'}});
  return sheet;
};
export const requestMarksCorrection=async(userId:string,studentMarkId:string,input:Record<string,unknown>)=>{
  const mark=await StudentMarkModel.findById(studentMarkId);if(!mark)throw new ApiError(404,'Student mark was not found');
  const sheet=await loadSheet(String(mark.marksheetId));await assertMasterAccess(userId,'marks.correct',ctx(sheet));await assertMarksheetSubjectAccess(userId,sheet);if(sheet.status!=='locked')throw new ApiError(409,'Corrections are required only after marksheet locking');
  const requestedValues=Object.fromEntries(Object.entries(input).filter(([k])=>k!=='reason'));
  return MarksCorrectionRequestModel.create({organisationId:sheet.organisationId,schoolId:sheet.schoolId,branchId:sheet.branchId,academicYearId:sheet.academicYearId,marksheetId:sheet._id,studentMarkId:mark._id,studentId:mark.studentId,oldValues:{theoryMarks:mark.theoryMarks,practicalMarks:mark.practicalMarks,internalMarks:mark.internalMarks,graceMarks:mark.graceMarks,specialStatus:mark.specialStatus,teacherRemarks:mark.teacherRemarks},requestedValues,reason:input.reason,status:'pending',requestedBy:oid(userId)});
};
export const listMarksCorrections=async(userId:string,q:Query)=>{
  const sheets=await listMarksheets(userId,{...q,page:1,limit:500});
  return MarksCorrectionRequestModel.find({marksheetId:{$in:sheets.items.map(sheet=>sheet._id)},...(q.status?{status:q.status}:{})}).sort({createdAt:-1}).limit(q.limit);
};
export const reviewMarksCorrection=async(userId:string,id:string,input:{decision:'approved'|'rejected';comment:string})=>{
  const request=await MarksCorrectionRequestModel.findById(id);if(!request)throw new ApiError(404,'Marks correction request was not found');
  const sheet=await loadSheet(String(request.marksheetId));await assertMasterAccess(userId,'marks.correct.approve',ctx(sheet));if(request.status!=='pending')throw new ApiError(409,'Correction request is already completed');
  if(input.decision==='approved'){
    const resultExists=await ResultBatchModel.exists({examCycleId:sheet.examCycleId,divisionId:sheet.divisionId,status:{$in:['generated','approved','published']}});
    if(resultExists)throw new ApiError(409,'A result batch already exists; use the result correction workflow to preserve published-result consistency');
  }
  const session=await mongoose.startSession();
  try{
    await session.withTransaction(async()=>{
      if(input.decision==='approved'){
        const mark=await StudentMarkModel.findById(request.studentMarkId).session(session);const schedule=await ExamScheduleModel.findById(sheet.examScheduleId).session(session);
        if(!mark||!schedule)throw new ApiError(409,'Correction target no longer exists');
        const merged={...mark.toObject(),...request.requestedValues};const calculated=calculate(schedule,merged);
        Object.assign(mark,request.requestedValues,calculated,{updatedBy:oid(userId)});await mark.save({session});
      }
      request.status=input.decision;request.reviewedBy=oid(userId);request.reviewComment=input.comment;request.reviewedAt=new Date();await request.save({session});
      await enqueueOutboxEvent({organisationId:sheet.organisationId,schoolId:sheet.schoolId,branchId:sheet.branchId,academicYearId:sheet.academicYearId,eventType:`marks.correction_${input.decision}`,aggregateType:'marks_correction',aggregateId:request._id,payload:{studentId:String(request.studentId),marksheetId:String(sheet._id)}},session);
    });
  }finally{await session.endSession()}
  return request;
};
export const marksImportTemplate=async(sheet:MarksheetRecord)=>{
  const enrollments=await StudentEnrollmentModel.find({academicYearId:sheet.academicYearId,divisionId:sheet.divisionId,status:'active',isDeleted:false});
  const students=await StudentModel.find({_id:{$in:enrollments.map(e=>e.studentId)},isDeleted:false}).select('firstName lastName enrollmentNumber');
  const studentById=new Map(students.map(s=>[String(s._id),s]));const workbook=new ExcelJS.Workbook();const ws=workbook.addWorksheet('Marks');
  ws.columns=[{header:'studentId',key:'studentId',width:28},{header:'enrollmentNumber',key:'enrollmentNumber',width:20},{header:'studentName',key:'studentName',width:28},{header:'theoryMarks',key:'theoryMarks',width:15},{header:'practicalMarks',key:'practicalMarks',width:15},{header:'internalMarks',key:'internalMarks',width:15},{header:'graceMarks',key:'graceMarks',width:12},{header:'specialStatus',key:'specialStatus',width:16},{header:'teacherRemarks',key:'teacherRemarks',width:35}];
  for(const e of enrollments){const s=studentById.get(String(e.studentId));ws.addRow({studentId:String(e.studentId),enrollmentNumber:s?.enrollmentNumber??'',studentName:s?`${s.firstName} ${s.lastName}`:'',theoryMarks:0,practicalMarks:0,internalMarks:0,graceMarks:0,specialStatus:'normal',teacherRemarks:''})}
  return Buffer.from(await workbook.xlsx.writeBuffer());
};
export const importMarks=async(userId:string,id:string,buffer:Buffer)=>{
  const workbook=new ExcelJS.Workbook();await workbook.xlsx.load(buffer as never);const ws=workbook.worksheets[0];if(!ws)throw new ApiError(422,'Workbook has no worksheet');
  const headers=new Map<string,number>();ws.getRow(1).eachCell((cell,col)=>headers.set(String(cell.value).trim(),col));
  const required=['studentId','theoryMarks','practicalMarks','internalMarks','graceMarks','specialStatus'];for(const h of required)if(!headers.has(h))throw new ApiError(422,`Missing column ${h}`);
  const remarksColumn=headers.get('teacherRemarks');
  const entries:Array<Record<string,unknown>>=[];ws.eachRow((row,n)=>{if(n===1)return;const studentId=String(row.getCell(headers.get('studentId')!).value??'').trim();if(!studentId)return;entries.push({studentId,theoryMarks:Number(row.getCell(headers.get('theoryMarks')!).value??0),practicalMarks:Number(row.getCell(headers.get('practicalMarks')!).value??0),internalMarks:Number(row.getCell(headers.get('internalMarks')!).value??0),graceMarks:Number(row.getCell(headers.get('graceMarks')!).value??0),specialStatus:String(row.getCell(headers.get('specialStatus')!).value??'normal'),...(remarksColumn?{teacherRemarks:String(row.getCell(remarksColumn).value??'')}: {})})});
  if(!entries.length)throw new ApiError(422,'No marks rows were found');return saveMarks(userId,id,{entries});
};
