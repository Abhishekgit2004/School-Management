import type { Request, Response } from 'express';
import { createSuccessResponse } from '../../utils/apiResponse.js';
import { ApiError } from '../../utils/apiError.js';
import { recordAudit } from '../audit/audit.service.js';
import type { MasterListQuery, ScopedMasterRecord } from './masterData.types.js';

interface ScopedService {
  list: (userId: string, query: MasterListQuery) => Promise<{ items: ScopedMasterRecord[]; total: number }>;
  getById: (userId: string, id: string) => Promise<ScopedMasterRecord>;
  create: (userId: string, input: Record<string, unknown>, actorId: string) => Promise<ScopedMasterRecord>;
  update: (userId: string, id: string, input: Record<string, unknown>, actorId: string) => Promise<ScopedMasterRecord>;
  archive: (userId: string, id: string, actorId: string) => Promise<ScopedMasterRecord>;
}

export const createScopedCrudController = (service: ScopedService, resource: string) => ({
  list: async (request: Request, response: Response) => {
    if (!request.auth) throw new ApiError(401, 'Authentication is required');
    const query = request.query as unknown as MasterListQuery;
    const result = await service.list(request.auth.userId.toString(), query);
    response.json(createSuccessResponse({ message: `${resource} records loaded`, data: result.items, meta: { page: query.page, limit: query.limit, total: result.total, pages: Math.ceil(result.total / query.limit) }, requestId: request.id }));
  },
  get: async (request: Request, response: Response) => {
    if (!request.auth) throw new ApiError(401, 'Authentication is required');
    const item = await service.getById(request.auth.userId.toString(), request.params.id);
    response.json(createSuccessResponse({ message: `${resource} loaded`, data: item, requestId: request.id }));
  },
  create: async (request: Request, response: Response) => {
    if (!request.auth) throw new ApiError(401, 'Authentication is required');
    const item = await service.create(request.auth.userId.toString(), request.body as Record<string, unknown>, request.auth.userId.toString());
    await recordAudit(request, { action: `${resource}.create`, resource, resourceId: item._id.toString(), resourceContext: item });
    response.status(201).json(createSuccessResponse({ message: `${resource} created`, data: item, requestId: request.id }));
  },
  update: async (request: Request, response: Response) => {
    if (!request.auth) throw new ApiError(401, 'Authentication is required');
    const item = await service.update(request.auth.userId.toString(), request.params.id, request.body as Record<string, unknown>, request.auth.userId.toString());
    await recordAudit(request, { action: `${resource}.update`, resource, resourceId: item._id.toString(), resourceContext: item });
    response.json(createSuccessResponse({ message: `${resource} updated`, data: item, requestId: request.id }));
  },
  archive: async (request: Request, response: Response) => {
    if (!request.auth) throw new ApiError(401, 'Authentication is required');
    const item = await service.archive(request.auth.userId.toString(), request.params.id, request.auth.userId.toString());
    await recordAudit(request, { action: `${resource}.archive`, resource, resourceId: item._id.toString(), resourceContext: item });
    response.json(createSuccessResponse({ message: `${resource} archived`, data: item, requestId: request.id }));
  },
});
