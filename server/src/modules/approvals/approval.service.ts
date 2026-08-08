import type { FilterQuery } from 'mongoose';
import { buildMasterAccessFilter } from '../masterData/masterData.access.js';
import type { ScopedMasterRecord } from '../masterData/masterData.types.js';
import { AdmissionApplicationModel } from '../admissions/admission.model.js';
import { AttendanceCorrectionModel } from '../attendanceCorrections/attendanceCorrection.model.js';
import { LessonPlanModel } from '../lessonPlans/lessonPlan.model.js';
import { QuestionPaperModel } from '../questionPapers/questionPaper.model.js';
import { MarksCorrectionRequestModel } from '../marks/marks.model.js';
import { ResultBatchModel,ResultCorrectionRequestModel } from '../results/result.model.js';
import { FeeDiscountRequestModel,FeeRefundModel,ReceiptCancellationModel } from '../fees/fee.model.js';
import { ExpenseModel } from '../expenses/expense.model.js';
import { LeaveRequestModel } from '../leaves/leave.model.js';
import { CertificateRequestModel } from '../certificates/certificate.model.js';
import { AchievementModel } from '../achievements/achievement.model.js';
import { EventModel } from '../events/event.model.js';
import { WarningModel } from '../warnings/warning.model.js';
import { StaffAttendanceCorrectionModel } from '../staffAttendance/staffAttendance.model.js';

export interface ApprovalInboxItem{module:string;resourceId:string;title:string;status:string;requestedAt:Date;requestedBy?:unknown;amountMinor?:number;route:string;context:Record<string,string>;}
const ctx=(x:any)=>({organisationId:String(x.organisationId??''),schoolId:String(x.schoolId??''),branchId:String(x.branchId??''),academicYearId:String(x.academicYearId??'')});
const item=(module:string,x:any,title:string,route:string,amountMinor?:number):ApprovalInboxItem=>({module,resourceId:String(x._id),title,status:String(x.status),requestedAt:x.createdAt??x.updatedAt??new Date(),requestedBy:x.requestedBy??x.createdBy,...(amountMinor!==undefined?{amountMinor}:{}),route,context:ctx(x)});

