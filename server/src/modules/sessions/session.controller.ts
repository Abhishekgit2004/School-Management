import type { Request, Response } from 'express';
import { createSuccessResponse } from '../../utils/apiResponse.js';
import { ApiError } from '../../utils/apiError.js';
import { recordAudit } from '../audit/audit.service.js';
import { sessionRepository } from './session.repository.js';

export const listMySessions = async (request: Request, response: Response) => {
  if (!request.auth) throw new ApiError(401, 'Authentication is required');
  const sessions = await sessionRepository.listForUser(request.auth.userId);
  response.json(createSuccessResponse({ message: 'Active sessions loaded', data: sessions.map((session) => ({
    id: session._id.toString(), deviceLabel: session.deviceLabel, ipAddress: session.ipAddress, userAgent: session.userAgent,
    lastUsedAt: session.lastUsedAt, createdAt: session.createdAt, expiresAt: session.expiresAt,
    isCurrent: session._id.toString() === request.auth?.sessionId.toString(),
  })), requestId: request.id }));
};

export const revokeMySession = async (request: Request, response: Response) => {
  if (!request.auth) throw new ApiError(401, 'Authentication is required');
  if (request.params.sessionId === request.auth.sessionId.toString()) throw new ApiError(400, 'Use logout to revoke the current session');
  const result = await sessionRepository.revokeById(request.params.sessionId, request.auth.userId, 'administrator_revoked');
  if (!result.modifiedCount) throw new ApiError(404, 'Session was not found');
  await recordAudit(request, { action: 'session.revoke.own', resource: 'session', resourceId: request.params.sessionId });
  response.json(createSuccessResponse({ message: 'Session revoked', data: {}, requestId: request.id }));
};
