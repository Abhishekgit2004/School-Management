import type { Request, Response } from 'express';
import { createSuccessResponse } from '../../utils/apiResponse.js';
import { ApiError } from '../../utils/apiError.js';
import { recordAudit } from '../audit/audit.service.js';
import { accessEntityFile, archiveEntityFile, listEntityFiles, uploadEntityFile } from './file.service.js';
import { recordQuestionPaperAccess } from '../questionPapers/questionPaper.service.js';

const auth = (request: Request) => {
  if (!request.auth) throw new ApiError(401, 'Authentication is required');
  return request.auth;
};

export const uploadFile = async (request: Request, response: Response) => {
  const authenticated = auth(request);
  if (!request.file) throw new ApiError(400, 'A file is required');
  const item = await uploadEntityFile(authenticated.userId.toString(), request.body, request.file);
  await recordAudit(request, {
    action: 'file.upload',
    resource: 'fileAsset',
    resourceId: item._id.toString(),
    resourceContext: item,
    metadata: { entityType: item.entityType, entityId: item.entityId.toString(), documentType: item.documentType },
  });
  response.status(201).json(createSuccessResponse({ message: 'Document uploaded', data: item, requestId: request.id }));
};

export const listFiles = async (request: Request, response: Response) => {
  const authenticated = auth(request);
  const data = await listEntityFiles(
    authenticated.userId.toString(),
    request.params.entityType as never,
    request.params.entityId,
  );
  response.json(createSuccessResponse({ message: 'Documents loaded', data, requestId: request.id }));
};

export const getFileContent = async (request: Request, response: Response) => {
  const authenticated = auth(request);
  const { file, access } = await accessEntityFile(authenticated.userId.toString(), request.params.id);
  if (file.entityType === 'question_paper') {
    await recordQuestionPaperAccess({
      questionPaperId: file.entityId,
      fileAssetId: file._id,
      userId: authenticated.userId.toString(),
      action: 'download',
      ...(request.ip ? { ipAddress: request.ip } : {}),
      ...(request.get('user-agent') ? { userAgent: request.get('user-agent') } : {}),
    });
  }
  await recordAudit(request, {
    action: 'file.access',
    resource: 'fileAsset',
    resourceId: file._id.toString(),
    resourceContext: file,
    metadata: { entityType: file.entityType, entityId: file.entityId.toString(), documentType: file.documentType },
  });
  if (access.url) return response.redirect(302, access.url);
  response.setHeader('Content-Type', file.mimeType);
  response.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(file.originalName)}`);
  response.send(access.buffer);
};

export const archiveFile = async (request: Request, response: Response) => {
  const authenticated = auth(request);
  const data = await archiveEntityFile(authenticated.userId.toString(), request.params.id);
  await recordAudit(request, {
    action: 'file.archive',
    resource: 'fileAsset',
    resourceId: data._id.toString(),
    resourceContext: data,
    metadata: { entityType: data.entityType, entityId: data.entityId.toString(), documentType: data.documentType },
  });
  response.json(createSuccessResponse({ message: 'Document archived', data, requestId: request.id }));
};
