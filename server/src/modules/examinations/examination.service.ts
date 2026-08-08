import { Types, type FilterQuery } from 'mongoose';
import { ApiError } from '../../utils/apiError.js';
import { AcademicYearModel } from '../academicYears/academicYear.model.js';
import { ClassModel } from '../classes/class.model.js';
import { DivisionModel } from '../divisions/division.model.js';
import { EmployeeModel } from '../employees/employee.model.js';
import { GuardianModel } from '../guardians/guardian.model.js';
import { StudentGuardianLinkModel } from '../guardians/studentGuardianLink.model.js';
import { buildMasterAccessFilter, assertMasterAccess } from '../masterData/masterData.access.js';
import { enqueueOutboxEvent } from '../outboxEvents/outboxEvent.service.js';
import { StandardModel } from '../standards/standard.model.js';
import { StudentEnrollmentModel } from '../studentEnrollments/studentEnrollment.model.js';
import { SubjectModel } from '../subjects/subject.model.js';
import { TermModel } from '../terms/term.model.js';
import { UserModel } from '../users/user.model.js';
import { ExamCycleModel, ExamScheduleModel, type ExamCycleRecord, type ExamScheduleRecord } from './examination.model.js';

interface Query {
  page: number; limit: number; organisationId?: string; schoolId?: string; branchId?: string;
  academicYearId?: string; examCycleId?: string; standardId?: string; classId?: string;
  divisionId?: string; subjectId?: string; studentId?: string; status?: string;
  fromDate?: Date; toDate?: Date; search?: string;
}
const oid = (value: unknown) => new Types.ObjectId(String(value));
const contextOf = (record: ExamCycleRecord | ExamScheduleRecord) => ({
  organisationId: String(record.organisationId), schoolId: String(record.schoolId),
  branchId: String(record.branchId), academicYearId: String(record.academicYearId),
  ...('standardId' in record ? { standardId: String(record.standardId), classId: String(record.classId), divisionId: String(record.divisionId) } : {}),
});
const assertYearWritable = async (academicYearId: Types.ObjectId) => {
  const year = await AcademicYearModel.findOne({ _id: academicYearId, status: { $in: ['draft','active'] }, isDeleted: false });
  if (!year) throw new ApiError(409, 'Academic year is closed or read-only');
};
const parentEnrollments = async (userId: string, q: Query) => {
  const guardian = await GuardianModel.findOne({ userId: oid(userId), status: 'active', isDeleted: false });
  if (!guardian) return [];
  const links = await StudentGuardianLinkModel.find({
    guardianId: guardian._id, status: 'active', 'permissions.viewAcademics': true,
    $or: [{ endDate: { $exists: false } }, { endDate: { $gte: new Date() } }],
  }).select('studentId');
  const studentIds = links.map(x => x.studentId);
  if (q.studentId && !studentIds.some(x => String(x) === q.studentId)) throw new ApiError(404, 'Student was not found');
  return StudentEnrollmentModel.find({
    studentId: q.studentId ? oid(q.studentId) : { $in: studentIds },
    ...(q.academicYearId ? { academicYearId: oid(q.academicYearId) } : {}),
    ...(q.branchId ? { branchId: oid(q.branchId) } : {}),
    status: 'active', isDeleted: false,
  });
};
const accountType = async (userId: string) => (await UserModel.findById(userId).select('accountType'))?.accountType;
const activeStudentIdsForDivision=async(record:ExamScheduleRecord)=>{
  const rows=await StudentEnrollmentModel.find({
    organisationId:record.organisationId,schoolId:record.schoolId,branchId:record.branchId,
    academicYearId:record.academicYearId,standardId:record.standardId,classId:record.classId,
    divisionId:record.divisionId,status:'active',isDeleted:false,
  }).select('studentId');
  return rows.map(row=>String(row.studentId));
};

