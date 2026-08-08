import { env } from './env.js';
import { logger } from './logger.js';

interface OtpMessage {
  mobileNumber: string;
  otp: string;
  purpose: 'parent_login';
  expiresInMinutes: number;
}

export const sendOtpMessage = async (message: OtpMessage): Promise<void> => {
  if (env.OTP_DELIVERY_MODE === 'console') {
    logger.info({
      mobileNumber: message.mobileNumber,
      purpose: message.purpose,
      ...(env.DEV_EXPOSE_AUTH_SECRETS ? { otp: message.otp } : {}),
    }, 'Development OTP delivery');
    return;
  }

  const response = await fetch(env.OTP_WEBHOOK_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${env.OTP_WEBHOOK_API_KEY}`,
    },
    body: JSON.stringify({
      to: message.mobileNumber,
      senderId: env.OTP_SENDER_ID,
      template: 'parent_login_otp',
      variables: {
        otp: message.otp,
        expiresInMinutes: message.expiresInMinutes,
      },
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const responseText = await response.text().catch(() => '');
    logger.error({ status: response.status, responseText: responseText.slice(0, 500) }, 'OTP provider rejected delivery');
    throw new Error('OTP delivery failed');
  }
};
