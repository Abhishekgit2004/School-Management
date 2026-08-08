import type { AccountType } from '@/types/auth.types';
const key = 'school_erp_account_type';
export const readStoredAccountType = (): AccountType | null => {
  if (typeof window === 'undefined') return null;
  const value = window.localStorage.getItem(key);
  return value === 'staff' || value === 'parent' || value === 'super_admin' ? value : null;
};
export const storeAccountType = (value: AccountType): void => { if (typeof window !== 'undefined') window.localStorage.setItem(key, value); };
export const clearStoredAccountType = (): void => { if (typeof window !== 'undefined') window.localStorage.removeItem(key); };
