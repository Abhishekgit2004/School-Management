import type { Request,Response } from 'express';
import { ApiError } from '../../utils/apiError.js';
import { createSuccessResponse } from '../../utils/apiResponse.js';
import { getDashboard } from './dashboard.service.js';
export const dashboard=async(request:Request,response:Response)=>{if(!request.auth)throw new ApiError(401,'Authentication required');const data=await getDashboard(String(request.auth.userId),request.auth.accountType,request.query as never);response.json(createSuccessResponse({message:'Dashboard loaded',data,requestId:request.id}));};
