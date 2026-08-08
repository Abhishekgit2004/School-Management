import { ApiError } from '../../utils/apiError.js';
import { convertObjectIds, normaliseCode, pickDefined } from '../masterData/payload.utils.js';
import { requireAcademicYear } from '../masterData/reference.service.js';
import { createScopedCrudService } from '../masterData/scopedCrud.service.js';
import type { ScopedMasterModel, ScopedMasterRecord } from '../masterData/masterData.types.js';
import { TermModel } from './term.model.js';

const fields = ['organisationId','schoolId','branchId','academicYearId','name','code','termType','sequence','startDate','endDate','status'] as const;
const validateDates = async (input: Record<string, unknown>, existing?: ScopedMasterRecord) => {
  const organisationId=String(input.organisationId ?? existing?.organisationId);
  const schoolId=String(input.schoolId ?? existing?.schoolId);
  const branchId=String(input.branchId ?? existing?.branchId);
  const academicYearId=String(input.academicYearId ?? existing?.academicYearId);
  const current=existing as unknown as { startDate?: Date; endDate?: Date } | undefined;
  const startDate=new Date(String(input.startDate ?? current?.startDate));
  const endDate=new Date(String(input.endDate ?? current?.endDate));
  const year=await requireAcademicYear(academicYearId,organisationId,schoolId,branchId,true);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate <= startDate) throw new ApiError(400,'Term dates are invalid');
  if (startDate < year.startDate || endDate > year.endDate) throw new ApiError(400,'Term dates must remain inside the academic year');
};

export const termService=createScopedCrudService({
  model:TermModel as unknown as ScopedMasterModel,resource:'term',viewPermission:'term.view',managePermission:'term.manage',tenantLevel:'branch',
  searchFields:['name','code'],filterFields:['status','organisationId','schoolId','branchId','academicYearId'],
  prepareCreate:async(input)=>{await validateDates(input);return convertObjectIds({...pickDefined(input,fields),code:normaliseCode(input.code)},['organisationId','schoolId','branchId','academicYearId']);},
  prepareUpdate:async(input,_actor,existing)=>{await validateDates(input,existing);const payload=pickDefined(input,fields.filter((field)=>!['organisationId','schoolId','branchId','academicYearId'].includes(field)));if(payload.code)payload.code=normaliseCode(payload.code);return payload;},
});
