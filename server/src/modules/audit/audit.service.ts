import type { Request } from 'express';
import type { ScopedMasterRecord } from '../masterData/masterData.types.js';
import { AuditModel } from './audit.model.js';

interface AuditInput {
  action: string;
  resource: string;
  resourceId?: string;
  metadata?: Record<string, unknown>;
  resourceContext?: Partial<ScopedMasterRecord>;
}

export const recordAudit = async (request: Request, input: AuditInput): Promise<void> => {
  const context = input.resourceContext;
  await AuditModel.create({
    userId: request.auth?.userId,
    sessionId: request.auth?.sessionId,
    accountType: request.auth?.accountType,
    action: input.action,
    resource: input.resource,
    resourceId: input.resourceId,
    organisationId: context?.organisationId ?? request.auth?.user.organisationId ?? undefined,
    schoolId: context?.schoolId ?? request.auth?.user.schoolId ?? undefined,
    branchId: context?.branchId ?? request.auth?.user.branchId ?? undefined,
    academicYearId: context?.academicYearId ?? undefined,
    ipAddress: request.ip || 'unknown',
    userAgent: request.get('user-agent') || 'unknown',
    requestId: request.id,
    metadata: input.metadata,
  });
};
