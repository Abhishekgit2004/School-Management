import type { Request, RequestHandler } from 'express';
import { ApiError } from '../utils/apiError.js';
import { getPermissionGrants, getResolvedAssignments } from '../modules/permissions/permission.service.js';
import { scopeMatches } from '../modules/permissions/permissionScope.js';
const header=(request:Request,name:string):string|undefined=>request.get(name)?.trim()||undefined;
export const requirePermission=(permissionCode:string):RequestHandler=>async(request,_response,next)=>{
 if(!request.auth)return next(new ApiError(401,'Authentication is required'));
 const [grants,assignments]=await Promise.all([getPermissionGrants(request.auth.userId),getResolvedAssignments(request.auth.userId)]);
 const grant=grants.find((item)=>item.code===permissionCode);
 if(!grant)return next(new ApiError(403,'You do not have permission to perform this action',[{code:'PERMISSION_DENIED',message:permissionCode}]));
 const context={organisationId:header(request,'x-organisation-id'),schoolId:header(request,'x-school-id'),branchId:header(request,'x-branch-id'),academicYearId:header(request,'x-academic-year-id'),standardId:request.params.standardId,classId:request.params.classId,divisionId:request.params.divisionId,studentId:request.params.studentId,targetUserId:request.params.userId,authenticatedUserId:request.auth.userId.toString()};
 const matched=assignments.some((assignment)=>assignment.permissions.find((item)=>item.code===permissionCode)?.scopes.some((scope)=>scopeMatches(assignment,scope,context)));
 if(!matched)return next(new ApiError(404,'Resource was not found'));
 request.access={grants,matchedPermission:grant};next();
};
