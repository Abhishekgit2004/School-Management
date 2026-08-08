import { Types } from 'mongoose';
import type { RequestMetadata } from '../../types/auth.types.js';
import type { AccountType } from '../../enums/auth.enums.js';
import { env } from '../../config/env.js';
import { sendMail } from '../../config/mailer.js';
import { sendOtpMessage } from '../../config/otpDelivery.js';
import { ApiError } from '../../utils/apiError.js';
import { createOpaqueSecret, generateNumericOtp, hashOpaqueToken, parseCompoundToken, secureHashEquals } from '../../utils/security.js';
import { normalizeEmail, normalizeMobileNumber } from '../../utils/normalization.js';
import { PASSWORD_RESET_SECRET_BYTES } from '../../constants/auth.constants.js';
import { userRepository } from '../users/user.repository.js';
import { verifyPassword, hashPassword } from './password.service.js';
import { createAuthenticatedSession } from './token.service.js';
import { OtpChallengeModel } from './otp.model.js';
import { PasswordResetModel } from './passwordReset.model.js';
import { sessionRepository } from '../sessions/session.repository.js';

const invalidLogin = () => new ApiError(401, 'Email, mobile number, or password is incorrect', [{ code: 'INVALID_CREDENTIALS', message: 'Check your credentials and try again' }]);

export const loginWithPassword = async (identifier: string, password: string, accountType: Extract<AccountType, 'staff' | 'super_admin'>, metadata: RequestMetadata) => {
  const normalized = identifier.includes('@') ? normalizeEmail(identifier) : normalizeMobileNumber(identifier);
  const user = await userRepository.findForPasswordLogin(normalized, accountType);
  if (!user || !user.passwordHash) throw invalidLogin();
  if (user.status !== 'active') throw new ApiError(403, 'Account is inactive or blocked');
  if (user.lockedUntil && user.lockedUntil > new Date()) throw new ApiError(423, 'Account is temporarily locked due to failed login attempts');

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    const attempts = user.failedLoginAttempts + 1;
    const update: Record<string, unknown> = { failedLoginAttempts: attempts };
    if (attempts >= env.MAX_LOGIN_ATTEMPTS) update.lockedUntil = new Date(Date.now() + env.ACCOUNT_LOCK_MINUTES * 60_000);
    await userRepository.updateById(user._id, update);
    throw invalidLogin();
  }
  user.failedLoginAttempts = 0;
  user.set('lockedUntil', undefined);
  user.lastLoginAt = new Date();
  await user.save();
  return createAuthenticatedSession(user, metadata);
};

export const requestParentOtp = async (mobileNumber: string, metadata: RequestMetadata) => {
  const normalizedMobileNumber = normalizeMobileNumber(mobileNumber);
  const user = await userRepository.findParentByMobile(normalizedMobileNumber);
  const isDeliverableAccount = Boolean(user && user.status === 'active');
  const latest = await OtpChallengeModel.findOne({ normalizedMobileNumber, consumedAt: { $exists: false } }).sort({ createdAt: -1 });
  if (latest && Date.now() - latest.createdAt.getTime() < env.OTP_RESEND_COOLDOWN_SECONDS * 1000) throw new ApiError(429, 'Please wait before requesting another OTP');

  const otp = env.NODE_ENV !== 'production' && env.DEV_EXPOSE_AUTH_SECRETS && isDeliverableAccount
    ? env.DEV_PARENT_OTP
    : generateNumericOtp(6);
  const challenge = await OtpChallengeModel.create({ normalizedMobileNumber, accountType: 'parent', purpose: 'login', otpHash: hashOpaqueToken(otp, env.OTP_PEPPER), attempts: 0, maxAttempts: env.OTP_MAX_ATTEMPTS, expiresAt: new Date(Date.now() + env.OTP_EXPIRES_MINUTES * 60_000), requestedIp: metadata.ipAddress, userAgent: metadata.userAgent });
  if (isDeliverableAccount) {
    try {
      await sendOtpMessage({ mobileNumber: normalizedMobileNumber, otp, purpose: 'parent_login', expiresInMinutes: env.OTP_EXPIRES_MINUTES });
    } catch {
      await OtpChallengeModel.deleteOne({ _id: challenge._id });
      throw new ApiError(503, 'OTP delivery is temporarily unavailable');
    }
  }
  const publicResult: { challengeId: string; expiresInSeconds: number; devOtp?: string } = { challengeId: challenge._id.toString(), expiresInSeconds: env.OTP_EXPIRES_MINUTES * 60 };
  if (env.NODE_ENV !== 'production' && env.DEV_EXPOSE_AUTH_SECRETS && isDeliverableAccount) publicResult.devOtp = otp;
  return publicResult;
};

