import { createScopedCrudService } from '../masterData/scopedCrud.service.js';
import type { ScopedMasterModel } from '../masterData/masterData.types.js';
import { normaliseCode, pickDefined } from '../masterData/payload.utils.js';
import { OrganisationModel } from './organisation.model.js';
const fields=['name','code','legalName','defaultLanguage','timezone','contactEmail','contactPhone','status'] as const;
export const organisationService=createScopedCrudService({model:OrganisationModel as unknown as ScopedMasterModel,resource:'organisation',viewPermission:'organisation.view',managePermission:'organisation.manage',tenantLevel:'organisation',selfContextField:'organisationId',scopeFields:{organisation:'_id'},searchFields:['name','code','legalName','contactEmail'],filterFields:['status'],prepareCreate:async(input)=>({...pickDefined(input,fields),code:normaliseCode(input.code)}),prepareUpdate:async(input)=>{const payload=pickDefined(input,fields);if(payload.code)payload.code=normaliseCode(payload.code);return payload;}});
