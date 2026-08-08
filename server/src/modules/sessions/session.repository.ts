import type { Types } from 'mongoose';
import { SessionModel } from './session.model.js';
import type { SessionRecord } from './session.types.js';

export const sessionRepository = {
  create(data: Omit<SessionRecord, 'createdAt' | 'updatedAt'>) { return SessionModel.create(data); },
  findActiveById(sessionId: Types.ObjectId | string) {
    return SessionModel.findOne({ _id: sessionId, revokedAt: { $exists: false }, expiresAt: { $gt: new Date() } })
      .select('+refreshTokenHash +previousRefreshTokenHash');
  },
  listForUser(userId: Types.ObjectId | string) {
    return SessionModel.find({ userId, revokedAt: { $exists: false }, expiresAt: { $gt: new Date() } })
      .sort({ lastUsedAt: -1 });
  },
  revokeById(sessionId: Types.ObjectId | string, userId: Types.ObjectId | string, reason: string) {
    return SessionModel.updateOne({ _id: sessionId, userId, revokedAt: { $exists: false } }, { $set: { revokedAt: new Date(), revokedReason: reason } });
  },
  revokeBySessionId(sessionId: Types.ObjectId | string, reason: string) {
    return SessionModel.updateOne({ _id: sessionId, revokedAt: { $exists: false } }, { $set: { revokedAt: new Date(), revokedReason: reason } });
  },
  revokeAllForUser(userId: Types.ObjectId | string, reason: string, exceptSessionId?: Types.ObjectId | string) {
    const filter: Record<string, unknown> = { userId, revokedAt: { $exists: false } };
    if (exceptSessionId) filter._id = { $ne: exceptSessionId };
    return SessionModel.updateMany(filter, { $set: { revokedAt: new Date(), revokedReason: reason } });
  },
  revokeFamily(tokenFamilyId: string) {
    return SessionModel.updateMany({ tokenFamilyId, revokedAt: { $exists: false } }, { $set: { revokedAt: new Date(), revokedReason: 'refresh_token_reuse', reuseDetectedAt: new Date() } });
  },
};
