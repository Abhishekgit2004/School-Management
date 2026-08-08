import type { Request, Response } from 'express';
import { ApiError } from '../../utils/apiError.js';
import { createSuccessResponse } from '../../utils/apiResponse.js';
import { recordAudit } from '../audit/audit.service.js';
import { assignSubstitute, availableSubstitutes, listSubstitutions, updateSubstitution } from './substitution.service.js';
const auth = (r: Request) => { if (!r.auth)
    throw new ApiError(401, 'Authentication is required'); return r.auth; };
export const list = async (r: Request, s: Response) => { const x = await listSubstitutions(auth(r).userId.toString(), r.query as never); s.json(createSuccessResponse({ message: 'Substitutions loaded', data: x.items, meta: x, requestId: r.id })); };
export const available = async (r: Request, s: Response) => s.json(createSuccessResponse({ message: 'Available substitute teachers loaded', data: await availableSubstitutes(auth(r).userId.toString(), r.params.lectureId), requestId: r.id }));
export const assign = async (r: Request, s: Response) => { const x = await assignSubstitute(auth(r).userId.toString(), r.body); await recordAudit(r, { action: 'substitution.assign', resource: 'substitution', resourceId: String(x._id), resourceContext: x }); s.status(201).json(createSuccessResponse({ message: 'Substitute teacher assigned', data: x, requestId: r.id })); };
export const update = async (r: Request, s: Response) => { const x = await updateSubstitution(auth(r).userId.toString(), r.params.id, r.body); await recordAudit(r, { action: `substitution.${x.status}`, resource: 'substitution', resourceId: String(x._id), resourceContext: x }); s.json(createSuccessResponse({ message: 'Substitution status updated', data: x, requestId: r.id })); };
