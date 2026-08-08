import { Types } from 'mongoose';
import { ApiError } from '../../utils/apiError.js';
import { redisClient } from '../../config/redis.js';
import { BranchModel } from '../branches/branch.model.js';
import { EmployeeModel } from '../employees/employee.model.js';
import { StudentModel } from '../students/student.model.js';
import { StudentAttendanceEntryModel } from '../attendance/studentAttendanceEntry.model.js';
import { AttendanceSessionModel } from '../attendance/attendanceSession.model.js';
import { StaffAttendanceModel } from '../staffAttendance/staffAttendance.model.js';
import { LectureInstanceModel } from '../lectureInstances/lectureInstance.model.js';
import { TeacherAssignmentModel } from '../teacherAssignments/teacherAssignment.model.js';
import { SyllabusProgressModel } from '../syllabusProgress/syllabusProgress.model.js';
import { LessonPlanModel } from '../lessonPlans/lessonPlan.model.js';
import { TeachingLogModel } from '../teachingLogs/teachingLog.model.js';
import { HomeworkModel, HomeworkStudentStatusModel } from '../homework/homework.model.js';
import { ExamScheduleModel } from '../examinations/examination.model.js';
import { MarksheetModel } from '../marks/marks.model.js';
import { ResultBatchModel, StudentResultModel } from '../results/result.model.js';
import { FeeInvoiceModel, PaymentModel } from '../fees/fee.model.js';
import { HelpdeskTicketModel } from '../helpdesk/helpdesk.model.js';
import { LeaveRequestModel } from '../leaves/leave.model.js';
import { WarningModel } from '../warnings/warning.model.js';
import { EventModel,EventParticipantModel } from '../events/event.model.js';
import { HolidayModel } from '../holidays/holiday.model.js';
import { NoticeModel } from '../notices/notice.model.js';
import { GuardianModel } from '../guardians/guardian.model.js';
import { StudentGuardianLinkModel } from '../guardians/studentGuardianLink.model.js';
import { getResolvedAssignments } from '../permissions/permission.service.js';
import type { DashboardKind, DashboardPayload } from './dashboard.types.js';

const oid=(value:string)=>new Types.ObjectId(value);
const dayRange=(input?:Date)=>{const source=input??new Date();const start=new Date(source);start.setHours(0,0,0,0);const end=new Date(start);end.setDate(end.getDate()+1);return{start,end};};
const sumField=async(model:{aggregate:(pipeline:any[])=>any},filter:Record<string,unknown>,field:string)=>{
 const rows=await model.aggregate([{$match:filter},{$group:{_id:null,total:{$sum:`$${field}`}}}]);return rows[0]?.total??0;
};
const contextObject=(query:Record<string,unknown>)=>({organisationId:String(query.organisationId??'')||null,schoolId:String(query.schoolId??'')||null,branchId:String(query.branchId??'')||null,academicYearId:String(query.academicYearId??'')||null});
const transformScope=(value:unknown,from:string,to?:string):unknown=>{
 if(Array.isArray(value))return value.map(item=>transformScope(item,from,to));
 if(value instanceof Types.ObjectId||value instanceof Date)return value;
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value as Record<string,unknown>).flatMap(([key,item])=>key===from?(to?[[to,transformScope(item,from,to)]]:[]):[[key,transformScope(item,from,to)]]));
 return value;
};
const roleKind=(accountType:string,roleCodes:string[]):DashboardKind=>{if(accountType==='parent')return'parent';if(roleCodes.includes('head_office')||roleCodes.includes('super_admin'))return'head_office';if(roleCodes.includes('principal')||roleCodes.includes('vice_principal'))return'principal';if(roleCodes.includes('subject_teacher')||roleCodes.includes('class_teacher'))return'teacher';return'staff'};

