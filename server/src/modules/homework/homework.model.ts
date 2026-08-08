import { model, Schema, type Types } from 'mongoose';

export const HOMEWORK_TYPES = ['homework','classwork','assignment','project','worksheet','revision_material','notes'] as const;
export const HOMEWORK_STATUSES = ['draft','published','closed','archived'] as const;
export const HOMEWORK_STUDENT_STATUSES = ['pending','completed','late','exempted'] as const;

export interface HomeworkRecord {
  _id: Types.ObjectId;
  organisationId: Types.ObjectId;
  schoolId: Types.ObjectId;
  branchId: Types.ObjectId;
  academicYearId: Types.ObjectId;
  standardId: Types.ObjectId;
  classId: Types.ObjectId;
  divisionId: Types.ObjectId;
  subjectId: Types.ObjectId;
  teacherEmployeeId: Types.ObjectId;
  teacherAssignmentId?: Types.ObjectId;
  lessonPlanId?: Types.ObjectId;
  syllabusNodeIds: Types.ObjectId[];
  type: typeof HOMEWORK_TYPES[number];
  title: string;
  instructions: string;
  attachmentFileIds: Types.ObjectId[];
  videoLinks: string[];
  assignedDate: Date;
  dueDate?: Date;
  submissionRequired: boolean;
  notifyParents: boolean;
  status: typeof HOMEWORK_STATUSES[number];
  publishedAt?: Date;
  closedAt?: Date;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  isDeleted: boolean;
  deletedAt?: Date;
  deletedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
  version: number;
}

const homeworkSchema = new Schema<HomeworkRecord>({
  organisationId:{type:Schema.Types.ObjectId,required:true,index:true},
  schoolId:{type:Schema.Types.ObjectId,required:true,index:true},
  branchId:{type:Schema.Types.ObjectId,required:true,index:true},
  academicYearId:{type:Schema.Types.ObjectId,required:true,index:true},
  standardId:{type:Schema.Types.ObjectId,required:true,index:true},
  classId:{type:Schema.Types.ObjectId,required:true,index:true},
  divisionId:{type:Schema.Types.ObjectId,required:true,index:true},
  subjectId:{type:Schema.Types.ObjectId,required:true,index:true},
  teacherEmployeeId:{type:Schema.Types.ObjectId,required:true,ref:'Employee',index:true},
  teacherAssignmentId:{type:Schema.Types.ObjectId,ref:'TeacherAssignment',index:true},
  lessonPlanId:{type:Schema.Types.ObjectId,ref:'LessonPlan',index:true},
  syllabusNodeIds:{type:[Schema.Types.ObjectId],default:[],ref:'SyllabusNode'},
  type:{type:String,enum:HOMEWORK_TYPES,required:true,index:true},
  title:{type:String,required:true,trim:true,maxlength:220},
  instructions:{type:String,required:true,trim:true,maxlength:5000},
  attachmentFileIds:{type:[Schema.Types.ObjectId],default:[]},
  videoLinks:{type:[String],default:[]},
  assignedDate:{type:Date,required:true,index:true},
  dueDate:{type:Date,index:true},
  submissionRequired:{type:Boolean,default:false},
  notifyParents:{type:Boolean,default:true},
  status:{type:String,enum:HOMEWORK_STATUSES,default:'draft',index:true},
  publishedAt:Date,
  closedAt:Date,
  createdBy:Schema.Types.ObjectId,
  updatedBy:Schema.Types.ObjectId,
  isDeleted:{type:Boolean,default:false,index:true},
  deletedAt:Date,
  deletedBy:Schema.Types.ObjectId,
},{timestamps:true,versionKey:'version'});
homeworkSchema.index({branchId:1,academicYearId:1,divisionId:1,assignedDate:-1,status:1,isDeleted:1});
homeworkSchema.index({branchId:1,academicYearId:1,teacherEmployeeId:1,status:1,dueDate:1,isDeleted:1});
homeworkSchema.index({branchId:1,academicYearId:1,subjectId:1,classId:1,divisionId:1,status:1,isDeleted:1});
export const HomeworkModel = model<HomeworkRecord>('Homework', homeworkSchema);

export interface HomeworkStudentStatusRecord {
  _id: Types.ObjectId;
  organisationId: Types.ObjectId;
  schoolId: Types.ObjectId;
  branchId: Types.ObjectId;
  academicYearId: Types.ObjectId;
  homeworkId: Types.ObjectId;
  studentId: Types.ObjectId;
  enrollmentId: Types.ObjectId;
  status: typeof HOMEWORK_STUDENT_STATUSES[number];
  submittedAt?: Date;
  teacherRemarks?: string;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
  version: number;
}
const studentStatusSchema = new Schema<HomeworkStudentStatusRecord>({
  organisationId:{type:Schema.Types.ObjectId,required:true,index:true},schoolId:{type:Schema.Types.ObjectId,required:true,index:true},branchId:{type:Schema.Types.ObjectId,required:true,index:true},academicYearId:{type:Schema.Types.ObjectId,required:true,index:true},
  homeworkId:{type:Schema.Types.ObjectId,required:true,ref:'Homework',index:true},studentId:{type:Schema.Types.ObjectId,required:true,ref:'Student',index:true},enrollmentId:{type:Schema.Types.ObjectId,required:true,ref:'StudentEnrollment',index:true},
  status:{type:String,enum:HOMEWORK_STUDENT_STATUSES,default:'pending',index:true},submittedAt:Date,teacherRemarks:{type:String,trim:true,maxlength:1500},updatedBy:Schema.Types.ObjectId,
},{timestamps:true,versionKey:'version'});
studentStatusSchema.index({homeworkId:1,studentId:1},{unique:true});
studentStatusSchema.index({branchId:1,academicYearId:1,studentId:1,status:1,updatedAt:-1});
export const HomeworkStudentStatusModel = model<HomeworkStudentStatusRecord>('HomeworkStudentStatus', studentStatusSchema);
