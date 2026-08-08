import { z } from 'zod';
const objectId=z.string().regex(/^[a-f\d]{24}$/i,'Invalid MongoDB id');
export const approvalQuerySchema=z.object({organisationId:objectId.optional(),schoolId:objectId.optional(),branchId:objectId.optional(),academicYearId:objectId.optional(),module:z.string().max(60).optional(),page:z.coerce.number().int().min(1).default(1),limit:z.coerce.number().int().min(1).max(100).default(25)});