export const listApprovalInbox=async(userId:string,query:Record<string,unknown>)=>{
 const page=Number(query.page??1),limit=Number(query.limit??25);const tenant=await buildMasterAccessFilter(userId,'approval.view',query as never,{},'branch') as FilterQuery<ScopedMasterRecord>;
 const selected=String(query.module??'');const include=(name:string)=>!selected||selected===name;
 const groups=await Promise.all([
  include('admissions')?AdmissionApplicationModel.find({...tenant,status:{$in:['submitted','under_review']},isDeleted:false}).sort({createdAt:1}).limit(100).lean():[],
  include('attendance')?AttendanceCorrectionModel.find({...tenant,status:'pending'}).sort({createdAt:1}).limit(100).lean():[],
  include('lesson_plans')?LessonPlanModel.find({...tenant,status:'submitted',isDeleted:false}).sort({submittedAt:1}).limit(100).lean():[],
  include('question_papers')?QuestionPaperModel.find({...tenant,status:{$in:['draft','subject_head_approved','exam_coordinator_approved','principal_approved']},isDeleted:false}).sort({updatedAt:1}).limit(100).lean():[],
  include('marks')?MarksCorrectionRequestModel.find({...tenant,status:'pending'}).sort({createdAt:1}).limit(100).lean():[],
  include('results')?ResultBatchModel.find({...tenant,status:'generated'}).sort({generatedAt:1}).limit(100).lean():[],
  include('result_corrections')?ResultCorrectionRequestModel.find({...tenant,status:'pending'}).sort({createdAt:1}).limit(100).lean():[],
  include('discounts')?FeeDiscountRequestModel.find({...tenant,status:'pending'}).sort({createdAt:1}).limit(100).lean():[],
  include('refunds')?FeeRefundModel.find({...tenant,status:{$in:['pending','approved']}}).sort({createdAt:1}).limit(100).lean():[],
  include('receipt_cancellations')?ReceiptCancellationModel.find({...tenant,status:'pending'}).sort({createdAt:1}).limit(100).lean():[],
  include('expenses')?ExpenseModel.find({...tenant,status:'pending',isDeleted:false}).sort({createdAt:1}).limit(100).lean():[],
  include('leaves')?LeaveRequestModel.find({...tenant,status:{$in:['submitted','manager_approved','principal_approved']}}).sort({createdAt:1}).limit(100).lean():[],
  include('certificates')?CertificateRequestModel.find({...tenant,status:{$in:['requested','under_verification','verified','approved']}}).sort({createdAt:1}).limit(100).lean():[],
  include('achievements')?AchievementModel.find({...tenant,status:'pending_approval',isDeleted:false}).sort({createdAt:1}).limit(100).lean():[],
  include('events')?EventModel.find({...tenant,status:'pending_approval',isDeleted:false}).sort({createdAt:1}).limit(100).lean():[],
  include('warnings')?WarningModel.find({...tenant,status:'pending_review',isDeleted:false}).sort({createdAt:1}).limit(100).lean():[],
  include('staff_attendance')?StaffAttendanceCorrectionModel.find({...tenant,status:'pending'}).sort({createdAt:1}).limit(100).lean():[],
 ]);
 const [admissions,attendance,plans,papers,marks,resultBatches,resultCorrections,discounts,refunds,cancellations,expenses,leaves,certificates,achievements,events,warnings,staffCorrections]=groups as any[];
 const items:ApprovalInboxItem[]=[
  ...admissions.map((x:any)=>item('admissions',x,`Admission ${x.applicationNumber}`,'/admissions')),
  ...attendance.map((x:any)=>item('attendance',x,'Attendance correction','/attendance-corrections')),
  ...plans.map((x:any)=>item('lesson_plans',x,x.title,'/lesson-plans')),
  ...papers.map((x:any)=>item('question_papers',x,x.title,'/question-papers')),
  ...marks.map((x:any)=>item('marks',x,'Marks correction','/marks')),
  ...resultBatches.map((x:any)=>item('results',x,'Result batch approval','/results')),
  ...resultCorrections.map((x:any)=>item('result_corrections',x,'Result correction','/results')),
  ...discounts.map((x:any)=>item('discounts',x,'Fee discount request','/fees',x.amount)),
  ...refunds.map((x:any)=>item('refunds',x,`Refund ${x.refundNumber}`,'/fees',x.amount)),
  ...cancellations.map((x:any)=>item('receipt_cancellations',x,'Receipt cancellation','/fees')),
  ...expenses.map((x:any)=>item('expenses',x,`Expense ${x.expenseNumber}`,'/expenses',x.amount)),
  ...leaves.map((x:any)=>item('leaves',x,`Leave ${x.requestNumber}`,'/leaves')),
  ...certificates.map((x:any)=>item('certificates',x,`Certificate ${x.requestNumber}`,'/certificates')),
  ...achievements.map((x:any)=>item('achievements',x,x.title,'/achievements')),
  ...events.map((x:any)=>item('events',x,x.name,'/events',x.budgetMinor)),
  ...warnings.map((x:any)=>item('warnings',x,x.title,'/warnings')),
  ...staffCorrections.map((x:any)=>item('staff_attendance',x,'Staff attendance correction','/staff-attendance')),
 ].sort((a,b)=>a.requestedAt.getTime()-b.requestedAt.getTime());
 const total=items.length;return{items:items.slice((page-1)*limit,page*limit),page,limit,total,summary:Object.entries(items.reduce<Record<string,number>>((acc,x)=>{acc[x.module]=(acc[x.module]??0)+1;return acc},{})).map(([module,count])=>({module,count}))};
};