export const verifyParentOtp = async (challengeId: string, otp: string, metadata: RequestMetadata) => {
  const challenge = await OtpChallengeModel.findOne({ _id: challengeId }).select('+otpHash');
  if (!challenge || challenge.consumedAt || challenge.expiresAt <= new Date()) throw new ApiError(401, 'OTP is invalid or expired');
  if (challenge.attempts >= challenge.maxAttempts) throw new ApiError(429, 'Maximum OTP attempts exceeded');
  challenge.attempts += 1;
  if (!secureHashEquals(hashOpaqueToken(otp, env.OTP_PEPPER), challenge.otpHash)) { await challenge.save(); throw new ApiError(401, 'OTP is invalid or expired'); }
  challenge.consumedAt = new Date(); await challenge.save();
  const user = await userRepository.findParentByMobile(challenge.normalizedMobileNumber);
  if (!user || user.status !== 'active') throw new ApiError(401, 'Parent account is unavailable');
  user.lastLoginAt = new Date(); await user.save();
  return createAuthenticatedSession(user, metadata);
};

export const requestPasswordReset = async (identifier: string, accountType: Extract<AccountType, 'staff' | 'super_admin'>, metadata: RequestMetadata) => {
  const normalized = identifier.includes('@') ? normalizeEmail(identifier) : normalizeMobileNumber(identifier);
  const user = await userRepository.findForPasswordLogin(normalized, accountType);
  if (!user || user.status !== 'active' || !user.email) return {};
  const resetId = new Types.ObjectId();
  const token = `${resetId}.${createOpaqueSecret(PASSWORD_RESET_SECRET_BYTES)}`;
  await PasswordResetModel.create({ _id: resetId, userId: user._id, accountType, tokenHash: hashOpaqueToken(token, env.PASSWORD_RESET_PEPPER), expiresAt: new Date(Date.now() + env.PASSWORD_RESET_EXPIRES_MINUTES * 60_000), requestedIp: metadata.ipAddress });
  await sendMail({ to: user.email, subject: 'Reset your School ERP password', text: `Use this password reset token within ${env.PASSWORD_RESET_EXPIRES_MINUTES} minutes: ${token}` });
  return env.NODE_ENV !== 'production' && env.DEV_EXPOSE_AUTH_SECRETS ? { devResetToken: token } : {};
};

export const resetPassword = async (token: string, newPassword: string, accountType: Extract<AccountType, 'staff' | 'super_admin'>) => {
  const parsed = parseCompoundToken(token);
  if (!parsed) throw new ApiError(400, 'Password reset token is invalid or expired');
  const record = await PasswordResetModel.findOne({ _id: parsed.id, accountType }).select('+tokenHash');
  if (!record || record.usedAt || record.expiresAt <= new Date() || !secureHashEquals(hashOpaqueToken(token, env.PASSWORD_RESET_PEPPER), record.tokenHash)) throw new ApiError(400, 'Password reset token is invalid or expired');
  const passwordHash = await hashPassword(newPassword);
  await userRepository.updateById(record.userId, { passwordHash, mustChangePassword: false, $inc: { tokenVersion: 1 }, failedLoginAttempts: 0, $unset: { lockedUntil: 1 } });
  record.usedAt = new Date(); await record.save();
  await sessionRepository.revokeAllForUser(record.userId, 'password_reset');
};

export const changePassword = async (userId: string, sessionId: string, currentPassword: string, newPassword: string) => {
  const user = await userRepository.findByIdWithPassword(userId);
  if (!user?.passwordHash || !(await verifyPassword(currentPassword, user.passwordHash))) throw new ApiError(400, 'Current password is incorrect');
  const passwordHash = await hashPassword(newPassword);
  user.passwordHash = passwordHash; user.mustChangePassword = false; user.tokenVersion += 1; await user.save();
  await sessionRepository.revokeAllForUser(user._id, 'password_changed', sessionId);
  return user;
};
