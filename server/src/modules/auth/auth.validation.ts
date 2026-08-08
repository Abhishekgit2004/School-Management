import { z } from 'zod';

const password = z.string().min(1).max(128);
const strongPassword = z.string().min(10).max(128);
export const passwordLoginSchema = z.object({ identifier: z.string().min(3).max(254), password });
export const requestOtpSchema = z.object({ mobileNumber: z.string().min(10).max(20) });
export const verifyOtpSchema = z.object({ challengeId: z.string().regex(/^[a-f\d]{24}$/i), otp: z.string().regex(/^\d{6}$/) });
export const forgotPasswordSchema = z.object({ identifier: z.string().min(3).max(254) });
export const resetPasswordSchema = z.object({ token: z.string().min(20), newPassword: strongPassword });
export const changePasswordSchema = z.object({ currentPassword: password, newPassword: strongPassword });
