import type { ApiErrorResponse } from '@/types/api.types';
export const getApiErrorMessage=(error:unknown,fallback='Request failed'):string=>{
  if(typeof error==='object'&&error&&'data' in error){const data=(error as {data?:ApiErrorResponse}).data;if(data?.message)return data.message;}
  if(error instanceof Error)return error.message;
  return fallback;
};
