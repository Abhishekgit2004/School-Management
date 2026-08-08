import { describe,expect,it } from 'vitest';
import { dashboardQuerySchema } from '../../modules/dashboards/dashboard.validation.js';
import { auditQuerySchema } from '../../modules/audit/audit.validation.js';
import { reportExportSchema,reportPreviewSchema } from '../../modules/reports/report.validation.js';
import { DEV_IDS } from '../../seed/seed.constants.js';

describe('phase 12 dashboard, report and audit validation',()=>{
 it('accepts a scoped dashboard query',()=>{
  expect(dashboardQuerySchema.safeParse({branchId:DEV_IDS.branchId,academicYearId:DEV_IDS.academicYearId,date:'2026-08-05'}).success).toBe(true);
 });
 it('rejects invalid report identifiers',()=>{
  expect(reportPreviewSchema.safeParse({reportKey:'unknown',filters:{},limit:100}).success).toBe(false);
 });
 it('does not allow JSON as an export format',()=>{
  expect(reportExportSchema.safeParse({reportKey:'student_strength',format:'json',filters:{},background:false}).success).toBe(false);
 });
 it('accepts a background PDF export',()=>{
  expect(reportExportSchema.safeParse({reportKey:'student_strength',format:'pdf',filters:{branchId:DEV_IDS.branchId},background:true}).success).toBe(true);
 });
 it('rejects an audit date range in reverse order',()=>{
  expect(auditQuerySchema.safeParse({fromDate:'2026-08-10',toDate:'2026-08-01'}).success).toBe(false);
 });
});
