import request from 'supertest';
import { afterAll,beforeAll,describe,expect,it } from 'vitest';
import { createApp } from '../../app.js';
import { connectDatabase,disconnectDatabase } from '../../config/database.js';
import { connectRedis,disconnectRedis } from '../../config/redis.js';
import { seedDevelopmentData } from '../../seed/development.seed.js';
import { DEV_CREDENTIALS,DEV_IDS } from '../../seed/seed.constants.js';

const run=process.env.RUN_INTEGRATION_TESTS==='true';
const headers=(token:string)=>({Authorization:`Bearer ${token}`,'X-Organisation-Id':DEV_IDS.organisationId,'X-School-Id':DEV_IDS.schoolId,'X-Branch-Id':DEV_IDS.branchId,'X-Academic-Year-Id':DEV_IDS.academicYearId});

(run?describe:describe.skip)('phase 12 dashboards, reports, approvals and audit API',()=>{
 const app=createApp();let principal='';let teacher='';
 beforeAll(async()=>{await connectDatabase();await connectRedis();await seedDevelopmentData();principal=(await request(app).post('/api/v1/auth/staff/login').send(DEV_CREDENTIALS.principal)).body.data.accessToken;teacher=(await request(app).post('/api/v1/auth/staff/login').send(DEV_CREDENTIALS.teacher)).body.data.accessToken;});
 afterAll(async()=>{await Promise.all([disconnectRedis(),disconnectDatabase()])});
 it('returns a principal dashboard',async()=>{const response=await request(app).get('/api/v1/dashboards').set(headers(principal)).expect(200);expect(response.body.data.kind).toBe('principal');expect(Array.isArray(response.body.data.metrics)).toBe(true)});
 it('returns the authorised report catalogue and preview',async()=>{const catalog=await request(app).get('/api/v1/reports/catalog').set(headers(principal)).expect(200);expect(catalog.body.data.some((item:{key:string})=>item.key==='student_strength')).toBe(true);const preview=await request(app).post('/api/v1/reports/preview').set(headers(principal)).send({reportKey:'student_strength',filters:{branchId:DEV_IDS.branchId,academicYearId:DEV_IDS.academicYearId},limit:25}).expect(200);expect(Array.isArray(preview.body.data.rows)).toBe(true)});
 it('returns the consolidated approval inbox',async()=>{const response=await request(app).get('/api/v1/approvals/inbox').set(headers(principal)).expect(200);expect(Array.isArray(response.body.data)).toBe(true)});
 it('allows principal audit access and denies normal teacher access',async()=>{await request(app).get('/api/v1/audit').set(headers(principal)).query({page:1,limit:10}).expect(200);await request(app).get('/api/v1/audit').set(headers(teacher)).query({page:1,limit:10}).expect(403)});
});
