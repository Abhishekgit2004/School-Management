import { baseApi } from '@/services/baseApi';
import type { ApiSuccessResponse } from '@/types/api.types';
import type { AuthUser, PermissionGrant, RoleAssignment, PermissionScope } from '@/types/auth.types';
export interface PermissionDefinition { id:string; _id:string; code:string; module:string; action:string; description:string; allowedScopes:PermissionScope[]; }
export interface RoleRecord { _id:string; code:string; name:string; description:string; isSystem:boolean; accountTypes:string[]; permissions:PermissionGrant[]; }
export interface UserListResponse extends ApiSuccessResponse<AuthUser[]> { meta:{page:number;limit:number;total:number;pages:number}; }
export const accessApi=baseApi.injectEndpoints({endpoints:(builder)=>({
 getMyAccess:builder.query<ApiSuccessResponse<{permissions:PermissionGrant[];roleAssignments:RoleAssignment[]}>,void>({query:()=>'/permissions/me',providesTags:['Permission']}),
 getPermissions:builder.query<ApiSuccessResponse<PermissionDefinition[]>,void>({query:()=>'/permissions',providesTags:['Permission']}),
 getRoles:builder.query<ApiSuccessResponse<RoleRecord[]>,void>({query:()=>'/roles',providesTags:['Role']}),
 getUsers:builder.query<UserListResponse,{page?:number;limit?:number;search?:string}>({query:(params)=>({url:'/users',params}),providesTags:['User']}),
 createStaff:builder.mutation<ApiSuccessResponse<AuthUser>,{firstName:string;lastName:string;email:string;mobileNumber?:string;temporaryPassword:string;preferredLanguage:'en'|'hi'|'mr';organisationId:string;schoolId?:string;branchId?:string}>({query:(body)=>({url:'/users/staff',method:'POST',body}),invalidatesTags:['User']}),
 assignRole:builder.mutation<ApiSuccessResponse<unknown>,{userId:string;roleId:string;scopeType:PermissionScope;organisationId?:string;schoolId?:string;branchId?:string;academicYearId?:string;standardIds:string[];classIds:string[];divisionIds:string[];studentIds:string[]}>({query:(body)=>({url:'/roles/assignments',method:'POST',body}),invalidatesTags:['Role','User','Permission']}),
}),overrideExisting:false});
export const {useGetMyAccessQuery,useGetPermissionsQuery,useGetRolesQuery,useGetUsersQuery,useCreateStaffMutation,useAssignRoleMutation}=accessApi;
