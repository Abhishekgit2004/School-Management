import PDFDocument from 'pdfkit';
import mongoose, { Types, type FilterQuery } from 'mongoose';
import { ApiError } from '../../utils/apiError.js';
import { StudentAttendanceEntryModel } from '../attendance/studentAttendanceEntry.model.js';
import { BranchModel } from '../branches/branch.model.js';
import { ExamCycleModel, ExamScheduleModel } from '../examinations/examination.model.js';
import { GuardianModel } from '../guardians/guardian.model.js';
import { StudentGuardianLinkModel } from '../guardians/studentGuardianLink.model.js';
import { MarksheetModel, StudentMarkModel } from '../marks/marks.model.js';
import { assertMasterAccess, buildMasterAccessFilter } from '../masterData/masterData.access.js';
import { enqueueOutboxEvent } from '../outboxEvents/outboxEvent.service.js';
import { SchoolModel } from '../schools/school.model.js';
import { StudentEnrollmentModel } from '../studentEnrollments/studentEnrollment.model.js';
import { StudentModel } from '../students/student.model.js';
import { SubjectModel } from '../subjects/subject.model.js';
import { UserModel } from '../users/user.model.js';
import { ResultBatchModel, ResultCorrectionRequestModel, StudentResultModel, type ResultBatchRecord, type StudentResultRecord } from './result.model.js';

