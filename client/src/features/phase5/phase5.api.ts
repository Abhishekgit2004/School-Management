import { baseApi } from '@/services/baseApi';
import type { ApiSuccessResponse } from '@/types/api.types';
import type { AttendanceCorrection, AttendanceSession, AttendanceSessionDetails, AttendanceSummaryRow, AvailableSubstitute, LectureInstance, ListMeta, Substitution, TimetableSlot } from './phase5.types';
type Params = Record<string, string | number | boolean | undefined>;
type ListResponse<T> = ApiSuccessResponse<T[]> & {
    meta: ListMeta;
};
export const phase5Api = baseApi.injectEndpoints({ endpoints: (builder) => ({
        getTimetable: builder.query<ListResponse<TimetableSlot>, Params>({ query: (params) => ({ url: '/timetable', params }), providesTags: ['Timetable'] }), createTimetable: builder.mutation<ApiSuccessResponse<TimetableSlot>, Record<string, unknown>>({ query: (body) => ({ url: '/timetable', method: 'POST', body }), invalidatesTags: ['Timetable'] }), publishTimetable: builder.mutation<ApiSuccessResponse<TimetableSlot>, string>({ query: (id) => ({ url: `/timetable/${id}/publish`, method: 'POST' }), invalidatesTags: ['Timetable'] }), getTimetableCoverage: builder.query<ApiSuccessResponse<Array<{
            subjectId: string;
            divisionId: string;
            assigned: number;
            required: number;
            shortfall: number;
        }>>, Params>({ query: (params) => ({ url: '/timetable/coverage', params }), providesTags: ['Timetable'] }),
        getLectures: builder.query<ListResponse<LectureInstance>, Params>({ query: (params) => ({ url: '/lecture-instances', params }), providesTags: ['LectureInstance'] }), generateLectures: builder.mutation<ApiSuccessResponse<{
            created: number;
            skippedHoliday: number;
            skippedExisting: number;
        }>, Record<string, unknown>>({ query: (body) => ({ url: '/lecture-instances/generate', method: 'POST', body }), invalidatesTags: ['LectureInstance'] }), updateLectureStatus: builder.mutation<ApiSuccessResponse<LectureInstance>, {
            id: string;
            body: Record<string, unknown>;
        }>({ query: ({ id, body }) => ({ url: `/lecture-instances/${id}/status`, method: 'PATCH', body }), invalidatesTags: ['LectureInstance'] }),
        getAttendanceSessions: builder.query<ListResponse<AttendanceSession>, Params>({ query: (params) => ({ url: '/attendance', params }), providesTags: ['Attendance'] }), getAttendanceSession: builder.query<ApiSuccessResponse<AttendanceSessionDetails>, string>({ query: (id) => `/attendance/${id}`, providesTags: ['Attendance'] }), createAttendance: builder.mutation<ApiSuccessResponse<AttendanceSession>, Record<string, unknown>>({ query: (body) => ({ url: '/attendance', method: 'POST', body }), invalidatesTags: ['Attendance', 'AttendanceReport', 'LectureInstance'] }), replaceAttendance: builder.mutation<ApiSuccessResponse<AttendanceSessionDetails>, {
            id: string;
            body: Record<string, unknown>;
        }>({ query: ({ id, body }) => ({ url: `/attendance/${id}/entries`, method: 'PUT', body }), invalidatesTags: ['Attendance'] }), submitAttendance: builder.mutation<ApiSuccessResponse<AttendanceSession>, string>({ query: (id) => ({ url: `/attendance/${id}/submit`, method: 'POST' }), invalidatesTags: ['Attendance', 'AttendanceReport'] }), getAttendanceSummary: builder.query<ApiSuccessResponse<AttendanceSummaryRow[]>, Params>({ query: (params) => ({ url: '/attendance/reports/summary', params }), providesTags: ['AttendanceReport'] }), getAttendanceDefaulters: builder.query<ApiSuccessResponse<AttendanceSummaryRow[]>, Params>({ query: (params) => ({ url: '/attendance/reports/defaulters', params }), providesTags: ['AttendanceReport'] }), getLateComing: builder.query<ApiSuccessResponse<Array<{
            studentId: string;
            student?: {
                displayName: string;
            };
            lateCount: number;
        }>>, Params>({ query: (params) => ({ url: '/attendance/reports/late-coming', params }), providesTags: ['AttendanceReport'] }), getConsecutiveAbsence: builder.query<ApiSuccessResponse<Array<{
            studentId: string;
            student?: {
                displayName: string;
            };
            consecutiveDays: number;
            lastAbsentDate: string;
        }>>, Params>({ query: (params) => ({ url: '/attendance/reports/consecutive-absence', params }), providesTags: ['AttendanceReport'] }), getMissingAttendance: builder.query<ApiSuccessResponse<LectureInstance[]>, Params>({ query: (params) => ({ url: '/attendance/reports/missing', params }), providesTags: ['AttendanceReport'] }),
        getCorrections: builder.query<ListResponse<AttendanceCorrection>, Params>({ query: (params) => ({ url: '/attendance-corrections', params }), providesTags: ['AttendanceCorrection'] }), requestCorrection: builder.mutation<ApiSuccessResponse<AttendanceCorrection>, Record<string, unknown>>({ query: (body) => ({ url: '/attendance-corrections', method: 'POST', body }), invalidatesTags: ['AttendanceCorrection'] }), reviewCorrection: builder.mutation<ApiSuccessResponse<AttendanceCorrection>, {
            id: string;
            body: Record<string, unknown>;
        }>({ query: ({ id, body }) => ({ url: `/attendance-corrections/${id}/review`, method: 'POST', body }), invalidatesTags: ['AttendanceCorrection', 'Attendance', 'AttendanceReport'] }),
        getSubstitutions: builder.query<ListResponse<Substitution>, Params>({ query: (params) => ({ url: '/substitutions', params }), providesTags: ['Substitution'] }), getAvailableSubstitutes: builder.query<ApiSuccessResponse<AvailableSubstitute[]>, string>({ query: (lectureId) => `/substitutions/available/${lectureId}`, providesTags: ['Substitution'] }), assignSubstitute: builder.mutation<ApiSuccessResponse<Substitution>, Record<string, unknown>>({ query: (body) => ({ url: '/substitutions', method: 'POST', body }), invalidatesTags: ['Substitution', 'LectureInstance'] }), updateSubstitution: builder.mutation<ApiSuccessResponse<Substitution>, {
            id: string;
            body: Record<string, unknown>;
        }>({ query: ({ id, body }) => ({ url: `/substitutions/${id}`, method: 'PATCH', body }), invalidatesTags: ['Substitution', 'LectureInstance'] })
    }) });
export const { useGetTimetableQuery, useCreateTimetableMutation, usePublishTimetableMutation, useGetTimetableCoverageQuery, useGetLecturesQuery, useGenerateLecturesMutation, useUpdateLectureStatusMutation, useGetAttendanceSessionsQuery, useGetAttendanceSessionQuery, useCreateAttendanceMutation, useReplaceAttendanceMutation, useSubmitAttendanceMutation, useGetAttendanceSummaryQuery, useGetAttendanceDefaultersQuery, useGetLateComingQuery, useGetConsecutiveAbsenceQuery, useGetMissingAttendanceQuery, useGetCorrectionsQuery, useRequestCorrectionMutation, useReviewCorrectionMutation, useGetSubstitutionsQuery, useGetAvailableSubstitutesQuery, useAssignSubstituteMutation, useUpdateSubstitutionMutation } = phase5Api;
