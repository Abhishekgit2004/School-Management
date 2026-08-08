import { z } from 'zod';
const objectId=z.string().regex(/^[a-f\d]{24}$/i,'Invalid MongoDB id');
export const reportKeys=['student_strength','admissions','student_attendance','staff_attendance','fee_collection','fee_pending','syllabus_completion','teacher_workload','examination_results','inventory','helpdesk','transport','audit_logs'] as const;
export const reportFormats=['json','csv','xlsx','pdf'] as const;
const filters=z.object({organisationId:objectId.optional(),schoolId:objectId.optional(),branchId:objectId.optional(),academicYearId:objectId.optional(),standardId:objectId.optional(),classId:objectId.optional(),divisionId:objectId.optional(),subjectId:objectId.optional(),teacherId:objectId.optional(),studentId:objectId.optional(),status:z.string().max(80).optional(),fromDate:z.coerce.date().optional(),toDate:z.coerce.date().optional()}).refine(x=>!x.fromDate||!x.toDate||x.fromDate<=x.toDate,{message:'fromDate must not be after toDate'});
export const reportPreviewSchema=z.object({reportKey:z.enum(reportKeys),filters:filters.default({}),limit:z.coerce.number().int().min(1).max(500).default(100)});
export const reportExportSchema=z.object({reportKey:z.enum(reportKeys),format:z.enum(['csv','xlsx','pdf']),filters:filters.default({}),background:z.boolean().default(false)});
export const exportQuerySchema=z.object({page:z.coerce.number().int().min(1).default(1),limit:z.coerce.number().int().min(1).max(100).default(25)});
export type ReportKey=typeof reportKeys[number];export type ReportFormat=Exclude<typeof reportFormats[number],'json'>;export type ReportFilters=z.infer<typeof filters>;
