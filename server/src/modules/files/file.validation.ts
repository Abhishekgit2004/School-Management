import { z } from 'zod';import { FILE_ENTITY_TYPES } from './fileAsset.model.js';import { objectIdSchema } from '../masterData/masterData.validation.js';
export const uploadFileSchema=z.object({organisationId:objectIdSchema,schoolId:objectIdSchema,branchId:objectIdSchema,entityType:z.enum(FILE_ENTITY_TYPES),entityId:objectIdSchema,documentType:z.string().trim().min(2).max(80)});
export const fileIdParamsSchema=z.object({id:objectIdSchema});