const tenantClauses=(assignments:Awaited<ReturnType<typeof getResolvedAssignments>>,query:Record<string,unknown>)=>{
 const requested={...(query.organisationId?{organisationId:oid(String(query.organisationId))}:{}),...(query.schoolId?{schoolId:oid(String(query.schoolId))}:{}),...(query.branchId?{branchId:oid(String(query.branchId))}:{}),...(query.academicYearId?{academicYearId:oid(String(query.academicYearId))}:{})};
 const clauses:Record<string,unknown>[]=[];
 for(const a of assignments){
  const base={...requested};
  if(a.scopeType==='platform'){clauses.push(base);continue}
  if(a.organisationId)Object.assign(base,{organisationId:oid(a.organisationId)});
  if(a.scopeType==='all_branches'){clauses.push(base);continue}
  if(a.schoolId)Object.assign(base,{schoolId:oid(a.schoolId)});
  if(a.scopeType==='complete_school'){clauses.push(base);continue}
  if(a.branchId)Object.assign(base,{branchId:oid(a.branchId)});
  if(a.scopeType==='complete_branch'){clauses.push(base);continue}
  if(a.academicYearId)Object.assign(base,{academicYearId:oid(a.academicYearId)});
  if(a.scopeType==='assigned_standards'&&a.standardIds.length)Object.assign(base,{standardId:{$in:a.standardIds.map(oid)}});
  if(a.scopeType==='assigned_classes'&&a.classIds.length)Object.assign(base,{classId:{$in:a.classIds.map(oid)}});
  if(a.scopeType==='assigned_division'&&a.divisionIds.length)Object.assign(base,{divisionId:{$in:a.divisionIds.map(oid)}});
  clauses.push(base);
 }
 if(!clauses.length)throw new ApiError(403,'No dashboard scope is assigned');
 return clauses.length===1?clauses[0]!:{ $or:clauses };
};

const headOfficeDashboard=async(scope:Record<string,unknown>,query:Record<string,unknown>):Promise<DashboardPayload>=>{
 const {start,end}=dayRange(query.date as Date|undefined);
 const tenant=transformScope(scope,'academicYearId') as Record<string,unknown>;const studentScope=transformScope(scope,'academicYearId','currentAcademicYearId') as Record<string,unknown>;
 const [branches,students,teachers,staff,studentAttendance,staffAttendance,syllabus,result,helpdesk,pendingLeaves,criticalWarnings,feeCollected,feePending]=await Promise.all([
  BranchModel.countDocuments({...tenant,isDeleted:false,status:'active'}),StudentModel.countDocuments({...studentScope,isDeleted:false,status:'active'}),EmployeeModel.countDocuments({...tenant,isDeleted:false,employeeType:'teacher',status:'active'}),EmployeeModel.countDocuments({...tenant,isDeleted:false,employeeType:'staff',status:'active'}),
  StudentAttendanceEntryModel.aggregate([{$match:{...scope,date:{$gte:start,$lt:end}}},{$group:{_id:'$status',count:{$sum:1}}}]),StaffAttendanceModel.aggregate([{$match:{...scope,date:{$gte:start,$lt:end}}},{$group:{_id:'$status',count:{$sum:1}}}]),
  SyllabusProgressModel.aggregate([{$match:scope},{$group:{_id:'$branchId',completion:{$avg:'$completionPercentage'},behind:{$sum:{$cond:[{$eq:['$status','behind']},1,0]}}}},{$sort:{completion:1}}]),
  StudentResultModel.aggregate([{$match:scope},{$group:{_id:'$branchId',average:{$avg:'$percentage'},passRate:{$avg:{$cond:['$isPassed',100,0]}}}},{$sort:{average:1}}]),
  HelpdeskTicketModel.countDocuments({...scope,status:{$nin:['resolved','closed']}}),LeaveRequestModel.countDocuments({...scope,status:{$in:['submitted','manager_approved','principal_approved']}}),WarningModel.countDocuments({...scope,status:{$nin:['resolved','rejected']},severity:{$in:['high','critical']},isDeleted:false}),
  sumField(PaymentModel,{...scope,status:'completed'},'amount'),sumField(FeeInvoiceModel,{...scope,isDeleted:false,status:{$in:['unpaid','partially_paid','overdue']}},'outstandingAmount'),
 ]);
 const studentTotal=studentAttendance.reduce((s,x)=>s+x.count,0);const studentPresent=studentAttendance.filter(x=>['present','late','school_activity'].includes(String(x._id))).reduce((s,x)=>s+x.count,0);
 const staffTotal=staffAttendance.reduce((s,x)=>s+x.count,0);const staffPresent=staffAttendance.filter(x=>['present','late','work_from_home'].includes(String(x._id))).reduce((s,x)=>s+x.count,0);
 return{kind:'head_office',generatedAt:new Date().toISOString(),context:contextObject(query),metrics:[
  {key:'branches',label:'Total branches',value:branches},{key:'students',label:'Total students',value:students},{key:'teachers',label:'Teachers',value:teachers},{key:'staff',label:'Staff',value:staff},
  {key:'feesCollected',label:'Fees collected',value:feeCollected,unit:'paise',severity:'success',href:'/reports'},{key:'feesPending',label:'Fees pending',value:feePending,unit:'paise',severity:feePending>0?'warning':'success',href:'/fee-defaulters'},
  {key:'studentAttendance',label:'Student attendance',value:studentTotal?Math.round(studentPresent/studentTotal*100):0,unit:'%'},{key:'staffAttendance',label:'Staff attendance',value:staffTotal?Math.round(staffPresent/staffTotal*100):0,unit:'%'},
  {key:'pendingApprovals',label:'Pending approvals',value:pendingLeaves,href:'/approvals'},{key:'criticalAlerts',label:'Critical alerts',value:criticalWarnings,severity:criticalWarnings?'critical':'success'}],sections:[
   {key:'branchSyllabus',title:'Branch syllabus comparison',items:syllabus},{key:'branchResults',title:'Branch result comparison',items:result},{key:'service',title:'Operational attention',items:[{label:'Open helpdesk tickets',value:helpdesk},{label:'Pending leave approvals',value:pendingLeaves}]}
  ]};
};