interface Query{page:number;limit:number;organisationId?:string;schoolId?:string;branchId?:string;academicYearId?:string;examCycleId?:string;standardId?:string;classId?:string;divisionId?:string;studentId?:string;status?:string}
const oid=(v:unknown)=>new Types.ObjectId(String(v));
const ctx=(b:ResultBatchRecord)=>({organisationId:String(b.organisationId),schoolId:String(b.schoolId),branchId:String(b.branchId),academicYearId:String(b.academicYearId),standardId:String(b.standardId),classId:String(b.classId),divisionId:String(b.divisionId)});
const gradeFor=(percentage:number,rules:Array<{minimumPercentage:number;grade:string}>)=>[...rules].sort((a,b)=>b.minimumPercentage-a.minimumPercentage).find(r=>percentage>=r.minimumPercentage)?.grade??'F';
const accountType=async(userId:string)=>(await UserModel.findById(userId).select('accountType'))?.accountType;
const parentStudentIds=async(userId:string,permission:'viewAcademics'|'viewAttendance'='viewAcademics')=>{
  const guardian=await GuardianModel.findOne({userId:oid(userId),status:'active',isDeleted:false});if(!guardian)return[];
  const links=await StudentGuardianLinkModel.find({guardianId:guardian._id,status:'active',[`permissions.${permission}`]:true,$or:[{endDate:{$exists:false}},{endDate:{$gte:new Date()}}]}).select('studentId');
  return links.map(x=>x.studentId);
};
const assertResultAccess=async(userId:string,result:StudentResultRecord,batch:ResultBatchRecord)=>{
  if(await accountType(userId)==='parent'){
    const ids=await parentStudentIds(userId);if(batch.status!=='published'||!ids.some(id=>String(id)===String(result.studentId)))throw new ApiError(404,'Result was not found');
  }else await assertMasterAccess(userId,'result.view',ctx(batch));
};
export const listResultBatches=async(userId:string,q:Query)=>{
  let access:FilterQuery<ResultBatchRecord>;
  if(await accountType(userId)==='parent'){
    const studentIds=await parentStudentIds(userId);const enrollments=await StudentEnrollmentModel.find({studentId:{$in:studentIds},...(q.academicYearId?{academicYearId:oid(q.academicYearId)}:{}),status:'active',isDeleted:false});
    if(!enrollments.length)return{items:[],total:0,page:q.page,limit:q.limit,pages:0};
    access={status:'published',$or:enrollments.map(e=>({organisationId:e.organisationId,schoolId:e.schoolId,branchId:e.branchId,academicYearId:e.academicYearId,standardId:e.standardId,classId:e.classId,divisionId:e.divisionId}))};
  }else access=await buildMasterAccessFilter(userId,'result.view',q,{standard:'standardId',class:'classId',division:'divisionId'},'branch') as FilterQuery<ResultBatchRecord>;
  const f:FilterQuery<ResultBatchRecord>={$and:[access,{...(q.examCycleId?{examCycleId:oid(q.examCycleId)}:{}),...(q.status&&await accountType(userId)!=='parent'?{status:q.status}:{})}]};
  const[items,total]=await Promise.all([ResultBatchModel.find(f).sort({createdAt:-1}).skip((q.page-1)*q.limit).limit(q.limit),ResultBatchModel.countDocuments(f)]);
  return{items,total,page:q.page,limit:q.limit,pages:Math.ceil(total/q.limit)};
};
export const listStudentResults=async(userId:string,q:Query)=>{
  if(await accountType(userId)==='parent'){
    const ids=await parentStudentIds(userId);if(q.studentId&&!ids.some(x=>String(x)===q.studentId))throw new ApiError(404,'Student was not found');
    const batches=await ResultBatchModel.find({status:'published',...(q.examCycleId?{examCycleId:oid(q.examCycleId)}:{}),...(q.academicYearId?{academicYearId:oid(q.academicYearId)}:{})}).select('_id');
    const f={resultBatchId:{$in:batches.map(b=>b._id)},studentId:q.studentId?oid(q.studentId):{$in:ids}};
    const[items,total]=await Promise.all([StudentResultModel.find(f).sort({createdAt:-1}).skip((q.page-1)*q.limit).limit(q.limit),StudentResultModel.countDocuments(f)]);
    return{items,total,page:q.page,limit:q.limit,pages:Math.ceil(total/q.limit)};
  }
  const access=await buildMasterAccessFilter(userId,'result.view',q,{standard:'standardId',class:'classId',division:'divisionId'},'branch');
  const f:FilterQuery<StudentResultRecord>={$and:[access as FilterQuery<StudentResultRecord>,{...(q.examCycleId?{examCycleId:oid(q.examCycleId)}:{}),...(q.studentId?{studentId:oid(q.studentId)}:{})}]};
  const[items,total]=await Promise.all([StudentResultModel.find(f).sort({percentage:-1}).skip((q.page-1)*q.limit).limit(q.limit),StudentResultModel.countDocuments(f)]);
  return{items,total,page:q.page,limit:q.limit,pages:Math.ceil(total/q.limit)};
};
export const generateResults=async(userId:string,input:Record<string,unknown>)=>{
  await assertMasterAccess(userId,'result.generate',input as never);
  const cycle=await ExamCycleModel.findOne({_id:input.examCycleId,organisationId:input.organisationId,schoolId:input.schoolId,branchId:input.branchId,academicYearId:input.academicYearId,isDeleted:false});
  if(!cycle||!['published','completed'].includes(cycle.status))throw new ApiError(409,'Published exam cycle was not found');
  const existing=await ResultBatchModel.exists({examCycleId:cycle._id,divisionId:input.divisionId,status:{$in:['generated','approved','published']}});
  if(existing)throw new ApiError(409,'An active result batch already exists for this exam and division');
  const schedules=await ExamScheduleModel.find({examCycleId:cycle._id,divisionId:input.divisionId,status:{$in:['published','rescheduled','completed']},isDeleted:false});
  if(!schedules.length)throw new ApiError(409,'No active exam schedules exist for the division');
  if(schedules.some(schedule=>schedule.status!=='completed'))throw new ApiError(409,'Every active exam schedule must be completed before result generation');
  const sheets=await MarksheetModel.find({examScheduleId:{$in:schedules.map(s=>s._id)},status:'locked',isDeleted:false});
  if(sheets.length!==schedules.length)throw new ApiError(409,'Every exam schedule must have a locked marksheet');
  const enrollments=await StudentEnrollmentModel.find({academicYearId:cycle.academicYearId,divisionId:input.divisionId,status:'active',isDeleted:false});
  if(!enrollments.length)throw new ApiError(409,'No active students are enrolled in the division');
  const marks=await StudentMarkModel.find({marksheetId:{$in:sheets.map(s=>s._id)}});
  const scheduleById=new Map(schedules.map(s=>[String(s._id),s]));const marksByStudent=new Map<string,typeof marks>();
  for(const mark of marks){const list=marksByStudent.get(String(mark.studentId))??[];list.push(mark);marksByStudent.set(String(mark.studentId),list)}
  for(const enrollment of enrollments)if((marksByStudent.get(String(enrollment.studentId))??[]).length!==schedules.length)throw new ApiError(409,'Every student must have marks for every exam schedule');
  const attendance=await StudentAttendanceEntryModel.aggregate<{_id:Types.ObjectId;total:number;present:number}>([
    {$match:{studentId:{$in:enrollments.map(e=>e.studentId)},academicYearId:cycle.academicYearId,date:{$lte:cycle.endDate}}},
    {$group:{_id:'$studentId',total:{$sum:1},present:{$sum:{$cond:[{$in:['$status',['present','late','school_activity']]},1,0]}}}},
  ]);
  const attendanceByStudent=new Map(attendance.map(a=>[String(a._id),a.total?Math.round(a.present/a.total*10000)/100:0]));
  const prepared=enrollments.map(enrollment=>{
    const entries=marksByStudent.get(String(enrollment.studentId))??[];
    const subjectResults=entries.map(mark=>{const schedule=scheduleById.get(String(mark.examScheduleId))!;const pct=schedule.maximumMarks?mark.totalMarks/schedule.maximumMarks*100:0;return{subjectId:mark.subjectId,examScheduleId:mark.examScheduleId,maximumMarks:schedule.maximumMarks,passingMarks:schedule.passingMarks,obtainedMarks:mark.totalMarks,grade:gradeFor(pct,cycle.gradeRules),specialStatus:mark.specialStatus,isPassed:mark.isPassed,teacherRemarks:mark.teacherRemarks}});
    const totalObtained=subjectResults.reduce((n,x)=>n+x.obtainedMarks,0),totalMaximum=subjectResults.reduce((n,x)=>n+x.maximumMarks,0),percentage=totalMaximum?Math.round(totalObtained/totalMaximum*10000)/100:0;
    return{enrollment,subjectResults,totalObtained,totalMaximum,percentage,overallGrade:gradeFor(percentage,cycle.gradeRules),isPassed:subjectResults.every(x=>x.isPassed),attendancePercentage:attendanceByStudent.get(String(enrollment.studentId))??0};
  });
  const classAverage=prepared.reduce((n,x)=>n+x.percentage,0)/prepared.length;
  const session=await mongoose.startSession();let batch!:ResultBatchRecord;
  try{await session.withTransaction(async()=>{
    [batch]=await ResultBatchModel.create([{organisationId:cycle.organisationId,schoolId:cycle.schoolId,branchId:cycle.branchId,academicYearId:cycle.academicYearId,examCycleId:cycle._id,standardId:input.standardId,classId:input.classId,divisionId:input.divisionId,status:'generated',generatedAt:new Date(),generatedBy:oid(userId),isLocked:false}],{session});
    await StudentResultModel.insertMany(prepared.map(x=>({organisationId:cycle.organisationId,schoolId:cycle.schoolId,branchId:cycle.branchId,academicYearId:cycle.academicYearId,resultBatchId:batch._id,examCycleId:cycle._id,studentId:x.enrollment.studentId,studentEnrollmentId:x.enrollment._id,standardId:x.enrollment.standardId,classId:x.enrollment.classId,divisionId:x.enrollment.divisionId,subjectResults:x.subjectResults,totalObtained:x.totalObtained,totalMaximum:x.totalMaximum,percentage:x.percentage,overallGrade:x.overallGrade,isPassed:x.isPassed,attendancePercentage:x.attendancePercentage,promotionStatus:'pending',classAverage:Math.round(classAverage*100)/100})),{session});
  })}finally{await session.endSession()}
  return batch;
};
const loadBatch=async(id:string)=>{const b=await ResultBatchModel.findById(id);if(!b)throw new ApiError(404,'Result batch was not found');return b};
export const approveResultBatch=async(userId:string,id:string)=>{
  const b=await loadBatch(id);await assertMasterAccess(userId,'result.approve',ctx(b));if(b.status!=='generated')throw new ApiError(409,'Only generated results can be approved');
  b.status='approved';b.approvedAt=new Date();b.approvedBy=oid(userId);b.isLocked=true;await b.save();return b;
};
export const publishResultBatch=async(userId:string,id:string)=>{
  const b=await loadBatch(id);await assertMasterAccess(userId,'result.publish',ctx(b));if(b.status!=='approved')throw new ApiError(409,'Only approved results can be published');
  const session=await mongoose.startSession();
  try{await session.withTransaction(async()=>{
    b.status='published';b.publishedAt=new Date();b.publishedBy=oid(userId);b.isLocked=true;await b.save({session});
    const results=await StudentResultModel.find({resultBatchId:b._id}).select('studentId').session(session);
    for(const result of results)await enqueueOutboxEvent({organisationId:b.organisationId,schoolId:b.schoolId,branchId:b.branchId,academicYearId:b.academicYearId,eventType:'result.published',aggregateType:'student_result',aggregateId:result._id,payload:{resultBatchId:String(b._id),studentId:String(result.studentId)}},session);
  })}finally{await session.endSession()}
  return b;
};
export const getStudentResult=async(userId:string,id:string)=>{
  const result=await StudentResultModel.findById(id);if(!result)throw new ApiError(404,'Result was not found');const batch=await loadBatch(String(result.resultBatchId));await assertResultAccess(userId,result,batch);return{result,batch};
};
export const requestResultCorrection=async(userId:string,resultId:string,input:Record<string,unknown>)=>{
  const result=await StudentResultModel.findById(resultId);if(!result)throw new ApiError(404,'Result was not found');const batch=await loadBatch(String(result.resultBatchId));await assertMasterAccess(userId,'result.correct',ctx(batch));if(!batch.isLocked)throw new ApiError(409,'Correction workflow is required only for locked results');
  if(input.proposedSubjectId){
    const subject=result.subjectResults.find(item=>String(item.subjectId)===String(input.proposedSubjectId));
    if(!subject)throw new ApiError(422,'Selected subject is not part of this result');
    if(Number(input.proposedObtainedMarks)>subject.maximumMarks)throw new ApiError(422,'Corrected marks cannot exceed maximum marks');
  }
  return ResultCorrectionRequestModel.create({resultBatchId:batch._id,studentResultId:result._id,studentId:result.studentId,reason:input.reason,status:'pending',requestedBy:oid(userId),...(input.proposedTeacherRemarks!==undefined?{proposedTeacherRemarks:input.proposedTeacherRemarks}:{}),...(input.proposedPromotionStatus?{proposedPromotionStatus:input.proposedPromotionStatus}:{}),...(input.proposedSubjectId?{proposedSubjectId:oid(input.proposedSubjectId)}:{}),...(input.proposedObtainedMarks!==undefined?{proposedObtainedMarks:input.proposedObtainedMarks}:{})});
};
export const listResultCorrections=async(userId:string,q:Query)=>{
  const batches=await listResultBatches(userId,{...q,page:1,limit:200});return ResultCorrectionRequestModel.find({resultBatchId:{$in:batches.items.map(b=>b._id)},...(q.status?{status:q.status}:{})}).sort({createdAt:-1});
};
export const reviewResultCorrection=async(userId:string,id:string,input:{decision:'approved'|'rejected';comment:string})=>{
  const initialRequest=await ResultCorrectionRequestModel.findById(id);if(!initialRequest)throw new ApiError(404,'Result correction was not found');
  const initialResult=await StudentResultModel.findById(initialRequest.studentResultId);if(!initialResult)throw new ApiError(409,'Result no longer exists');
  const batch=await loadBatch(String(initialResult.resultBatchId));await assertMasterAccess(userId,'result.correct.approve',ctx(batch));if(initialRequest.status!=='pending')throw new ApiError(409,'Result correction is already completed');
  const session=await mongoose.startSession();
  try{await session.withTransaction(async()=>{
    const request=await ResultCorrectionRequestModel.findOne({_id:id,status:'pending'}).session(session);if(!request)throw new ApiError(409,'Result correction is already completed');
    const result=await StudentResultModel.findById(request.studentResultId).session(session);if(!result)throw new ApiError(409,'Result no longer exists');
    if(input.decision==='approved'){
      if(request.proposedTeacherRemarks!==undefined)result.teacherRemarks=request.proposedTeacherRemarks;
      if(request.proposedPromotionStatus)result.promotionStatus=request.proposedPromotionStatus as never;
      if(request.proposedSubjectId&&request.proposedObtainedMarks!==undefined){
        const cycle=await ExamCycleModel.findById(result.examCycleId).session(session);if(!cycle)throw new ApiError(409,'Exam cycle no longer exists');
        const subject=result.subjectResults.find(item=>String(item.subjectId)===String(request.proposedSubjectId));if(!subject)throw new ApiError(409,'Result subject no longer exists');
        if(request.proposedObtainedMarks>subject.maximumMarks)throw new ApiError(422,'Corrected marks cannot exceed maximum marks');
        subject.obtainedMarks=request.proposedObtainedMarks;subject.isPassed=subject.specialStatus==='exempted'||(subject.specialStatus==='normal'&&subject.obtainedMarks>=subject.passingMarks);subject.grade=gradeFor(subject.maximumMarks?subject.obtainedMarks/subject.maximumMarks*100:0,cycle.gradeRules);
        result.totalObtained=result.subjectResults.reduce((sum,item)=>sum+item.obtainedMarks,0);result.totalMaximum=result.subjectResults.reduce((sum,item)=>sum+item.maximumMarks,0);result.percentage=result.totalMaximum?Math.round(result.totalObtained/result.totalMaximum*10000)/100:0;result.overallGrade=gradeFor(result.percentage,cycle.gradeRules);result.isPassed=result.subjectResults.every(item=>item.isPassed);
      }
      await result.save({session});
    }
    request.status=input.decision;request.reviewedBy=oid(userId);request.reviewComment=input.comment;request.reviewedAt=new Date();await request.save({session});
    await enqueueOutboxEvent({organisationId:batch.organisationId,schoolId:batch.schoolId,branchId:batch.branchId,academicYearId:batch.academicYearId,eventType:`result.correction_${input.decision}`,aggregateType:'result_correction',aggregateId:request._id,payload:{studentId:String(result.studentId),resultId:String(result._id)}},session);
  })}finally{await session.endSession()}
  return ResultCorrectionRequestModel.findById(id);
};
const pdfBuffer=async(build:(doc:PDFDocument)=>void)=>new Promise<Buffer>((resolve,reject)=>{const doc=new PDFDocument({margin:48,size:'A4'});const chunks:Buffer[]=[];doc.on('data',c=>chunks.push(Buffer.from(c)));doc.on('end',()=>resolve(Buffer.concat(chunks)));doc.on('error',reject);build(doc);doc.end()});
export const reportCardPdf=async(userId:string,resultId:string)=>{
  const{result,batch}=await getStudentResult(userId,resultId);const[student,cycle,school,branch,subjects]=await Promise.all([StudentModel.findById(result.studentId),ExamCycleModel.findById(result.examCycleId),SchoolModel.findById(result.schoolId),BranchModel.findById(result.branchId),SubjectModel.find({_id:{$in:result.subjectResults.map(x=>x.subjectId)}})]);
  if(!student||!cycle)throw new ApiError(409,'Report card data is incomplete');const names=new Map(subjects.map(x=>[String(x._id),x.name]));
  return pdfBuffer(doc=>{doc.fontSize(18).text(school?.name??'School ERP',{align:'center'});doc.fontSize(11).text(branch?.name??'',{align:'center'});doc.moveDown().fontSize(16).text(`${cycle.name} - Report Card`,{align:'center'});doc.moveDown();doc.fontSize(11).text(`Student: ${student.displayName}`);doc.text(`Enrollment: ${student.enrollmentNumber}`);doc.text(`Percentage: ${result.percentage.toFixed(2)}%   Grade: ${result.overallGrade}   Result: ${result.isPassed?'PASS':'FAIL'}`);doc.text(`Attendance: ${result.attendancePercentage.toFixed(2)}%`);doc.moveDown();for(const subject of result.subjectResults){doc.text(`${names.get(String(subject.subjectId))??'Subject'}: ${subject.obtainedMarks}/${subject.maximumMarks}  Grade ${subject.grade}  ${subject.isPassed?'Pass':'Fail'}`)}doc.moveDown();doc.text(`Total: ${result.totalObtained}/${result.totalMaximum}`);if(result.teacherRemarks)doc.text(`Remarks: ${result.teacherRemarks}`);doc.moveDown(2);doc.text(`Published: ${batch.publishedAt?.toLocaleDateString('en-IN')??'Not published'}`,{align:'right'})});
};
export const hallTicketPdf=async(userId:string,examCycleId:string,studentId:string)=>{
  const cycle=await ExamCycleModel.findById(examCycleId);const student=await StudentModel.findById(studentId);if(!cycle||!student)throw new ApiError(404,'Hall ticket data was not found');
  const enrollment=await StudentEnrollmentModel.findOne({studentId:student._id,academicYearId:cycle.academicYearId,status:'active',isDeleted:false});if(!enrollment)throw new ApiError(404,'Active enrollment was not found');
  if(await accountType(userId)==='parent'){const ids=await parentStudentIds(userId);if(!ids.some(x=>String(x)===studentId))throw new ApiError(404,'Hall ticket was not found')}else await assertMasterAccess(userId,'hallTicket.generate',{organisationId:String(cycle.organisationId),schoolId:String(cycle.schoolId),branchId:String(cycle.branchId),academicYearId:String(cycle.academicYearId),standardId:String(enrollment.standardId),classId:String(enrollment.classId),divisionId:String(enrollment.divisionId)});
  if(cycle.status!=='published')throw new ApiError(409,'Hall tickets are available only for published exams');
  const schedules=await ExamScheduleModel.find({examCycleId:cycle._id,divisionId:enrollment.divisionId,status:{$in:['published','rescheduled']},isDeleted:false}).sort({examDate:1,startTime:1});const subjects=await SubjectModel.find({_id:{$in:schedules.map(x=>x.subjectId)}});const names=new Map(subjects.map(x=>[String(x._id),x.name]));const[school,branch]=await Promise.all([SchoolModel.findById(cycle.schoolId),BranchModel.findById(cycle.branchId)]);
  return pdfBuffer(doc=>{doc.fontSize(18).text(school?.name??'School ERP',{align:'center'});doc.fontSize(11).text(branch?.name??'',{align:'center'});doc.moveDown().fontSize(16).text(`${cycle.name} - Hall Ticket`,{align:'center'});doc.moveDown();doc.fontSize(11).text(`Student: ${student.displayName}`);doc.text(`Enrollment: ${student.enrollmentNumber}   Roll No: ${enrollment.rollNumber}`);doc.moveDown();for(const schedule of schedules)doc.text(`${schedule.examDate.toLocaleDateString('en-IN')}  ${schedule.startTime}-${schedule.endTime}  ${names.get(String(schedule.subjectId))??'Subject'}  Room: ${schedule.room??'-'}`);doc.moveDown(2);doc.text('Student Signature ____________________');doc.text('Principal Signature __________________',{align:'right'})});
};
export const resultAnalytics=async(userId:string,q:Query)=>{
  const batches=await listResultBatches(userId,{...q,page:1,limit:200});const results=await StudentResultModel.find({resultBatchId:{$in:batches.items.map(b=>b._id)}});
  const distribution={excellent:0,good:0,average:0,needsImprovement:0,failed:0};for(const r of results){if(!r.isPassed)distribution.failed++;else if(r.percentage>=85)distribution.excellent++;else if(r.percentage>=70)distribution.good++;else if(r.percentage>=50)distribution.average++;else distribution.needsImprovement++}
  const top=[...results].sort((a,b)=>b.percentage-a.percentage).slice(0,10);const weak=[...results].filter(r=>!r.isPassed||r.percentage<40).sort((a,b)=>a.percentage-b.percentage).slice(0,100);
  const subjectMap=new Map<string,{subjectId:string,total:number,count:number,failures:number}>();for(const r of results)for(const s of r.subjectResults){const key=String(s.subjectId),x=subjectMap.get(key)??{subjectId:key,total:0,count:0,failures:0};x.total+=s.obtainedMarks/s.maximumMarks*100;x.count++;if(!s.isPassed)x.failures++;subjectMap.set(key,x)}
  return{studentCount:results.length,classAverage:results.length?Math.round(results.reduce((n,r)=>n+r.percentage,0)/results.length*100)/100:0,highest:results.length?Math.max(...results.map(r=>r.percentage)):0,lowest:results.length?Math.min(...results.map(r=>r.percentage)):0,distribution,top,weak,subjectPerformance:[...subjectMap.values()].map(x=>({...x,average:Math.round(x.total/x.count*100)/100}))};
};
