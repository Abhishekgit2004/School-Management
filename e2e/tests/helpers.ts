import { expect, type Page } from '@playwright/test';

export const loginAsStaff = async (page: Page, identifier: string, password: string): Promise<void> => {
  await page.goto('/login');
  await page.getByLabel('Email or mobile').fill(identifier);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).not.toHaveURL(/\/login$/);
};

export const principalCredentials = {
  identifier: process.env.E2E_PRINCIPAL_EMAIL ?? 'principal@schoolerp.local',
  password: process.env.E2E_PRINCIPAL_PASSWORD ?? 'Principal@123',
};