const validateCycleReferences = async (input: Record<string, unknown>) => {
  const year = await AcademicYearModel.findOne({
    _id: input.academicYearId, organisationId: input.organisationId, schoolId: input.schoolId,
    branchId: input.branchId, isDeleted: false,
  });
  if (!year) throw new ApiError(422, 'Academic year does not match the selected branch');
  await assertYearWritable(year._id);
  const standards = await StandardModel.countDocuments({ _id: { $in: input.standardIds as unknown[] }, academicYearId: year._id, branchId: year.branchId, isDeleted: false });
  if (standards !== (input.standardIds as unknown[]).length) throw new ApiError(422, 'One or more standards do not belong to the academic year');
  if (input.termId) {
    const term = await TermModel.exists({ _id: input.termId, academicYearId: year._id, branchId: year.branchId, isDeleted: false });
    if (!term) throw new ApiError(422, 'Term does not belong to the academic year');
  }
  if ((input.divisionIds as unknown[] | undefined)?.length) {
    const divisions = await DivisionModel.countDocuments({ _id: { $in: input.divisionIds as unknown[] }, academicYearId: year._id, branchId: year.branchId, isDeleted: false });
    if (divisions !== (input.divisionIds as unknown[]).length) throw new ApiError(422, 'One or more divisions do not belong to the academic year');
  }
};
const validateScheduleReferences = async (input: Record<string, unknown>, excludeId?: string) => {
  const cycle = await ExamCycleModel.findOne({
    _id: input.examCycleId, organisationId: input.organisationId, schoolId: input.schoolId,
    branchId: input.branchId, academicYearId: input.academicYearId, isDeleted: false,
  });
  if (!cycle) throw new ApiError(422, 'Exam cycle does not match the selected tenant');
  if (!['draft','published'].includes(cycle.status)) throw new ApiError(409, 'Exam cycle is not open for scheduling');
  await assertYearWritable(cycle.academicYearId);
  if (new Date(String(input.examDate)) < cycle.startDate || new Date(String(input.examDate)) > cycle.endDate) {
    throw new ApiError(422, 'Exam date must be inside the exam cycle');
  }
  const [standard, klass, division, subject] = await Promise.all([
    StandardModel.findOne({ _id: input.standardId, academicYearId: cycle.academicYearId, branchId: cycle.branchId, isDeleted: false }),
    ClassModel.findOne({ _id: input.classId, academicYearId: cycle.academicYearId, branchId: cycle.branchId, isDeleted: false }),
    DivisionModel.findOne({ _id: input.divisionId, academicYearId: cycle.academicYearId, branchId: cycle.branchId, isDeleted: false }),
    SubjectModel.findOne({ _id: input.subjectId, academicYearId: cycle.academicYearId, branchId: cycle.branchId, isDeleted: false }),
  ]);
  if (!standard || !klass || !division || !subject) throw new ApiError(422, 'Exam schedule references are invalid');
  if (String(klass.standardId) !== String(standard._id) || String(division.classId) !== String(klass._id) || String(division.standardId) !== String(standard._id)) {
    throw new ApiError(422, 'Class and division do not match the selected standard');
  }
  if (!cycle.standardIds.some(id => String(id) === String(standard._id))) throw new ApiError(422, 'Standard is not part of this exam cycle');
  if (cycle.divisionIds.length && !cycle.divisionIds.some(id => String(id) === String(division._id))) throw new ApiError(422, 'Division is not part of this exam cycle');
  if (input.invigilatorEmployeeId) {
    const employee = await EmployeeModel.exists({ _id: input.invigilatorEmployeeId, branchId: cycle.branchId, status: 'active', isDeleted: false });
    if (!employee) throw new ApiError(422, 'Invigilator is not an active branch employee');
  }
  const overlap = {
    branchId: cycle.branchId, examDate: input.examDate, status: { $in: ['draft','published','rescheduled'] }, isDeleted: false,
    ...(excludeId ? { _id: { $ne: oid(excludeId) } } : {}),
    startTime: { $lt: input.endTime }, endTime: { $gt: input.startTime },
  };
  if (await ExamScheduleModel.exists({ ...overlap, divisionId: input.divisionId })) throw new ApiError(409, 'Division already has an overlapping exam');
  if (input.room && await ExamScheduleModel.exists({ ...overlap, room: input.room })) throw new ApiError(409, 'Room is already assigned during this time');
  if (input.invigilatorEmployeeId && await ExamScheduleModel.exists({ ...overlap, invigilatorEmployeeId: input.invigilatorEmployeeId })) {
    throw new ApiError(409, 'Invigilator is already assigned during this time');
  }
  return cycle;
};