const principalDashboard=async(scope:Record<string,unknown>,query:Record<string,unknown>):Promise<DashboardPayload>=>{
 const{start,end}=dayRange(query.date as Date|undefined);const tomorrow=new Date(end);tomorrow.setDate(tomorrow.getDate()+30);const tenant=transformScope(scope,'academicYearId') as Record<string,unknown>;const studentScope=transformScope(scope,'academicYearId','currentAcademicYearId') as Record<string,unknown>;
 const [studentSessions,staffAttendance,students,employees,notMarked,lowAttendance,feePending,behind,missed,substituted,upcomingExams,pendingMarks,pendingLeaves,complaints,events]=await Promise.all([
  AttendanceSessionModel.aggregate([{$match:{...scope,type:'daily',date:{$gte:start,$lt:end},isDeleted:false}},{$group:{_id:null,present:{$sum:'$presentCount'},absent:{$sum:'$absentCount'},late:{$sum:'$lateCount'},total:{$sum:'$totalStudents'}}}]),
  StaffAttendanceModel.aggregate([{$match:{...scope,date:{$gte:start,$lt:end}}},{$group:{_id:'$status',count:{$sum:1}}}]),StudentModel.countDocuments({...studentScope,status:'active',isDeleted:false}),EmployeeModel.countDocuments({...tenant,status:'active',isDeleted:false}),
  AttendanceSessionModel.countDocuments({...scope,date:{$gte:start,$lt:end},status:'draft',isDeleted:false}),StudentAttendanceEntryModel.aggregate([{$match:{...scope,isLocked:true}},{$group:{_id:'$studentId',total:{$sum:1},present:{$sum:{$cond:[{$in:['$status',['present','late','school_activity']]},1,0]}}}},{$project:{percentage:{$multiply:[{$divide:['$present','$total']},100]}}},{$match:{percentage:{$lt:75}}},{$count:'count'}]),
  sumField(FeeInvoiceModel,{...scope,isDeleted:false,status:{$in:['unpaid','partially_paid','overdue']}},'outstandingAmount'),SyllabusProgressModel.find({...scope,status:'behind'}).sort({delayDays:-1}).limit(8).populate('teacherEmployeeId','displayName').lean(),
  LectureInstanceModel.countDocuments({...scope,date:{$gte:start,$lt:end},status:'missed',isDeleted:false}),LectureInstanceModel.countDocuments({...scope,date:{$gte:start,$lt:end},status:'substituted',isDeleted:false}),ExamScheduleModel.find({...scope,examDate:{$gte:start,$lt:tomorrow},status:{$in:['published','rescheduled']}}).sort({examDate:1}).limit(8).lean(),
  MarksheetModel.countDocuments({...scope,status:{$in:['draft','submitted','verified']}}),LeaveRequestModel.countDocuments({...scope,status:{$in:['submitted','manager_approved','principal_approved']}}),HelpdeskTicketModel.countDocuments({...scope,status:{$nin:['resolved','closed']}}),EventModel.find({...scope,status:{$in:['published','in_progress']},startDate:{$gte:start}}).sort({startDate:1}).limit(6).lean()
 ]);
 const sa=studentSessions[0]??{present:0,absent:0,late:0,total:0};const staffMap=Object.fromEntries(staffAttendance.map(x=>[String(x._id),x.count]));
 return{kind:'principal',generatedAt:new Date().toISOString(),context:contextObject(query),metrics:[
  {key:'studentsPresent',label:'Students present today',value:sa.present+sa.late,severity:'success'},{key:'studentsAbsent',label:'Students absent today',value:sa.absent,severity:sa.absent?'warning':'success'},
  {key:'teachersStaffPresent',label:'Employees present today',value:(staffMap.present??0)+(staffMap.late??0)+(staffMap.work_from_home??0)},{key:'students',label:'Active students',value:students},{key:'employees',label:'Active employees',value:employees},
  {key:'attendanceNotMarked',label:'Attendance not submitted',value:notMarked,severity:notMarked?'critical':'success',href:'/attendance'},{key:'lowAttendance',label:'Low-attendance students',value:lowAttendance[0]?.count??0,severity:'warning',href:'/attendance-reports'},
  {key:'feePending',label:'Fees pending',value:feePending,unit:'paise',severity:feePending?'warning':'success',href:'/fee-defaulters'},{key:'missedLectures',label:'Missed lectures today',value:missed,severity:missed?'critical':'success'},
  {key:'substituteLectures',label:'Substitute lectures today',value:substituted},{key:'pendingMarks',label:'Pending marksheets',value:pendingMarks,href:'/marks'},{key:'leaveRequests',label:'Leave requests',value:pendingLeaves,href:'/approvals'}],sections:[
   {key:'delayedSyllabus',title:'Delayed syllabus',items:behind},{key:'upcomingExams',title:'Upcoming examinations',items:upcomingExams},{key:'operations',title:'Operations',items:[{label:'Open parent complaints',value:complaints},{label:'Upcoming events',value:events.length}]},{key:'upcomingEvents',title:'Upcoming events',items:events}
  ]};
};

