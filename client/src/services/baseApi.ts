import { createApi, fetchBaseQuery, type BaseQueryFn, type FetchArgs, type FetchBaseQueryError } from '@reduxjs/toolkit/query/react';
import { Mutex } from 'async-mutex';
import { clientEnv } from '@/config/env';
import type { RootState } from '@/app/store';
import { authCleared, credentialsReceived } from '@/features/auth/auth.slice';
import { readStoredAccountType } from '@/features/auth/auth.storage';
import type { ApiSuccessResponse } from '@/types/api.types';
import type { AuthData, AccountType } from '@/types/auth.types';

const rawBaseQuery = fetchBaseQuery({
  baseUrl: clientEnv.VITE_API_BASE_URL,
  credentials: 'include',
  prepareHeaders: (headers, api) => {
    headers.set('accept','application/json');
    const state=api.getState() as RootState;
    if (state.auth.accessToken) headers.set('authorization',`Bearer ${state.auth.accessToken}`);
    const context=state.schoolContext;
    if (context.organisationId) headers.set('x-organisation-id',context.organisationId);
    if (context.schoolId) headers.set('x-school-id',context.schoolId);
    if (context.branchId) headers.set('x-branch-id',context.branchId);
    if (context.academicYearId) headers.set('x-academic-year-id',context.academicYearId);
    return headers;
  },
});
const mutex = new Mutex();
const refreshUrls: Record<AccountType,string>={ staff:'/auth/staff/refresh', parent:'/auth/parents/refresh', super_admin:'/auth/super-admin/refresh' };
const requestUrl=(args:string|FetchArgs)=>typeof args==='string'?args:args.url;
const isRefreshRequest=(args:string|FetchArgs)=>requestUrl(args).includes('/refresh');
const isPublicAuthRequest=(args:string|FetchArgs)=>/\/auth\/(staff|parents|super-admin)\/(login|request-otp|verify-otp|forgot-password|reset-password)/.test(requestUrl(args));

const baseQueryWithReauth: BaseQueryFn<string|FetchArgs,unknown,FetchBaseQueryError> = async (args,api,extraOptions) => {
  await mutex.waitForUnlock();
  let result=await rawBaseQuery(args,api,extraOptions);
  if (result.error?.status===401 && !isRefreshRequest(args) && !isPublicAuthRequest(args)) {
    if (!mutex.isLocked()) {
      const release=await mutex.acquire();
      try {
        const state=api.getState() as RootState;
        const accountType=state.auth.accountType ?? readStoredAccountType();
        if (!accountType) { api.dispatch(authCleared()); return result; }
        const refreshResult=await rawBaseQuery({ url:refreshUrls[accountType],method:'POST' },api,extraOptions);
        if (refreshResult.data) {
          const payload=refreshResult.data as ApiSuccessResponse<AuthData>;
          api.dispatch(credentialsReceived(payload.data));
          result=await rawBaseQuery(args,api,extraOptions);
        } else api.dispatch(authCleared());
      } finally { release(); }
    } else {
      await mutex.waitForUnlock();
      result=await rawBaseQuery(args,api,extraOptions);
    }
  }
  return result;
};

export const baseApi=createApi({ reducerPath:'api', baseQuery:baseQueryWithReauth, tagTypes:['Health','Auth','Session','Role','Permission','User','MasterData','Admission','Student','Guardian','Employee','TeacherAssignment','StudentEnrollment','File','Timetable','LectureInstance','Attendance','AttendanceReport','AttendanceCorrection','Substitution','Syllabus','LessonPlan','TeachingLog','SyllabusProgress','SyllabusDelay','Homework','StudyMaterial','Notice','Notification','Exam','QuestionPaper','Marksheet','Result','Fee','FeeInvoice','Finance','Expense','StaffAttendance','Leave','Payroll','Certificate','Inventory','ParentMeeting','Helpdesk','Warning','Discipline','Achievement','Event','Sport','Transport','Dashboard','Report','ReportExport','Approval','Audit'], endpoints:()=>({}) });
