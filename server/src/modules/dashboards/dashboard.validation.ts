import { z } from 'zod';
const objectId=z.string().regex(/^[a-f\d]{24}$/i,'Invalid MongoDB id');
export const dashboardQuerySchema=z.object({
  organisationId:objectId.optional(),schoolId:objectId.optional(),branchId:objectId.optional(),academicYearId:objectId.optional(),
  studentId:objectId.optional(),date:z.coerce.date().optional(),fromDate:z.coerce.date().optional(),toDate:z.coerce.date().optional(),
});
