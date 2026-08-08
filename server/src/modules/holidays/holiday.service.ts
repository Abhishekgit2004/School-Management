import { ApiError } from '../../utils/apiError.js';
import { convertObjectIds, pickDefined } from '../masterData/payload.utils.js';
import { requireAcademicYear, requireClass, requireStandard } from '../masterData/reference.service.js';
import { createScopedCrudService } from '../masterData/scopedCrud.service.js';
import type { ScopedMasterModel, ScopedMasterRecord } from '../masterData/masterData.types.js';
import { HolidayModel } from './holiday.model.js';

const fields=['organisationId','schoolId','branchId','academicYearId','title','description','holidayType','startDate','endDate','isWorkingDay','standardIds','classIds','status'] as const;
const validate=async(input:Record<string,unknown>,existing?:ScopedMasterRecord)=>{
  const current=existing as unknown as {startDate?:Date;endDate?:Date;holidayType?:string;standardIds?:unknown[];classIds?:unknown[]} | undefined;
  const organisationId=String(input.organisationId??existing?.organisationId),schoolId=String(input.schoolId??existing?.schoolId),branchId=String(input.branchId??existing?.branchId),academicYearId=String(input.academicYearId??existing?.academicYearId);
  const startDate=new Date(String(input.startDate??current?.startDate)),endDate=new Date(String(input.endDate??current?.endDate));
  const holidayType=String(input.holidayType??current?.holidayType),standardIds=((input.standardIds as unknown[]|undefined)??current?.standardIds??[]),classIds=((input.classIds as unknown[]|undefined)??current?.classIds??[]);
  const year=await requireAcademicYear(academicYearId,organisationId,schoolId,branchId,true);
  if(Number.isNaN(startDate.getTime())||Number.isNaN(endDate.getTime())||endDate<startDate)throw new ApiError(400,'Holiday dates are invalid');
  if(startDate<year.startDate||endDate>year.endDate)throw new ApiError(400,'Holiday dates must remain inside the academic year');
  if(holidayType==='class_specific'&&!standardIds.length&&!classIds.length)throw new ApiError(400,'Class-specific holidays require at least one standard or class');
  for(const id of standardIds)await requireStandard(String(id),organisationId,schoolId,branchId,academicYearId);
  for(const id of classIds)await requireClass(String(id),organisationId,schoolId,branchId,academicYearId);
};
export const holidayService=createScopedCrudService({model:HolidayModel as unknown as ScopedMasterModel,resource:'holiday',viewPermission:'holiday.view',managePermission:'holiday.manage',tenantLevel:'branch',searchFields:['title.en','title.hi','title.mr','description.en'],filterFields:['status','organisationId','schoolId','branchId','academicYearId','holidayType'],scopeFields:{standard:'standardIds',class:'classIds'},prepareCreate:async(input)=>{await validate(input);return convertObjectIds(pickDefined(input,fields),['organisationId','schoolId','branchId','academicYearId','standardIds','classIds']);},prepareUpdate:async(input,_actor,existing)=>{await validate(input,existing);return convertObjectIds(pickDefined(input,fields.filter((field)=>!['organisationId','schoolId','branchId','academicYearId'].includes(field))),['standardIds','classIds']);}});