const teacherDashboard=async(userId:string,scope:Record<string,unknown>,query:Record<string,unknown>):Promise<DashboardPayload>=>{
 const employee=await EmployeeModel.findOne({userId:oid(userId),employeeType:'teacher',isDeleted:false}).lean();if(!employee)throw new ApiError(404,'Teacher profile was not found');
 const{start,end}=dayRange(query.date as Date|undefined);const next30=new Date(end);next30.setDate(next30.getDate()+30);
 const assignments=await TeacherAssignmentModel.find({...scope,teacherEmployeeId:employee._id,status:'active',isDeleted:false}).lean();const classIds=assignments.map(x=>x.classId);const divisionIds=assignments.map(x=>x.divisionId);const subjectIds=assignments.map(x=>x.subjectId);
  const [lectures,pendingAttendance,progress,lessonPlans,missingLogs,homework,pendingMarks,weakStudents,lowAttendance,substitutions]=await Promise.all([
  LectureInstanceModel.find({...scope,$or:[{scheduledTeacherEmployeeId:employee._id},{actualTeacherEmployeeId:employee._id}],date:{$gte:start,$lt:end},isDeleted:false}).sort({startTime:1}).lean(),
  LectureInstanceModel.countDocuments({...scope,$or:[{scheduledTeacherEmployeeId:employee._id},{actualTeacherEmployeeId:employee._id}],date:{$gte:start,$lt:end},status:{$in:['scheduled','conducted','substituted']},attendanceSessionId:{$exists:false},isDeleted:false}),
  SyllabusProgressModel.find({...scope,teacherEmployeeId:employee._id}).sort({status:1,delayDays:-1}).limit(12).lean(),LessonPlanModel.find({...scope,teacherEmployeeId:employee._id,status:{$in:['draft','revision_required','submitted']}}).sort({periodStart:1}).limit(8).lean(),
  LectureInstanceModel.countDocuments({...scope,$or:[{scheduledTeacherEmployeeId:employee._id},{actualTeacherEmployeeId:employee._id}],date:{$gte:new Date(Date.now()-7*86400000),$lt:end},status:{$in:['conducted','substituted']},isDeleted:false,_id:{$nin:await TeachingLogModel.distinct('lectureInstanceId',{teacherEmployeeId:employee._id})}}),
  HomeworkModel.find({...scope,teacherEmployeeId:employee._id,status:{$in:['published','draft']},assignedDate:{$lt:next30},isDeleted:false}).sort({dueDate:1}).limit(8).lean(),MarksheetModel.countDocuments({...scope,teacherEmployeeId:employee._id,status:{$in:['draft','submitted']}}),
  StudentResultModel.find({...scope,divisionId:{$in:divisionIds},percentage:{$lt:40}}).sort({percentage:1}).limit(10).populate('studentId','displayName enrollmentNumber').lean(),
  StudentAttendanceEntryModel.aggregate([{$match:{...scope,divisionId:{$in:divisionIds},date:{$gte:new Date(Date.now()-90*86400000)}}},{$group:{_id:'$studentId',total:{$sum:1},present:{$sum:{$cond:[{$in:['$status',['present','late','school_activity']]},1,0]}}}},{$project:{percentage:{$multiply:[{$divide:['$present','$total']},100]}}},{$match:{percentage:{$lt:75}}},{$sort:{percentage:1}},{$limit:10}]),
  LectureInstanceModel.find({...scope,actualTeacherEmployeeId:employee._id,status:'substituted',date:{$gte:start,$lt:next30},isDeleted:false}).sort({date:1}).limit(8).lean()
 ]);
 return{kind:'teacher',generatedAt:new Date().toISOString(),context:contextObject(query),metrics:[
  {key:'todayLectures',label:"Today's lectures",value:lectures.length},{key:'pendingAttendance',label:'Pending attendance',value:pendingAttendance,severity:pendingAttendance?'critical':'success',href:'/attendance'},
  {key:'behindTopics',label:'Subjects behind schedule',value:progress.filter(x=>x.status==='behind').length,severity:'warning',href:'/academic-progress'},{key:'pendingLessonPlans',label:'Pending lesson plans',value:lessonPlans.length,href:'/lesson-plans'},
  {key:'missingTeachingLogs',label:'Missing teaching logs',value:missingLogs,severity:missingLogs?'warning':'success',href:'/teaching-logs'},{key:'homework',label:'Active homework',value:homework.length,href:'/homework'},
  {key:'pendingMarks',label:'Pending marksheets',value:pendingMarks,href:'/marks'},{key:'weakStudents',label:'Weak students',value:weakStudents.length,severity:'warning'}],sections:[
   {key:'todayLectures',title:"Today's lectures",items:lectures},{key:'syllabus',title:'Current syllabus progress',items:progress},{key:'attention',title:'Students requiring attention',items:[...weakStudents,...lowAttendance]},{key:'substitutions',title:'Substitute lectures',items:substitutions}
  ]};
};

