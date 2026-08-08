import type { Request, Response } from 'express';
import { ApiError } from '../../utils/apiError.js';
import { createSuccessResponse } from '../../utils/apiResponse.js';
import { recordAudit } from '../audit/audit.service.js';
import { cancelAttendanceCorrection, createAttendanceCorrection, listAttendanceCorrections, reviewAttendanceCorrection } from './attendanceCorrection.service.js';
const auth = (r: Request) => { if (!r.auth)
    throw new ApiError(401, 'Authentication is required'); return r.auth; };
export const list = async (r: Request, s: Response) => { const x = await listAttendanceCorrections(auth(r).userId.toString(), r.query as never); s.json(createSuccessResponse({ message: 'Attendance correction requests loaded', data: x.items, meta: x, requestId: r.id })); };
export const create = async (r: Request, s: Response) => { const x = await createAttendanceCorrection(auth(r).userId.toString(), r.body); await recordAudit(r, { action: 'attendance.correction.request', resource: 'attendanceCorrection', resourceId: String(x._id), resourceContext: x }); s.status(201).json(createSuccessResponse({ message: 'Attendance correction requested', data: x, requestId: r.id })); };
export const review = async (r: Request, s: Response) => { const x = await reviewAttendanceCorrection(auth(r).userId.toString(), r.params.id, r.body); await recordAudit(r, { action: `attendance.correction.${x.status}`, resource: 'attendanceCorrection', resourceId: String(x._id), resourceContext: x, metadata: { oldStatus: x.oldStatus, newStatus: x.newStatus } }); s.json(createSuccessResponse({ message: `Attendance correction ${x.status}`, data: x, requestId: r.id })); };
export const cancel = async (r: Request, s: Response) => { const x = await cancelAttendanceCorrection(auth(r).userId.toString(), r.params.id); await recordAudit(r, { action: 'attendance.correction.cancel', resource: 'attendanceCorrection', resourceId: String(x._id), resourceContext: x }); s.json(createSuccessResponse({ message: 'Attendance correction cancelled', data: x, requestId: r.id })); };
