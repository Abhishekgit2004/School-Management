import type { PermissionScope } from '../../enums/permission.enums.js';
import type { ResolvedAssignment } from './permission.service.js';
export interface RequestedResourceScope { organisationId?:string|undefined;schoolId?:string|undefined;branchId?:string|undefined;academicYearId?:string|undefined;standardId?:string|undefined;classId?:string|undefined;divisionId?:string|undefined;studentId?:string|undefined;targetUserId?:string|undefined;authenticatedUserId:string; }
export const scopeMatches=(assignment:ResolvedAssignment,requestedScope:PermissionScope,context:RequestedResourceScope):boolean=>{
 if(assignment.scopeType!==requestedScope)return false;
 if(requestedScope==='platform')return true;
 if(requestedScope!=='own'){
  if(assignment.organisationId&&assignment.organisationId!==context.organisationId)return false;
  if(assignment.schoolId&&assignment.schoolId!==context.schoolId)return false;
  if(assignment.branchId&&assignment.branchId!==context.branchId)return false;
  if(assignment.academicYearId&&context.academicYearId&&assignment.academicYearId!==context.academicYearId)return false;
 }
 switch(requestedScope){
  case'all_branches':return Boolean(context.organisationId&&assignment.organisationId===context.organisationId);
  case'complete_school':return Boolean(context.schoolId&&assignment.schoolId===context.schoolId);
  case'complete_branch':return Boolean(context.branchId&&assignment.branchId===context.branchId);
  case'assigned_standards':return Boolean(context.standardId&&assignment.standardIds.includes(context.standardId));
  case'assigned_classes':return Boolean(context.classId&&assignment.classIds.includes(context.classId));
  case'assigned_division':return Boolean(context.divisionId&&assignment.divisionIds.includes(context.divisionId));
  case'assigned_students':return Boolean(context.studentId&&assignment.studentIds.includes(context.studentId));
  case'own':return Boolean(context.targetUserId&&context.targetUserId===context.authenticatedUserId);
  default:return false;
 }
};
