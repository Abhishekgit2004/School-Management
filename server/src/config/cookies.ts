import type { CookieOptions, Response } from 'express';
import type { AccountType } from '../enums/auth.enums.js';
import { ACCOUNT_ROUTE_SEGMENTS } from '../constants/auth.constants.js';
import { env } from './env.js';

const cookieNames: Record<AccountType, string> = {
  staff: env.STAFF_REFRESH_COOKIE_NAME,
  parent: env.PARENT_REFRESH_COOKIE_NAME,
  super_admin: env.SUPER_ADMIN_REFRESH_COOKIE_NAME,
};

export const getRefreshCookieName = (accountType: AccountType): string => cookieNames[accountType];

export const getRefreshCookieOptions = (accountType: AccountType): CookieOptions => ({
  httpOnly: true,
  secure: env.COOKIE_SECURE,
  sameSite: env.COOKIE_SAME_SITE,
  ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  path: `${env.API_PREFIX}/auth/${ACCOUNT_ROUTE_SEGMENTS[accountType]}`,
  maxAge: env.REFRESH_TOKEN_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
});

export const setRefreshCookie = (response: Response, accountType: AccountType, token: string): void => {
  response.cookie(getRefreshCookieName(accountType), token, getRefreshCookieOptions(accountType));
};

export const clearRefreshCookie = (response: Response, accountType: AccountType): void => {
  const options = getRefreshCookieOptions(accountType);
  delete options.maxAge;
  response.clearCookie(getRefreshCookieName(accountType), options);
};