export const listExamCycles = async (userId: string, q: Query) => {
  let access: FilterQuery<ExamCycleRecord>;
  if (await accountType(userId) === 'parent') {
    const enrollments = await parentEnrollments(userId, q);
    if (!enrollments.length) return { items: [], total: 0, page: q.page, limit: q.limit, pages: 0 };
    access = {
      status: 'published',
      $or: enrollments.map(e => ({
        organisationId: e.organisationId, schoolId: e.schoolId, branchId: e.branchId,
        academicYearId: e.academicYearId, standardIds: e.standardId,
        $or: [{ divisionIds: { $size: 0 } }, { divisionIds: e.divisionId }],
      })),
    };
  } else {
    access = await buildMasterAccessFilter(userId, 'exam.view', q, { standard: 'standardIds', division: 'divisionIds' }, 'branch') as FilterQuery<ExamCycleRecord>;
  }
  const filter: FilterQuery<ExamCycleRecord> = { $and: [access, { isDeleted: false }] };
  if (q.status && await accountType(userId) !== 'parent') filter.status = q.status as never;
  if (q.search) filter.$or = [{ name: new RegExp(q.search, 'i') }, { code: new RegExp(q.search, 'i') }];
  const [items,total] = await Promise.all([
    ExamCycleModel.find(filter).sort({ startDate: -1 }).skip((q.page-1)*q.limit).limit(q.limit),
    ExamCycleModel.countDocuments(filter),
  ]);
  return { items,total,page:q.page,limit:q.limit,pages:Math.ceil(total/q.limit) };
};
export const createExamCycle = async (userId: string, input: Record<string, unknown>) => {
  await assertMasterAccess(userId, 'exam.manage', input as never);
  await validateCycleReferences(input);
  return ExamCycleModel.create({ ...input, code: String(input.code).toUpperCase(), status: 'draft', createdBy: oid(userId), isDeleted: false });
};
export const updateExamCycle = async (userId: string, id: string, input: Record<string, unknown>) => {
  const cycle = await ExamCycleModel.findOne({ _id:id,isDeleted:false });
  if (!cycle) throw new ApiError(404,'Exam cycle was not found');
  await assertMasterAccess(userId,'exam.manage',contextOf(cycle));
  if (cycle.status !== 'draft') throw new ApiError(409,'Only draft exam cycles can be edited');
  await validateCycleReferences({ ...cycle.toObject(), ...input });
  if (input.version !== undefined && Number(input.version) !== cycle.version) throw new ApiError(409,'Exam cycle changed; reload and retry');
  Object.assign(cycle,input,{updatedBy:oid(userId)}); await cycle.save(); return cycle;
};
export const publishExamCycle = async (userId:string,id:string) => {
  const cycle=await ExamCycleModel.findOne({_id:id,isDeleted:false}); if(!cycle)throw new ApiError(404,'Exam cycle was not found');
  await assertMasterAccess(userId,'exam.publish',contextOf(cycle));
  if(cycle.status!=='draft')throw new ApiError(409,'Only a draft exam cycle can be published');
  const scheduleCount=await ExamScheduleModel.countDocuments({examCycleId:cycle._id,status:{$in:['draft','published']},isDeleted:false});
  if(!scheduleCount)throw new ApiError(409,'Create at least one exam schedule before publishing');
  cycle.status='published';cycle.publishedAt=new Date();cycle.publishedBy=oid(userId);await cycle.save();
  return cycle;
};
export const listExamSchedules = async (userId:string,q:Query) => {
  let access:FilterQuery<ExamScheduleRecord>;
  if(await accountType(userId)==='parent'){
    const enrollments=await parentEnrollments(userId,q);if(!enrollments.length)return{items:[],total:0,page:q.page,limit:q.limit,pages:0};
    access={status:{$in:['published','rescheduled']},$or:enrollments.map(e=>({organisationId:e.organisationId,schoolId:e.schoolId,branchId:e.branchId,academicYearId:e.academicYearId,standardId:e.standardId,classId:e.classId,divisionId:e.divisionId}))};
  }else access=await buildMasterAccessFilter(userId,'exam.view',q,{standard:'standardId',class:'classId',division:'divisionId'},'branch') as FilterQuery<ExamScheduleRecord>;
  const f:FilterQuery<ExamScheduleRecord>={$and:[access,{isDeleted:false}]};
  if(q.examCycleId)f.examCycleId=oid(q.examCycleId);if(q.subjectId)f.subjectId=oid(q.subjectId);if(q.status&&await accountType(userId)!=='parent')f.status=q.status as never;
  if(q.fromDate||q.toDate)f.examDate={...(q.fromDate?{$gte:q.fromDate}:{}),...(q.toDate?{$lte:q.toDate}:{})};
  const[items,total]=await Promise.all([ExamScheduleModel.find(f).sort({examDate:1,startTime:1}).skip((q.page-1)*q.limit).limit(q.limit),ExamScheduleModel.countDocuments(f)]);
  return{items,total,page:q.page,limit:q.limit,pages:Math.ceil(total/q.limit)};
};
export const getExamSchedule = async(userId:string,id:string)=>{
  const record=await ExamScheduleModel.findOne({_id:id,isDeleted:false});if(!record)throw new ApiError(404,'Exam schedule was not found');
  if(await accountType(userId)==='parent'){
    const enrollments=await parentEnrollments(userId,{page:1,limit:1,academicYearId:String(record.academicYearId)});
    const ok=enrollments.some(e=>String(e.divisionId)===String(record.divisionId))&&['published','rescheduled'].includes(record.status);
    if(!ok)throw new ApiError(404,'Exam schedule was not found');
  }else await assertMasterAccess(userId,'exam.view',contextOf(record));
  return record;
};
export const createExamSchedule=async(userId:string,input:Record<string,unknown>)=>{
  await assertMasterAccess(userId,'exam.manage',input as never);const cycle=await validateScheduleReferences(input);
  return ExamScheduleModel.create({...input,termId:input.termId??cycle.termId,status:'draft',createdBy:oid(userId),isDeleted:false});
};
export const updateExamSchedule=async(userId:string,id:string,input:Record<string,unknown>)=>{
  const record=await ExamScheduleModel.findOne({_id:id,isDeleted:false});if(!record)throw new ApiError(404,'Exam schedule was not found');
  await assertMasterAccess(userId,'exam.manage',contextOf(record));if(record.status!=='draft')throw new ApiError(409,'Only draft schedules can be edited');
  if(input.version!==undefined&&Number(input.version)!==record.version)throw new ApiError(409,'Schedule changed; reload and retry');
  const merged={...record.toObject(),...input};await validateScheduleReferences(merged,id);Object.assign(record,input,{updatedBy:oid(userId)});await record.save();return record;
};
export const publishExamSchedule=async(userId:string,id:string)=>{
  const record=await ExamScheduleModel.findOne({_id:id,isDeleted:false});if(!record)throw new ApiError(404,'Exam schedule was not found');
  await assertMasterAccess(userId,'exam.publish',contextOf(record));if(record.status!=='draft')throw new ApiError(409,'Only draft schedules can be published');
  record.status='published';record.publishedAt=new Date();record.publishedBy=oid(userId);await record.save();
  const studentIds=await activeStudentIdsForDivision(record);
  await enqueueOutboxEvent({organisationId:record.organisationId,schoolId:record.schoolId,branchId:record.branchId,academicYearId:record.academicYearId,eventType:'exam.schedule_published',aggregateType:'exam_schedule',aggregateId:record._id,payload:{examScheduleId:String(record._id),divisionId:String(record.divisionId),subjectId:String(record.subjectId),examDate:record.examDate.toISOString(),startTime:record.startTime,studentIds}});
  return record;
};
export const rescheduleExam=async(userId:string,id:string,input:Record<string,unknown>)=>{
  const old=await ExamScheduleModel.findOne({_id:id,isDeleted:false});if(!old)throw new ApiError(404,'Exam schedule was not found');
  await assertMasterAccess(userId,'exam.manage',contextOf(old));if(!['published','rescheduled'].includes(old.status))throw new ApiError(409,'Only a published schedule can be rescheduled');
  const merged={...old.toObject(),...input};await validateScheduleReferences(merged,id);
  old.status='cancelled';old.updatedBy=oid(userId);await old.save();
  const source=old.toObject() as Record<string,unknown>;
  for(const field of ['_id','createdAt','updatedAt','version','updatedBy','publishedAt','publishedBy'] as const)delete source[field];
  const { reason: _reason, ...scheduleChanges }=input;
  const replacement=await ExamScheduleModel.create({...source,...scheduleChanges,status:'rescheduled',rescheduledFromId:old._id,publishedAt:new Date(),publishedBy:oid(userId),createdBy:oid(userId)});
  const studentIds=await activeStudentIdsForDivision(replacement);
  await enqueueOutboxEvent({organisationId:replacement.organisationId,schoolId:replacement.schoolId,branchId:replacement.branchId,academicYearId:replacement.academicYearId,eventType:'exam.rescheduled',aggregateType:'exam_schedule',aggregateId:replacement._id,payload:{examScheduleId:String(replacement._id),previousScheduleId:String(old._id),divisionId:String(replacement.divisionId),subjectId:String(replacement.subjectId),examDate:replacement.examDate.toISOString(),startTime:replacement.startTime,reason:String(input.reason??''),studentIds}});
  return replacement;
};
export const cancelExamSchedule=async(userId:string,id:string,reason:string)=>{
  const record=await ExamScheduleModel.findOne({_id:id,isDeleted:false});if(!record)throw new ApiError(404,'Exam schedule was not found');
  await assertMasterAccess(userId,'exam.manage',contextOf(record));if(record.status==='completed')throw new ApiError(409,'Completed schedule cannot be cancelled');
  record.status='cancelled';record.instructions=[record.instructions,`Cancellation reason: ${reason}`].filter(Boolean).join('\n');record.updatedBy=oid(userId);await record.save();return record;
};
