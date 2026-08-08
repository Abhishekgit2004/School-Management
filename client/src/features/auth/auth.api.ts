import { baseApi } from '@/services/baseApi';
import type { ApiSuccessResponse } from '@/types/api.types';
import type { AccountType, AuthData, SessionItem } from '@/types/auth.types';
import { authCleared, credentialsReceived, userUpdated } from './auth.slice';

const accountPath: Record<AccountType,string>={ staff:'staff', parent:'parents', super_admin:'super-admin' };
export const authApi=baseApi.injectEndpoints({ endpoints:(builder)=>({
  passwordLogin:builder.mutation<ApiSuccessResponse<AuthData>,{accountType:'staff'|'super_admin';identifier:string;password:string}>({
    query:({accountType,...body})=>({url:`/auth/${accountPath[accountType]}/login`,method:'POST',body}),
    async onQueryStarted(_arg,{dispatch,queryFulfilled}){ const {data}=await queryFulfilled; dispatch(credentialsReceived(data.data)); },
    invalidatesTags:['Auth','Session'],
  }),

  forgotPassword:builder.mutation<ApiSuccessResponse<{devResetToken?:string}>,{accountType:'staff'|'super_admin';identifier:string}>({ query:({accountType,...body})=>({url:`/auth/${accountPath[accountType]}/forgot-password`,method:'POST',body}) }),
  resetPassword:builder.mutation<ApiSuccessResponse<Record<string,never>>,{accountType:'staff'|'super_admin';token:string;newPassword:string}>({ query:({accountType,...body})=>({url:`/auth/${accountPath[accountType]}/reset-password`,method:'POST',body}) }),
  requestParentOtp:builder.mutation<ApiSuccessResponse<{challengeId:string;expiresInSeconds:number;devOtp?:string}>,{mobileNumber:string}>({ query:(body)=>({url:'/auth/parents/request-otp',method:'POST',body}) }),
  verifyParentOtp:builder.mutation<ApiSuccessResponse<AuthData>,{challengeId:string;otp:string}>({
    query:(body)=>({url:'/auth/parents/verify-otp',method:'POST',body}), async onQueryStarted(_arg,{dispatch,queryFulfilled}){const {data}=await queryFulfilled;dispatch(credentialsReceived(data.data));}, invalidatesTags:['Auth','Session'],
  }),
  refresh:builder.mutation<ApiSuccessResponse<AuthData>,AccountType>({ query:(accountType)=>({url:`/auth/${accountPath[accountType]}/refresh`,method:'POST'}), async onQueryStarted(_arg,{dispatch,queryFulfilled}){try{const {data}=await queryFulfilled;dispatch(credentialsReceived(data.data));}catch{dispatch(authCleared());}} }),
  logout:builder.mutation<ApiSuccessResponse<Record<string,never>>,AccountType>({ query:(accountType)=>({url:`/auth/${accountPath[accountType]}/logout`,method:'POST'}), async onQueryStarted(_arg,{dispatch,queryFulfilled}){try{await queryFulfilled;}finally{dispatch(authCleared());dispatch(baseApi.util.resetApiState());}} }),
  logoutAll:builder.mutation<ApiSuccessResponse<Record<string,never>>,void>({ query:()=>({url:'/auth/logout-all',method:'POST'}), async onQueryStarted(_arg,{dispatch,queryFulfilled}){try{await queryFulfilled;}finally{dispatch(authCleared());dispatch(baseApi.util.resetApiState());}} }),
  getMe:builder.query<ApiSuccessResponse<Omit<AuthData,'accessToken'|'expiresInSeconds'>>,void>({query:()=>'/auth/me',providesTags:['Auth']}),
  changePassword:builder.mutation<ApiSuccessResponse<{accessToken:string;expiresInSeconds:number;user:AuthData['user']}>,{currentPassword:string;newPassword:string}>({
    query:(body)=>({url:'/auth/change-password',method:'POST',body}), async onQueryStarted(_arg,{dispatch,getState,queryFulfilled}){const {data}=await queryFulfilled;const state=getState() as {auth:{permissions:AuthData['permissions'];roleAssignments:AuthData['roleAssignments']}};dispatch(credentialsReceived({accessToken:data.data.accessToken,expiresInSeconds:data.data.expiresInSeconds,user:data.data.user,permissions:state.auth.permissions,roleAssignments:state.auth.roleAssignments}));dispatch(userUpdated(data.data.user));},
  }),
  listSessions:builder.query<ApiSuccessResponse<SessionItem[]>,void>({query:()=>'/sessions',providesTags:['Session']}),
  revokeSession:builder.mutation<ApiSuccessResponse<Record<string,never>>,string>({query:(sessionId)=>({url:`/sessions/${sessionId}`,method:'DELETE'}),invalidatesTags:['Session']}),
}), overrideExisting:false });
export const { usePasswordLoginMutation,useForgotPasswordMutation,useResetPasswordMutation,useRequestParentOtpMutation,useVerifyParentOtpMutation,useRefreshMutation,useLogoutMutation,useLogoutAllMutation,useGetMeQuery,useChangePasswordMutation,useListSessionsQuery,useRevokeSessionMutation }=authApi;
