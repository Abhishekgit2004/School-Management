import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const createOpaqueSecret = (bytes: number): string => randomBytes(bytes).toString('base64url');

export const hashOpaqueToken = (token: string, pepper: string): string =>
  createHmac('sha256', pepper).update(token).digest('hex');

export const secureHashEquals = (left: string, right: string): boolean => {
  const leftBuffer = Buffer.from(left, 'utf8');
  const rightBuffer = Buffer.from(right, 'utf8');
  if (leftBuffer.length !== rightBuffer.length) return false;
  return timingSafeEqual(leftBuffer, rightBuffer);
};

export const generateNumericOtp = (digits: number): string => {
  const maximum = 10 ** digits;
  const minimum = 10 ** (digits - 1);
  const value = minimum + (randomBytes(4).readUInt32BE(0) % (maximum - minimum));
  return String(value);
};

export const parseCompoundToken = (token: string): { id: string; secret: string } | null => {
  const separator = token.indexOf('.');
  if (separator <= 0 || separator === token.length - 1) return null;
  return { id: token.slice(0, separator), secret: token.slice(separator + 1) };
};
