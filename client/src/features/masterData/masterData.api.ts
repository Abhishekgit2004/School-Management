import { baseApi } from '@/services/baseApi';import type { ApiSuccessResponse } from '@/types/api.types';import type { MasterListParams,MasterRecord,MasterResource } from './masterData.types';
interface ListMeta{page:number;limit:number;total:number;pages:number;}type ListResponse=ApiSuccessResponse<MasterRecord[]>&{meta:ListMeta};
const paramsWithoutResource=(input:MasterListParams)=>{const{resource:_resource,...params}=input;return params;};
export const masterDataApi=baseApi.injectEndpoints({endpoints:(builder)=>({
 getMasterRecords:builder.query<ListResponse,MasterListParams>({query:(input)=>({url:`/${input.resource}`,params:paramsWithoutResource(input)}),providesTags:(_r,_e,arg)=>[{type:'MasterData',id:arg.resource}]}),
 createMasterRecord:builder.mutation<ApiSuccessResponse<MasterRecord>,{resource:MasterResource;body:Record<string,unknown>}>({query:({resource,body})=>({url:`/${resource}`,method:'POST',body}),invalidatesTags:(_r,_e,arg)=>[{type:'MasterData',id:arg.resource}]}),
 updateMasterRecord:builder.mutation<ApiSuccessResponse<MasterRecord>,{resource:MasterResource;id:string;body:Record<string,unknown>}>({query:({resource,id,body})=>({url:`/${resource}/${id}`,method:'PATCH',body}),invalidatesTags:(_r,_e,arg)=>[{type:'MasterData',id:arg.resource}]}),
 archiveMasterRecord:builder.mutation<ApiSuccessResponse<MasterRecord>,{resource:MasterResource;id:string}>({query:({resource,id})=>({url:`/${resource}/${id}`,method:'DELETE'}),invalidatesTags:(_r,_e,arg)=>[{type:'MasterData',id:arg.resource}]}),
 activateAcademicYear:builder.mutation<ApiSuccessResponse<MasterRecord>,string>({query:(id)=>({url:`/academic-years/${id}/activate`,method:'POST'}),invalidatesTags:[{type:'MasterData',id:'academic-years'}]}),
 closeAcademicYear:builder.mutation<ApiSuccessResponse<MasterRecord>,string>({query:(id)=>({url:`/academic-years/${id}/close`,method:'POST'}),invalidatesTags:[{type:'MasterData',id:'academic-years'}]}),
})});
export const{useGetMasterRecordsQuery,useCreateMasterRecordMutation,useUpdateMasterRecordMutation,useArchiveMasterRecordMutation,useActivateAcademicYearMutation,useCloseAcademicYearMutation}=masterDataApi;