const parentDashboard=async(userId:string,query:Record<string,unknown>):Promise<DashboardPayload>=>{
 const guardian=await GuardianModel.findOne({userId:oid(userId),status:'active',isDeleted:false}).lean();if(!guardian)throw new ApiError(404,'Guardian profile was not found');
 const links=await StudentGuardianLinkModel.find({guardianId:guardian._id,status:'active'}).populate('studentId','displayName enrollmentNumber currentAcademicYearId currentStandardId currentClassId currentDivisionId').lean();
 const requested=String(query.studentId??'');const link=links.find(x=>String((x.studentId as any)._id)===requested)??links[0];if(!link)throw new ApiError(404,'No mapped child was found');
 const student=link.studentId as any;const studentId=student._id;const academicYearId=student.currentAcademicYearId;if(!academicYearId)throw new ApiError(409,'The selected child has no active academic-year enrollment');
 const tenant={organisationId:link.organisationId,schoolId:link.schoolId,branchId:link.branchId,academicYearId};const permissions=link.permissions;
 const{start,end}=dayRange(query.date as Date|undefined);const next30=new Date(end);next30.setDate(next30.getDate()+30);
 const [publishedBatchIds,participantEventIds]=permissions.viewAcademics?await Promise.all([ResultBatchModel.distinct('_id',{...tenant,status:'published'}),EventParticipantModel.distinct('eventId',{...tenant,studentId})]):[[],[]];
 const [attendance,timetable,homework,homeworkPending,exams,fees,results,notices,warnings,events,holidays]=await Promise.all([
  permissions.viewAttendance?StudentAttendanceEntryModel.findOne({...tenant,studentId,date:{$gte:start,$lt:end}}).sort({createdAt:-1}).lean():Promise.resolve(null),
  permissions.viewAcademics?LectureInstanceModel.find({...tenant,divisionId:student.currentDivisionId,date:{$gte:start,$lt:end},status:{$nin:['cancelled']},isDeleted:false}).sort({startTime:1}).lean():Promise.resolve([]),
  permissions.viewAcademics?HomeworkModel.find({...tenant,divisionId:student.currentDivisionId,status:'published',assignedDate:{$lte:end},isDeleted:false}).sort({dueDate:1}).limit(8).lean():Promise.resolve([]),
  permissions.viewAcademics?HomeworkStudentStatusModel.countDocuments({...tenant,studentId,status:{$in:['pending','late']}}):Promise.resolve(0),
  permissions.viewAcademics?ExamScheduleModel.find({...tenant,divisionId:student.currentDivisionId,status:{$in:['published','rescheduled']},examDate:{$gte:start,$lt:next30}}).sort({examDate:1}).limit(8).lean():Promise.resolve([]),
  permissions.viewFees?FeeInvoiceModel.find({...tenant,studentId,isDeleted:false,status:{$in:['unpaid','partially_paid','overdue']}}).sort({dueDate:1}).limit(8).lean():Promise.resolve([]),
  permissions.viewAcademics?StudentResultModel.find({...tenant,studentId,resultBatchId:{$in:publishedBatchIds}}).sort({createdAt:-1}).limit(5).lean():Promise.resolve([]),
  NoticeModel.find({organisationId:link.organisationId,status:'sent',isDeleted:false,$or:[
   {targetType:'organisation'},
   {targetType:'school',schoolId:link.schoolId},
   {targetType:'branch',branchId:link.branchId},
   {targetType:'standard',standardIds:student.currentStandardId},
   {targetType:'class',classIds:student.currentClassId},
   {targetType:'division',divisionIds:student.currentDivisionId},
   {targetType:'selected_students',studentIds:studentId},
   {targetType:'selected_parents',guardianIds:guardian._id},
  ]}).sort({sentAt:-1}).limit(6).lean(),
  permissions.receiveWarnings?WarningModel.find({...tenant,studentId,isDeleted:false,status:{$nin:['rejected']}}).sort({createdAt:-1}).limit(6).lean():Promise.resolve([]),
  permissions.viewAcademics?EventModel.find({...tenant,status:{$in:['published','in_progress']},startDate:{$gte:start},isDeleted:false,$or:[{standardIds:student.currentStandardId},{classIds:student.currentClassId},{divisionIds:student.currentDivisionId},{_id:{$in:participantEventIds}}]}).sort({startDate:1}).limit(6).lean():Promise.resolve([]),
  permissions.viewAcademics?HolidayModel.find({...tenant,startDate:{$gte:start,$lt:next30},status:'published',isDeleted:false}).sort({startDate:1}).limit(6).lean():Promise.resolve([]),
 ]);
 const feeDue=fees.reduce((sum,item)=>sum+item.outstandingAmount,0);const metrics:DashboardPayload['metrics']=[{key:'selectedChild',label:'Selected child',value:student.displayName}];
 if(permissions.viewAttendance)metrics.push({key:'todayAttendance',label:"Today's attendance",value:attendance?.status??'Not marked',severity:attendance?.status==='absent'?'critical':'neutral'});
 if(permissions.viewAcademics)metrics.push({key:'todayLectures',label:"Today's timetable",value:timetable.length},{key:'pendingHomework',label:'Pending homework',value:homeworkPending,severity:homeworkPending?'warning':'success',href:'/homework'},{key:'upcomingExams',label:'Upcoming exams',value:exams.length,href:'/examinations'},{key:'publishedResults',label:'Published results',value:results.length,href:'/results'});
 if(permissions.viewFees)metrics.push({key:'feesDue',label:'Fees due',value:feeDue,unit:'paise',severity:feeDue?'warning':'success',href:'/fees'});
 if(permissions.receiveWarnings)metrics.push({key:'activeWarnings',label:'Warnings',value:warnings.filter(item=>item.status!=='resolved').length,severity:'warning',href:'/warnings'});
 const sections:DashboardPayload['sections']=[{key:'children',title:'Children',items:links.map(item=>item.studentId)},{key:'notices',title:'Notices',items:notices}];
 if(permissions.viewAcademics)sections.push({key:'todayTimetable',title:"Today's timetable",items:timetable},{key:'homework',title:'Homework',items:homework},{key:'upcomingExams',title:'Upcoming examinations',items:exams},{key:'calendar',title:'Events and holidays',items:[...events,...holidays]});
 if(permissions.receiveWarnings)sections.push({key:'warnings',title:'Warnings',items:warnings});
 return{kind:'parent',generatedAt:new Date().toISOString(),context:{organisationId:String(link.organisationId),schoolId:String(link.schoolId),branchId:String(link.branchId),academicYearId:String(academicYearId)},metrics,sections};
};

