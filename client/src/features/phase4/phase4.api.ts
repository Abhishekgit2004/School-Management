import { baseApi } from '@/services/baseApi';import type { ApiSuccessResponse } from '@/types/api.types';import type { AdmissionRecord,EmployeeRecord,FileAssetRecord,GuardianRecord,ListMeta,StudentEnrollmentRecord,StudentRecord,TeacherAssignmentRecord } from './phase4.types';
type ListResponse<T>=ApiSuccessResponse<T[]>&{meta:ListMeta};type Params=Record<string,string|number|boolean|undefined>;
export const phase4Api=baseApi.injectEndpoints({endpoints:(builder)=>({
 getAdmissions:builder.query<ListResponse<AdmissionRecord>,Params>({query:(params)=>({url:'/admissions',params}),providesTags:['Admission']}),
 createAdmission:builder.mutation<ApiSuccessResponse<AdmissionRecord>,Record<string,unknown>>({query:(body)=>({url:'/admissions',method:'POST',body}),invalidatesTags:['Admission']}),
 submitAdmission:builder.mutation<ApiSuccessResponse<AdmissionRecord>,string>({query:(id)=>({url:`/admissions/${id}/submit`,method:'POST'}),invalidatesTags:['Admission']}),
 decideAdmission:builder.mutation<ApiSuccessResponse<AdmissionRecord>,{id:string;body:Record<string,unknown>}>({query:({id,body})=>({url:`/admissions/${id}/decision`,method:'POST',body}),invalidatesTags:['Admission']}),
 enrollAdmission:builder.mutation<ApiSuccessResponse<{application:AdmissionRecord;student:StudentRecord}>,{id:string;rollNumber:string;admissionDate:string}>({query:({id,...body})=>({url:`/admissions/${id}/enroll`,method:'POST',body}),invalidatesTags:['Admission','Student','Guardian','StudentEnrollment']}),
 getStudents:builder.query<ListResponse<StudentRecord>,Params>({query:(params)=>({url:'/students',params}),providesTags:['Student']}),
 createStudent:builder.mutation<ApiSuccessResponse<StudentRecord>,Record<string,unknown>>({query:(body)=>({url:'/students',method:'POST',body}),invalidatesTags:['Student','StudentEnrollment']}),
 importStudents:builder.mutation<ApiSuccessResponse<{count:number;ids:string[]}>,FormData>({query:(body)=>({url:'/students/import',method:'POST',body}),invalidatesTags:['Student','StudentEnrollment']}),
 downloadStudentTemplate:builder.mutation<Blob,void>({query:()=>({url:'/students/import-template',responseHandler:(response)=>response.blob()})}),
 exportStudents:builder.mutation<Blob,Params>({query:(params)=>({url:'/students/export',params,responseHandler:(response)=>response.blob()})}),
 getGuardians:builder.query<ListResponse<GuardianRecord>,Params>({query:(params)=>({url:'/guardians',params}),providesTags:['Guardian']}),
 createGuardian:builder.mutation<ApiSuccessResponse<GuardianRecord>,Record<string,unknown>>({query:(body)=>({url:'/guardians',method:'POST',body}),invalidatesTags:['Guardian']}),
 activateGuardian:builder.mutation<ApiSuccessResponse<GuardianRecord>,string>({query:(id)=>({url:`/guardians/${id}/activate-account`,method:'POST',body:{status:'active'}}),invalidatesTags:['Guardian']}),
 getEmployees:builder.query<ListResponse<EmployeeRecord>,{kind:'teachers'|'staff';params:Params}>({query:({kind,params})=>({url:`/${kind}`,params}),providesTags:['Employee']}),
 createEmployee:builder.mutation<ApiSuccessResponse<EmployeeRecord>,{kind:'teachers'|'staff';body:Record<string,unknown>}>({query:({kind,body})=>({url:`/${kind}`,method:'POST',body}),invalidatesTags:['Employee']}),
 getTeacherAssignments:builder.query<ListResponse<TeacherAssignmentRecord>,Params>({query:(params)=>({url:'/teacher-assignments',params}),providesTags:['TeacherAssignment']}),
 createTeacherAssignment:builder.mutation<ApiSuccessResponse<TeacherAssignmentRecord>,Record<string,unknown>>({query:(body)=>({url:'/teacher-assignments',method:'POST',body}),invalidatesTags:['TeacherAssignment']}),
 getStudentEnrollments:builder.query<ListResponse<StudentEnrollmentRecord>,Params>({query:(params)=>({url:'/student-enrollments',params}),providesTags:['StudentEnrollment']}),
 getEntityFiles:builder.query<ApiSuccessResponse<FileAssetRecord[]>,{entityType:string;entityId:string}>({query:({entityType,entityId})=>`/files/entity/${entityType}/${entityId}`,providesTags:['File']}),
 uploadEntityFile:builder.mutation<ApiSuccessResponse<FileAssetRecord>,FormData>({query:(body)=>({url:'/files',method:'POST',body}),invalidatesTags:['File']}),
 downloadEntityFile:builder.mutation<Blob,string>({query:(id)=>({url:`/files/${id}/content`,responseHandler:(response)=>response.blob()})}),
})});
export const{useGetAdmissionsQuery,useCreateAdmissionMutation,useSubmitAdmissionMutation,useDecideAdmissionMutation,useEnrollAdmissionMutation,useGetStudentsQuery,useCreateStudentMutation,useImportStudentsMutation,useDownloadStudentTemplateMutation,useExportStudentsMutation,useGetGuardiansQuery,useCreateGuardianMutation,useActivateGuardianMutation,useGetEmployeesQuery,useCreateEmployeeMutation,useGetTeacherAssignmentsQuery,useCreateTeacherAssignmentMutation,useGetStudentEnrollmentsQuery,useGetEntityFilesQuery,useUploadEntityFileMutation,useDownloadEntityFileMutation}=phase4Api;
