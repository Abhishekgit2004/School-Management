import type { RequestHandler } from 'express';
import { Types } from 'mongoose';
import { sessionRepository } from '../modules/sessions/session.repository.js';
import { verifyAccessToken } from '../modules/auth/token.service.js';
import { userRepository } from '../modules/users/user.repository.js';
import { toUserSummary } from '../modules/users/user.mapper.js';
import { ApiError } from '../utils/apiError.js';
import type { AccountType } from '../enums/auth.enums.js';

export const authenticate: RequestHandler = async (request, _response, next) => {
  const authorization = request.get('authorization');
  if (!authorization?.startsWith('Bearer ')) return next(new ApiError(401, 'Authentication is required', [{ code: 'ACCESS_TOKEN_REQUIRED', message: 'Bearer access token is missing' }]));
  try {
    const payload = verifyAccessToken(authorization.slice(7).trim());
    if (!Types.ObjectId.isValid(payload.sub) || !Types.ObjectId.isValid(payload.sid)) throw new ApiError(401, 'Access token is invalid');
    const [user, session] = await Promise.all([userRepository.findAuthUserById(payload.sub), sessionRepository.findActiveById(payload.sid)]);
    if (!user || user.status !== 'active' || user.tokenVersion !== payload.tokenVersion || !session || session.userId.toString() !== user._id.toString()) {
      throw new ApiError(401, 'Session is invalid or expired', [{ code: 'SESSION_INVALID', message: 'Please sign in again' }]);
    }
    request.auth = { userId: user._id, sessionId: session._id, accountType: user.accountType, tokenVersion: user.tokenVersion, user: toUserSummary(user) };
    next();
  } catch (error) { next(error); }
};

export const requireAccountTypes = (...accountTypes: AccountType[]): RequestHandler => (request, _response, next) => {
  if (!request.auth) return next(new ApiError(401, 'Authentication is required'));
  if (!accountTypes.includes(request.auth.accountType)) return next(new ApiError(403, 'This account type cannot access the requested resource'));
  next();
};
