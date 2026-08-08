import { z } from 'zod';
import { objectIdSchema } from '../masterData/masterData.validation.js';
const attendanceStatus = z.enum(['present', 'absent', 'late', 'half_day', 'approved_leave', 'medical_leave', 'school_activity', 'holiday']);
export const correctionListQuerySchema = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(25), organisationId: objectIdSchema.optional(), schoolId: objectIdSchema.optional(), branchId: objectIdSchema.optional(), academicYearId: objectIdSchema.optional(), standardId: objectIdSchema.optional(), classId: objectIdSchema.optional(), divisionId: objectIdSchema.optional(), studentId: objectIdSchema.optional(), status: z.enum(['pending', 'approved', 'rejected', 'cancelled']).optional() });
export const createCorrectionSchema = z.object({ attendanceEntryId: objectIdSchema, newStatus: attendanceStatus, newRemarks: z.string().trim().max(500).optional(), reason: z.string().trim().min(5).max(1000) });
export const reviewCorrectionSchema = z.object({ decision: z.enum(['approved', 'rejected']), comment: z.string().trim().max(1000).optional(), version: z.number().int().min(0).optional() }).superRefine((v, c) => { if (v.decision === 'rejected' && !v.comment)
    c.addIssue({ code: 'custom', path: ['comment'], message: 'Rejection comment is required' }); });
