import type { Request, Response } from 'express';
import { ApiError } from '../../utils/apiError.js';
import { createSuccessResponse } from '../../utils/apiResponse.js';
import { recordAudit } from '../audit/audit.service.js';
import { createExtraLecture, generateLectureInstances, listLectureInstances, updateLectureStatus } from './lectureInstance.service.js';
const a = (r: Request) => { if (!r.auth)
    throw new ApiError(401, 'Authentication is required'); return r.auth; };
export const list = async (r: Request, s: Response) => { const x = await listLectureInstances(a(r).userId.toString(), r.query as never); s.json(createSuccessResponse({ message: 'Lecture instances loaded', data: x.items, meta: x, requestId: r.id })); };
export const generate = async (r: Request, s: Response) => { const x = await generateLectureInstances(a(r).userId.toString(), r.body); await recordAudit(r, { action: 'lecture.generate', resource: 'lectureInstance', metadata: x }); s.status(201).json(createSuccessResponse({ message: 'Lecture instances generated', data: x, requestId: r.id })); };
export const extra = async (r: Request, s: Response) => { const x = await createExtraLecture(a(r).userId.toString(), r.body); await recordAudit(r, { action: 'lecture.extra.create', resource: 'lectureInstance', resourceId: String(x._id), resourceContext: x }); s.status(201).json(createSuccessResponse({ message: 'Extra lecture created', data: x, requestId: r.id })); };
export const updateStatus = async (r: Request, s: Response) => { const x = await updateLectureStatus(a(r).userId.toString(), r.params.id, r.body); await recordAudit(r, { action: `lecture.${x.status}`, resource: 'lectureInstance', resourceId: String(x._id), resourceContext: x }); s.json(createSuccessResponse({ message: 'Lecture status updated', data: x, requestId: r.id })); };
