import { Types } from 'mongoose';
import { AcademicYearModel } from '../modules/academicYears/academicYear.model.js';
import { BranchModel } from '../modules/branches/branch.model.js';
import { ClassModel } from '../modules/classes/class.model.js';
import { DivisionModel } from '../modules/divisions/division.model.js';
import { HolidayModel } from '../modules/holidays/holiday.model.js';
import { LecturePeriodModel } from '../modules/lecturePeriods/lecturePeriod.model.js';
import { OrganisationModel } from '../modules/organisations/organisation.model.js';
import { SchoolModel } from '../modules/schools/school.model.js';
import { ShiftModel } from '../modules/shifts/shift.model.js';
import { StandardModel } from '../modules/standards/standard.model.js';
import { SubjectModel } from '../modules/subjects/subject.model.js';
import { TermModel } from '../modules/terms/term.model.js';
import { DEV_IDS } from './seed.constants.js';

const id = (value: string) => new Types.ObjectId(value);

export const seedMasterData = async (): Promise<void> => {
  const organisationId=id(DEV_IDS.organisationId),schoolId=id(DEV_IDS.schoolId),branchId=id(DEV_IDS.branchId),academicYearId=id(DEV_IDS.academicYearId),standardId=id(DEV_IDS.standardId),classId=id(DEV_IDS.classId),divisionId=id(DEV_IDS.divisionId),shiftId=id(DEV_IDS.shiftId);
  await OrganisationModel.updateOne({_id:organisationId},{$set:{name:'Demo Education Organisation',code:'DEO',legalName:'Demo Education Organisation Private Limited',defaultLanguage:'en',timezone:'Asia/Kolkata',contactEmail:'admin@schoolerp.local',contactPhone:'+919999999999',status:'active',isDeleted:false}},{upsert:true});
  await SchoolModel.updateOne({_id:schoolId},{$set:{organisationId,name:'Demo Public School',code:'DPS',registrationNumber:'DPS-MH-001',defaultLanguage:'en',timezone:'Asia/Kolkata',contactEmail:'school@schoolerp.local',contactPhone:'+919999999998',address:{line1:'Knowledge Road',city:'Mumbai',state:'Maharashtra',postalCode:'400001',country:'India'},status:'active',isDeleted:false}},{upsert:true});
  await BranchModel.updateOne({_id:branchId},{$set:{organisationId,schoolId,name:'Mumbai Main Branch',code:'MUM',timezone:'Asia/Kolkata',contactEmail:'mumbai@schoolerp.local',contactPhone:'+919999999997',address:{line1:'Education Campus',city:'Mumbai',state:'Maharashtra',postalCode:'400001',country:'India'},status:'active',isDeleted:false}},{upsert:true});
  await AcademicYearModel.updateOne({_id:academicYearId},{$set:{organisationId,schoolId,branchId,name:'2026-2027',code:'AY2627',startDate:new Date('2026-06-01T00:00:00.000Z'),endDate:new Date('2027-04-30T23:59:59.999Z'),status:'active',isDeleted:false}},{upsert:true});
  await StandardModel.updateOne({_id:standardId},{$set:{organisationId,schoolId,branchId,academicYearId,name:'Standard 8',code:'STD8',numericLevel:8,order:8,description:'Eighth standard',status:'active',isDeleted:false}},{upsert:true});
  await ShiftModel.updateOne({_id:shiftId},{$set:{organisationId,schoolId,branchId,academicYearId,name:'Morning Shift',code:'MORNING',startTime:'07:30',endTime:'13:30',workingDays:[1,2,3,4,5,6],status:'active',isDeleted:false}},{upsert:true});
  await ClassModel.updateOne({_id:classId},{$set:{organisationId,schoolId,branchId,academicYearId,standardId,shiftId,name:'Standard 8 Morning',code:'STD8-M',capacity:120,roomLabel:'Floor 2',status:'active',isDeleted:false}},{upsert:true});
  await DivisionModel.updateOne({_id:divisionId},{$set:{organisationId,schoolId,branchId,academicYearId,standardId,classId,name:'Division A',code:'A',capacity:40,roomLabel:'Room 201',order:1,status:'active',isDeleted:false}},{upsert:true});
  await SubjectModel.updateOne({_id:id(DEV_IDS.subjectId)},{$set:{organisationId,schoolId,branchId,academicYearId,standardId,classIds:[classId],name:'Mathematics',code:'MATH8',shortName:'Maths',subjectType:'core',weeklyLectureTarget:6,hasPractical:false,status:'active',isDeleted:false}},{upsert:true});
  await LecturePeriodModel.updateOne({_id:id(DEV_IDS.lecturePeriodId)},{$set:{organisationId,schoolId,branchId,academicYearId,shiftId,name:'Lecture 1',code:'L1',periodNumber:1,startTime:'07:30',endTime:'08:15',isBreak:false,status:'active',isDeleted:false}},{upsert:true});
  await TermModel.updateOne({_id:id(DEV_IDS.termId)},{$set:{organisationId,schoolId,branchId,academicYearId,name:'Term 1',code:'T1',termType:'term',sequence:1,startDate:new Date('2026-06-01T00:00:00.000Z'),endDate:new Date('2026-10-31T23:59:59.999Z'),status:'active',isDeleted:false}},{upsert:true});
  await HolidayModel.updateOne({_id:id(DEV_IDS.holidayId)},{$set:{organisationId,schoolId,branchId,academicYearId,title:{en:'Independence Day',hi:'स्वतंत्रता दिवस',mr:'स्वातंत्र्य दिन'},description:{en:'School holiday'},holidayType:'public',startDate:new Date('2026-08-15T00:00:00.000Z'),endDate:new Date('2026-08-15T23:59:59.999Z'),isWorkingDay:false,standardIds:[],classIds:[],status:'published',isDeleted:false}},{upsert:true});
};
