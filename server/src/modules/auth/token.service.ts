import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { Types } from 'mongoose';
import { ACCESS_TOKEN_AUDIENCE, ACCESS_TOKEN_ISSUER, REFRESH_TOKEN_GRACE_MS, REFRESH_TOKEN_SECRET_BYTES } from '../../constants/auth.constants.js';
import { env } from '../../config/env.js';
import type { AccountType } from '../../enums/auth.enums.js';
import type { AccessTokenPayload, RequestMetadata } from '../../types/auth.types.js';
import { ApiError } from '../../utils/apiError.js';
import { createOpaqueSecret, hashOpaqueToken, parseCompoundToken, secureHashEquals } from '../../utils/security.js';
import { sessionRepository } from '../sessions/session.repository.js';
import { userRepository } from '../users/user.repository.js';
import { toUserSummary } from '../users/user.mapper.js';
import type { UserRecord } from '../users/user.types.js';

export const signAccessToken = (payload: AccessTokenPayload): string => jwt.sign(payload, env.ACCESS_TOKEN_SECRET, {
  algorithm: 'HS256', issuer: ACCESS_TOKEN_ISSUER, audience: ACCESS_TOKEN_AUDIENCE, expiresIn: env.ACCESS_TOKEN_EXPIRES_SECONDS,
});

export const verifyAccessToken = (token: string): AccessTokenPayload => {
  try {
    const payload = jwt.verify(token, env.ACCESS_TOKEN_SECRET, { algorithms: ['HS256'], issuer: ACCESS_TOKEN_ISSUER, audience: ACCESS_TOKEN_AUDIENCE });
    if (typeof payload === 'string' || !payload.sub || !payload.sid || !payload.accountType || typeof payload.tokenVersion !== 'number') throw new Error('Malformed access token');
    return payload as AccessTokenPayload;
  } catch {
    throw new ApiError(401, 'Access token is invalid or expired', [{ code: 'INVALID_ACCESS_TOKEN', message: 'Please sign in again' }]);
  }
};

const buildRefreshToken = (sessionId: Types.ObjectId): string => `${sessionId.toString()}.${createOpaqueSecret(REFRESH_TOKEN_SECRET_BYTES)}`;
const refreshExpiry = (): Date => new Date(Date.now() + env.REFRESH_TOKEN_EXPIRES_DAYS * 24 * 60 * 60 * 1000);

export const createAuthenticatedSession = async (user: UserRecord, metadata: RequestMetadata) => {
  const sessionId = new Types.ObjectId();
  const refreshToken = buildRefreshToken(sessionId);
  await sessionRepository.create({
    _id: sessionId,
    userId: user._id,
    accountType: user.accountType,
    tokenFamilyId: randomUUID(),
    refreshTokenHash: hashOpaqueToken(refreshToken, env.REFRESH_TOKEN_PEPPER),
    expiresAt: refreshExpiry(),
    lastUsedAt: new Date(),
    ...metadata,
  });
  const accessToken = signAccessToken({ sub: user._id.toString(), sid: sessionId.toString(), accountType: user.accountType, tokenVersion: user.tokenVersion });
  return { accessToken, refreshToken, expiresInSeconds: env.ACCESS_TOKEN_EXPIRES_SECONDS, user: toUserSummary(user) };
};

export const rotateRefreshToken = async (token: string, expectedAccountType: AccountType, metadata: RequestMetadata) => {
  const parsed = parseCompoundToken(token);
  if (!parsed || !Types.ObjectId.isValid(parsed.id)) throw new ApiError(401, 'Refresh token is invalid', [{ code: 'INVALID_REFRESH_TOKEN', message: 'Please sign in again' }]);
  const session = await sessionRepository.findActiveById(parsed.id);
  if (!session || session.accountType !== expectedAccountType) throw new ApiError(401, 'Refresh session is unavailable', [{ code: 'SESSION_EXPIRED', message: 'Please sign in again' }]);

  const presentedHash = hashOpaqueToken(token, env.REFRESH_TOKEN_PEPPER);
  const currentMatches = secureHashEquals(presentedHash, session.refreshTokenHash);
  const previousMatches = Boolean(session.previousRefreshTokenHash && session.previousValidUntil && session.previousValidUntil > new Date() && secureHashEquals(presentedHash, session.previousRefreshTokenHash));
  if (!currentMatches && !previousMatches) {
    await sessionRepository.revokeFamily(session.tokenFamilyId);
    throw new ApiError(401, 'Refresh token reuse was detected', [{ code: 'REFRESH_TOKEN_REUSE', message: 'All related sessions were revoked' }]);
  }

  const user = await userRepository.findAuthUserById(session.userId);
  if (!user || user.status !== 'active') {
    await sessionRepository.revokeFamily(session.tokenFamilyId);
    throw new ApiError(401, 'Account is unavailable');
  }

  const nextToken = buildRefreshToken(session._id);
  session.previousRefreshTokenHash = session.refreshTokenHash;
  session.previousValidUntil = new Date(Date.now() + REFRESH_TOKEN_GRACE_MS);
  session.refreshTokenHash = hashOpaqueToken(nextToken, env.REFRESH_TOKEN_PEPPER);
  session.lastUsedAt = new Date();
  session.ipAddress = metadata.ipAddress;
  session.userAgent = metadata.userAgent;
  session.deviceLabel = metadata.deviceLabel;
  await session.save();

  return {
    accessToken: signAccessToken({ sub: user._id.toString(), sid: session._id.toString(), accountType: user.accountType, tokenVersion: user.tokenVersion }),
    refreshToken: nextToken,
    expiresInSeconds: env.ACCESS_TOKEN_EXPIRES_SECONDS,
    user: toUserSummary(user),
  };
};
