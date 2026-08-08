import bcrypt from 'bcrypt';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/apiError.js';

const uppercase = /[A-Z]/;
const lowercase = /[a-z]/;
const digit = /\d/;
const special = /[^A-Za-z0-9]/;

export const validatePasswordStrength = (password: string): void => {
  const errors = [] as { code: string; field: string; message: string }[];
  if (password.length < 10) errors.push({ code: 'PASSWORD_TOO_SHORT', field: 'password', message: 'Password must contain at least 10 characters' });
  if (!uppercase.test(password)) errors.push({ code: 'PASSWORD_UPPERCASE_REQUIRED', field: 'password', message: 'Password must include an uppercase letter' });
  if (!lowercase.test(password)) errors.push({ code: 'PASSWORD_LOWERCASE_REQUIRED', field: 'password', message: 'Password must include a lowercase letter' });
  if (!digit.test(password)) errors.push({ code: 'PASSWORD_NUMBER_REQUIRED', field: 'password', message: 'Password must include a number' });
  if (!special.test(password)) errors.push({ code: 'PASSWORD_SPECIAL_REQUIRED', field: 'password', message: 'Password must include a special character' });
  if (errors.length) throw new ApiError(400, 'Password does not meet security requirements', errors);
};

export const hashPassword = async (password: string): Promise<string> => {
  validatePasswordStrength(password);
  return bcrypt.hash(password, env.BCRYPT_ROUNDS);
};

export const verifyPassword = (password: string, passwordHash: string): Promise<boolean> => bcrypt.compare(password, passwordHash);
