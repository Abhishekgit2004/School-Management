import { z } from 'zod';
import { codeSchema, listQuerySchema } from '../masterData/masterData.validation.js';
export const createOrganisationSchema=z.object({name:z.string().trim().min(2).max(160),code:codeSchema,legalName:z.string().trim().max(220).optional(),defaultLanguage:z.enum(['en','hi','mr']).default('en'),timezone:z.string().trim().min(3).max(80).default('Asia/Kolkata'),contactEmail:z.string().email().optional(),contactPhone:z.string().trim().min(7).max(20).optional(),status:z.enum(['active','inactive']).default('active')});
export const updateOrganisationSchema=createOrganisationSchema.partial().refine((value)=>Object.keys(value).length>0,'At least one field is required');
export { listQuerySchema };
