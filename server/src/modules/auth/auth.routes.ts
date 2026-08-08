import { Router } from 'express';
import { authRateLimiter } from '../../middlewares/rateLimit.middleware.js';
import { authenticate } from '../../middlewares/authentication.middleware.js';
import { validateRequest } from '../../middlewares/validation.middleware.js';
import { validateTrustedOrigin } from '../../middlewares/trustedOrigin.middleware.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { changePasswordSchema, forgotPasswordSchema, passwordLoginSchema, requestOtpSchema, resetPasswordSchema, verifyOtpSchema } from './auth.validation.js';
import { forgotPassword, logout, logoutAll, me, passwordLogin, performChangePassword, performResetPassword, refreshSession, requestOtp, verifyOtp } from './auth.controller.js';

export const authRouter = Router();
authRouter.use(validateTrustedOrigin);
const staff = Router();
staff.post('/login', authRateLimiter, validateRequest({ body: passwordLoginSchema }), asyncHandler(passwordLogin('staff')));
staff.post('/refresh', authRateLimiter, asyncHandler(refreshSession('staff')));
staff.post('/logout', asyncHandler(logout('staff')));
staff.post('/forgot-password', authRateLimiter, validateRequest({ body: forgotPasswordSchema }), asyncHandler(forgotPassword('staff')));
staff.post('/reset-password', authRateLimiter, validateRequest({ body: resetPasswordSchema }), asyncHandler(performResetPassword('staff')));

const superAdmin = Router();
superAdmin.post('/login', authRateLimiter, validateRequest({ body: passwordLoginSchema }), asyncHandler(passwordLogin('super_admin')));
superAdmin.post('/refresh', authRateLimiter, asyncHandler(refreshSession('super_admin')));
superAdmin.post('/logout', asyncHandler(logout('super_admin')));
superAdmin.post('/forgot-password', authRateLimiter, validateRequest({ body: forgotPasswordSchema }), asyncHandler(forgotPassword('super_admin')));
superAdmin.post('/reset-password', authRateLimiter, validateRequest({ body: resetPasswordSchema }), asyncHandler(performResetPassword('super_admin')));

const parents = Router();
parents.post('/request-otp', authRateLimiter, validateRequest({ body: requestOtpSchema }), asyncHandler(requestOtp));
parents.post('/verify-otp', authRateLimiter, validateRequest({ body: verifyOtpSchema }), asyncHandler(verifyOtp));
parents.post('/refresh', authRateLimiter, asyncHandler(refreshSession('parent')));
parents.post('/logout', asyncHandler(logout('parent')));

authRouter.use('/staff', staff);
authRouter.use('/super-admin', superAdmin);
authRouter.use('/parents', parents);
authRouter.get('/me', authenticate, asyncHandler(me));
authRouter.post('/change-password', authenticate, validateRequest({ body: changePasswordSchema }), asyncHandler(performChangePassword));
authRouter.post('/logout-all', authenticate, asyncHandler(logoutAll));
