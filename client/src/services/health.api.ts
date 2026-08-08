import type { ApiSuccessResponse } from '@/types/api.types';
import type { HealthData } from '@/types/health.types';
import type { OperationalReadiness, ReleaseInformation } from '@/types/operations.types';
import { baseApi } from './baseApi';

export const healthApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getHealth: builder.query<ApiSuccessResponse<HealthData>, void>({
      query: () => ({
        url: '/health',
        validateStatus: (response) => response.status === 200 || response.status === 503,
      }),
      providesTags: ['Health'],
    }),
    getOperationalReadiness: builder.query<ApiSuccessResponse<OperationalReadiness>, void>({
      query: () => ({
        url: '/operations/readiness',
        validateStatus: (response) => response.status === 200 || response.status === 503,
      }),
      providesTags: ['Health'],
    }),
    getReleaseInformation: builder.query<ApiSuccessResponse<ReleaseInformation>, void>({
      query: () => '/operations/release',
      providesTags: ['Health'],
    }),
  }),
});

export const { useGetHealthQuery, useGetOperationalReadinessQuery, useGetReleaseInformationQuery } = healthApi;
