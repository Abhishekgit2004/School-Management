import nodemailer from 'nodemailer';
import { env } from './env.js';
import { logger } from './logger.js';

const smtpTransport = env.MAIL_MODE === 'smtp'
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD },
    })
  : null;

interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export const sendMail = async (message: MailMessage): Promise<void> => {
  if (!smtpTransport) {
    logger.info({ to: message.to, subject: message.subject, ...(env.DEV_EXPOSE_AUTH_SECRETS ? { text: message.text } : {}) }, 'Development email');
    return;
  }
  await smtpTransport.sendMail({
    from: { name: env.MAIL_FROM_NAME, address: env.MAIL_FROM_ADDRESS },
    ...message,
  });
};
