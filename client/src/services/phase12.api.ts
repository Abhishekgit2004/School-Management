import { baseApi } from './baseApi';import type { ApiSuccessResponse } from '@/types/api.types';
export interface DashboardMetric{key:string;label:string;value:number|string;unit?:string;severity?:'neutral'|'success'|'warning'|'critical';href?:string}export interface DashboardPayload{kind:'head_office'|'principal'|'teacher'|'parent'|'staff';generatedAt:string;metrics:DashboardMetric[];sections:Array<{key:string;title:string;items:any[]}>;context:Record<string,string|null>}
export interface ReportDefinition{key:string;title:string;description:string;columns:Array<{key:string;label:string}>;sensitive:boolean}export interface ExportJob{_id:string;reportKey:string;format:string;status:string;progress:number;rowCount:number;fileName?:string;error?:string;createdAt:string;expiresAt:string}
export interface ApprovalItem{module:string;resourceId:string;title:string;status:string;requestedAt:string;amountMinor?:number;route:string;context:Record<string,string>}
export interface AuditLog{_id:string;createdAt:string;userId?:string;accountType?:string;action:string;resource:string;resourceId?:string;branchId?:string;ipAddress:string;userAgent:string;requestId:string;metadata?:Record<string,unknown>}
export const phase12Api=baseApi.injectEndpoints({endpoints:(b)=>({
 getDashboard:b.query<ApiSuccessResponse<DashboardPayload>,Record<string,string>|void>({query:(params)=>({url:'/dashboards',params}),providesTags:['Dashboard']}),
 getReportCatalog:b.query<ApiSuccessResponse<ReportDefinition[]>,void>({query:()=>'/reports/catalog',providesTags:['Report']}),
 previewReport:b.mutation<ApiSuccessResponse<{definition:ReportDefinition;rows:Record<string,unknown>[];totalReturned:number;truncated:boolean}>,{reportKey:string;filters:Record<string,unknown>;limit:number}>({query:(body)=>({url:'/reports/preview',method:'POST',body})}),
 createReportExport:b.mutation<Blob|ApiSuccessResponse<ExportJob>,{reportKey:string;format:'csv'|'xlsx'|'pdf';filters:Record<string,unknown>;background:boolean}>({query:(body)=>({url:'/reports/exports',method:'POST',body,responseHandler:async(response)=>response.status===202?response.json():response.blob()}),invalidatesTags:['ReportExport']}),
 getReportExports:b.query<ApiSuccessResponse<ExportJob[]>,void>({query:()=>'/reports/exports',providesTags:['ReportExport']}),
 downloadReportExport:b.mutation<Blob,string>({query:(id)=>({url:`/reports/exports/${id}/download`,responseHandler:(response)=>response.blob()})}),
 getApprovals:b.query<ApiSuccessResponse<ApprovalItem[]>,{module?:string}>({query:(params)=>({url:'/approvals/inbox',params}),providesTags:['Approval']}),
 getAuditLogs:b.query<ApiSuccessResponse<AuditLog[]>,Record<string,unknown>>({query:(params)=>({url:'/audit',params}),providesTags:['Audit']}),
}),overrideExisting:false});
export const{useGetDashboardQuery,useGetReportCatalogQuery,usePreviewReportMutation,useCreateReportExportMutation,useGetReportExportsQuery,useDownloadReportExportMutation,useGetApprovalsQuery,useGetAuditLogsQuery}=phase12Api;
