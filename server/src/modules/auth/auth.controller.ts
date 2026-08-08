import type { Request, Response } from 'express';
import type { AccountType } from '../../enums/auth.enums.js';
import { clearRefreshCookie, getRefreshCookieName, setRefreshCookie } from '../../config/cookies.js';
import { createSuccessResponse } from '../../utils/apiResponse.js';
import { ApiError } from '../../utils/apiError.js';
import { recordAudit } from '../audit/audit.service.js';
import { getPermissionGrants, getResolvedAssignments } from '../permissions/permission.service.js';
import { sessionRepository } from '../sessions/session.repository.js';
import { changePassword, loginWithPassword, requestParentOtp, requestPasswordReset, resetPassword, verifyParentOtp } from './auth.service.js';
import { rotateRefreshToken, signAccessToken } from './token.service.js';
import { toUserSummary } from '../users/user.mapper.js';
import { env } from '../../config/env.js';

const metadata = (request: Request) => ({
  ipAddress: request.ip || 'unknown',
  userAgent: request.get('user-agent') || 'unknown',
  deviceLabel: request.get('sec-ch-ua-platform') || request.get('user-agent')?.slice(0, 120) || 'Unknown device',
});

const authPayload = async (result: Awaited<ReturnType<typeof loginWithPassword>>) => ({
  accessToken: result.accessToken,
  expiresInSeconds: result.expiresInSeconds,
  user: result.user,
  permissions: await getPermissionGrants(result.user.id),
  roleAssignments: await getResolvedAssignments(result.user.id),
});

export const passwordLogin = (accountType: Extract<AccountType, 'staff' | 'super_admin'>) => async (request: Request, response: Response) => {
  const result = await loginWithPassword(request.body.identifier, request.body.password, accountType, metadata(request));
  setRefreshCookie(response, accountType, result.refreshToken);
  await recordAudit(request, { action: 'auth.login.success', resource: 'session', resourceId: result.user.id, metadata: { accountType } });
  response.json(createSuccessResponse({ message: 'Login successful', data: await authPayload(result), requestId: request.id }));
};

export const requestOtp = async (request: Request, response: Response) => {
  const data = await requestParentOtp(request.body.mobileNumber, metadata(request));
  response.json(createSuccessResponse({ message: 'If an active parent account exists, an OTP has been sent', data, requestId: request.id }));
};

export const verifyOtp = async (request: Request, response: Response) => {
  const result = await verifyParentOtp(request.body.challengeId, request.body.otp, metadata(request));
  setRefreshCookie(response, 'parent', result.refreshToken);
  await recordAudit(request, { action: 'auth.parent_otp_login.success', resource: 'session', resourceId: result.user.id });
  response.json(createSuccessResponse({ message: 'Parent login successful', data: await authPayload(result), requestId: request.id }));
};

export const refreshSession = (accountType: AccountType) => async (request: Request, response: Response) => {
  const token = request.cookies[getRefreshCookieName(accountType)] as string | undefined;
  if (!token) throw new ApiError(401, 'Refresh token is missing', [{ code: 'REFRESH_TOKEN_REQUIRED', message: 'Please sign in again' }]);
  const result = await rotateRefreshToken(token, accountType, metadata(request));
  setRefreshCookie(response, accountType, result.refreshToken);
  response.json(createSuccessResponse({ message: 'Session refreshed', data: await authPayload(result), requestId: request.id }));
};

export const logout = (accountType: AccountType) => async (request: Request, response: Response) => {
  const token = request.cookies[getRefreshCookieName(accountType)] as string | undefined;
  if (token) {
    const sessionId = token.split('.', 1).at(0);
    if (sessionId && /^[a-f\d]{24}$/i.test(sessionId)) await sessionRepository.revokeBySessionId(sessionId, 'logout');
  }
  clearRefreshCookie(response, accountType);
  if (request.auth) await recordAudit(request, { action: 'auth.logout', resource: 'session', resourceId: request.auth.sessionId.toString() });
  response.json(createSuccessResponse({ message: 'Logged out successfully', data: {}, requestId: request.id }));
};

export const logoutAll = async (request: Request, response: Response) => {
  if (!request.auth) throw new ApiError(401, 'Authentication is required');
  await sessionRepository.revokeAllForUser(request.auth.userId, 'logout_all');
  clearRefreshCookie(response, request.auth.accountType);
  await recordAudit(request, { action: 'auth.logout_all', resource: 'user', resourceId: request.auth.userId.toString() });
  response.json(createSuccessResponse({ message: 'Logged out from all devices', data: {}, requestId: request.id }));
};

export const me = async (request: Request, response: Response) => {
  if (!request.auth) throw new ApiError(401, 'Authentication is required');
  response.json(createSuccessResponse({ message: 'Authenticated user loaded', data: {
    user: request.auth.user,
    permissions: await getPermissionGrants(request.auth.userId),
    roleAssignments: await getResolvedAssignments(request.auth.userId),
  }, requestId: request.id }));
};

export const forgotPassword = (accountType: Extract<AccountType, 'staff' | 'super_admin'>) => async (request: Request, response: Response) => {
  const data = await requestPasswordReset(request.body.identifier, accountType, metadata(request));
  response.json(createSuccessResponse({ message: 'If the account exists, password reset instructions have been sent', data, requestId: request.id }));
};

export const performResetPassword = (accountType: Extract<AccountType, 'staff' | 'super_admin'>) => async (request: Request, response: Response) => {
  await resetPassword(request.body.token, request.body.newPassword, accountType);
  response.json(createSuccessResponse({ message: 'Password reset successful. Sign in using your new password.', data: {}, requestId: request.id }));
};

export const performChangePassword = async (request: Request, response: Response) => {
  if (!request.auth) throw new ApiError(401, 'Authentication is required');
  const user = await changePassword(request.auth.userId.toString(), request.auth.sessionId.toString(), request.body.currentPassword, request.body.newPassword);
  const accessToken = signAccessToken({ sub: user._id.toString(), sid: request.auth.sessionId.toString(), accountType: user.accountType, tokenVersion: user.tokenVersion });
  await recordAudit(request, { action: 'auth.password_changed', resource: 'user', resourceId: user._id.toString() });
  response.json(createSuccessResponse({ message: 'Password changed successfully', data: { accessToken, expiresInSeconds: env.ACCESS_TOKEN_EXPIRES_SECONDS, user: toUserSummary(user) }, requestId: request.id }));
};
