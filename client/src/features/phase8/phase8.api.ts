import{baseApi}from'@/services/baseApi';import type{ApiSuccessResponse}from'@/types/api.types';import type{ExamCycle,ExamSchedule,ListMeta,Marksheet,QuestionPaper,QuestionPaperVersion,ResultAnalytics,ResultBatch,StudentMark,StudentResult}from'./phase8.types';
type Params=Record<string,string|number|boolean|undefined>;type ListResponse<T>=ApiSuccessResponse<T[]>&{meta:ListMeta};
export const phase8Api=baseApi.injectEndpoints({endpoints:b=>({
 getExamCycles:b.query<ListResponse<ExamCycle>,Params>({query:params=>({url:'/examinations/cycles',params}),providesTags:['Exam']}),
 createExamCycle:b.mutation<ApiSuccessResponse<ExamCycle>,Record<string,unknown>>({query:body=>({url:'/examinations/cycles',method:'POST',body}),invalidatesTags:['Exam']}),
 publishExamCycle:b.mutation<ApiSuccessResponse<ExamCycle>,string>({query:id=>({url:`/examinations/cycles/${id}/publish`,method:'POST'}),invalidatesTags:['Exam']}),
 getExamSchedules:b.query<ListResponse<ExamSchedule>,Params>({query:params=>({url:'/examinations/schedules',params}),providesTags:['Exam']}),
 createExamSchedule:b.mutation<ApiSuccessResponse<ExamSchedule>,Record<string,unknown>>({query:body=>({url:'/examinations/schedules',method:'POST',body}),invalidatesTags:['Exam']}),
 publishExamSchedule:b.mutation<ApiSuccessResponse<ExamSchedule>,string>({query:id=>({url:`/examinations/schedules/${id}/publish`,method:'POST'}),invalidatesTags:['Exam']}),
 rescheduleExam:b.mutation<ApiSuccessResponse<ExamSchedule>,{id:string;body:Record<string,unknown>}>({query:({id,body})=>({url:`/examinations/schedules/${id}/reschedule`,method:'POST',body}),invalidatesTags:['Exam']}),
 getQuestionPapers:b.query<ListResponse<QuestionPaper>,Params>({query:params=>({url:'/question-papers',params}),providesTags:['QuestionPaper']}),
 createQuestionPaper:b.mutation<ApiSuccessResponse<QuestionPaper>,Record<string,unknown>>({query:body=>({url:'/question-papers',method:'POST',body}),invalidatesTags:['QuestionPaper']}),
 addQuestionPaperVersion:b.mutation<ApiSuccessResponse<QuestionPaperVersion>,{id:string;body:Record<string,unknown>}>({query:({id,body})=>({url:`/question-papers/${id}/versions`,method:'POST',body}),invalidatesTags:['QuestionPaper']}),
 questionPaperAction:b.mutation<ApiSuccessResponse<QuestionPaper>,{id:string;action:string;comment?:string}>({query:({id,...body})=>({url:`/question-papers/${id}/actions`,method:'POST',body}),invalidatesTags:['QuestionPaper']}),
 getMarksheets:b.query<ListResponse<Marksheet>,Params>({query:params=>({url:'/marks',params}),providesTags:['Marksheet']}),
 getMarksheet:b.query<ApiSuccessResponse<{marksheet:Marksheet;entries:StudentMark[]}>,string>({query:id=>`/marks/${id}`,providesTags:['Marksheet']}),
 createMarksheet:b.mutation<ApiSuccessResponse<Marksheet>,Record<string,unknown>>({query:body=>({url:'/marks',method:'POST',body}),invalidatesTags:['Marksheet']}),
 saveMarks:b.mutation<ApiSuccessResponse<{marksheet:Marksheet;entries:StudentMark[]}>,{id:string;entries:Array<Record<string,unknown>>;version?:number}>({query:({id,...body})=>({url:`/marks/${id}/entries`,method:'PUT',body}),invalidatesTags:['Marksheet']}),
 transitionMarksheet:b.mutation<ApiSuccessResponse<Marksheet>,{id:string;action:'submit'|'verify'|'lock'}>({query:({id,action})=>({url:`/marks/${id}/${action}`,method:'POST'}),invalidatesTags:['Marksheet','Exam']}),
 downloadMarksTemplate:b.mutation<Blob,string>({query:id=>({url:`/marks/${id}/import-template`,responseHandler:r=>r.blob()})}),
 importMarks:b.mutation<ApiSuccessResponse<Record<string,unknown>>,{id:string;body:FormData}>({query:({id,body})=>({url:`/marks/${id}/import`,method:'POST',body}),invalidatesTags:['Marksheet']}),
 getResultBatches:b.query<ListResponse<ResultBatch>,Params>({query:params=>({url:'/results/batches',params}),providesTags:['Result']}),
 generateResults:b.mutation<ApiSuccessResponse<ResultBatch>,Record<string,unknown>>({query:body=>({url:'/results/batches',method:'POST',body}),invalidatesTags:['Result']}),
 transitionResult:b.mutation<ApiSuccessResponse<ResultBatch>,{id:string;action:'approve'|'publish'}>({query:({id,action})=>({url:`/results/batches/${id}/${action}`,method:'POST'}),invalidatesTags:['Result','Notification']}),
 getStudentResults:b.query<ListResponse<StudentResult>,Params>({query:params=>({url:'/results/students',params}),providesTags:['Result']}),
 getResultAnalytics:b.query<ApiSuccessResponse<ResultAnalytics>,Params>({query:params=>({url:'/results/analytics',params}),providesTags:['Result']}),
 downloadReportCard:b.mutation<Blob,string>({query:id=>({url:`/results/${id}/report-card.pdf`,responseHandler:r=>r.blob()})}),
 downloadHallTicket:b.mutation<Blob,{examCycleId:string;studentId:string}>({query:({examCycleId,studentId})=>({url:`/results/hall-tickets/${examCycleId}/${studentId}.pdf`,responseHandler:r=>r.blob()})})
})});
export const{useGetExamCyclesQuery,useCreateExamCycleMutation,usePublishExamCycleMutation,useGetExamSchedulesQuery,useCreateExamScheduleMutation,usePublishExamScheduleMutation,useRescheduleExamMutation,useGetQuestionPapersQuery,useCreateQuestionPaperMutation,useAddQuestionPaperVersionMutation,useQuestionPaperActionMutation,useGetMarksheetsQuery,useGetMarksheetQuery,useCreateMarksheetMutation,useSaveMarksMutation,useTransitionMarksheetMutation,useDownloadMarksTemplateMutation,useImportMarksMutation,useGetResultBatchesQuery,useGenerateResultsMutation,useTransitionResultMutation,useGetStudentResultsQuery,useGetResultAnalyticsQuery,useDownloadReportCardMutation,useDownloadHallTicketMutation}=phase8Api;
