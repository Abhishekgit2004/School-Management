import { env } from './env.js';
import { logger } from './logger.js';
export const sendSms = async (input: { to: string; message: string }): Promise<'delivered' | 'skipped'> => {
  if (env.SMS_DELIVERY_MODE === 'disabled') {
    logger.info({ to: input.to }, 'SMS delivery is disabled');
    return 'skipped';
  }
  const response = await fetch(env.SMS_WEBHOOK_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${env.SMS_WEBHOOK_API_KEY}` },
    body: JSON.stringify({ to: input.to, message: input.message, senderId: env.SMS_SENDER_ID }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`SMS provider returned ${response.status}`);
  return 'delivered';
};
