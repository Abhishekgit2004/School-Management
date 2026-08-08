import type { Request, Response } from 'express';
import { ApiError } from '../../utils/apiError.js';
import { createSuccessResponse } from '../../utils/apiResponse.js';
import { recordAudit } from '../audit/audit.service.js';
import { archiveTimetableSlot, createTimetableSlot, listTimetable, publishTimetableSlot, timetableCoverage, updateTimetableSlot } from './timetable.service.js';
const a = (r: Request) => { if (!r.auth)
    throw new ApiError(401, 'Authentication is required'); return r.auth; };
export const list = async (r: Request, s: Response) => { const x = await listTimetable(a(r).userId.toString(), r.query as never); s.json(createSuccessResponse({ message: 'Timetable loaded', data: x.items, meta: x, requestId: r.id })); };
export const create = async (r: Request, s: Response) => { const x = await createTimetableSlot(a(r).userId.toString(), r.body); await recordAudit(r, { action: 'timetable.create', resource: 'timetableSlot', resourceId: String(x._id), resourceContext: x }); s.status(201).json(createSuccessResponse({ message: 'Timetable slot created', data: x, requestId: r.id })); };
export const update = async (r: Request, s: Response) => { const x = await updateTimetableSlot(a(r).userId.toString(), r.params.id, r.body); await recordAudit(r, { action: 'timetable.update', resource: 'timetableSlot', resourceId: String(x._id), resourceContext: x }); s.json(createSuccessResponse({ message: 'Timetable slot updated', data: x, requestId: r.id })); };
export const publish = async (r: Request, s: Response) => { const x = await publishTimetableSlot(a(r).userId.toString(), r.params.id); await recordAudit(r, { action: 'timetable.publish', resource: 'timetableSlot', resourceId: String(x._id), resourceContext: x }); s.json(createSuccessResponse({ message: 'Timetable slot published', data: x, requestId: r.id })); };
export const archive = async (r: Request, s: Response) => { const x = await archiveTimetableSlot(a(r).userId.toString(), r.params.id); await recordAudit(r, { action: 'timetable.archive', resource: 'timetableSlot', resourceId: String(x._id), resourceContext: x }); s.json(createSuccessResponse({ message: 'Timetable slot archived', data: x, requestId: r.id })); };
export const coverage = async (r: Request, s: Response) => s.json(createSuccessResponse({ message: 'Timetable coverage loaded', data: await timetableCoverage(a(r).userId.toString(), r.query as Record<string, string>), requestId: r.id }));