export const getDashboard=async(userId:string,accountType:string,query:Record<string,unknown>):Promise<DashboardPayload>=>{
 const cacheKey=`dashboard:${userId}:${Buffer.from(JSON.stringify(query)).toString('base64url')}`;
 if(redisClient.isReady){const cached=await redisClient.get(cacheKey);if(cached)return JSON.parse(cached) as DashboardPayload;}
 const assignments=await getResolvedAssignments(userId);const roles=assignments.map(item=>item.roleCode);const kind=roleKind(accountType,roles);let payload:DashboardPayload;
 if(kind==='parent')payload=await parentDashboard(userId,query);
 else{
  const scope=tenantClauses(assignments,query);
  if(kind==='head_office')payload=await headOfficeDashboard(scope,query);
  else if(kind==='principal')payload=await principalDashboard(scope,query);
  else if(kind==='teacher')payload=await teacherDashboard(userId,scope,query);
  else{const employee=await EmployeeModel.findOne({userId:oid(userId),isDeleted:false}).lean();payload={kind:'staff',generatedAt:new Date().toISOString(),context:contextObject(query),metrics:[{key:'profile',label:'Employee',value:employee?.displayName??'Staff'},{key:'status',label:'Employment status',value:employee?.status??'active'}],sections:[]};}
 }
 if(redisClient.isReady)await redisClient.setEx(cacheKey,30,JSON.stringify(payload));
 return payload;
};
