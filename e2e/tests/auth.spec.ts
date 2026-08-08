import { expect, test } from '@playwright/test';
import { loginAsStaff, principalCredentials } from './helpers';

test('unauthenticated user is redirected to login', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});

test('principal can sign in and reach the dashboard', async ({ page }) => {
  await loginAsStaff(page, principalCredentials.identifier, principalCredentials.password);
  await expect(page.getByText(/dashboard|school operations|overview/i).first()).toBeVisible();
});

test('invalid password is rejected without revealing account state', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email or mobile').fill(principalCredentials.identifier);
  await page.getByLabel('Password').fill('NotThePassword@123');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText(/failed|invalid|incorrect|locked/i).first()).toBeVisible();
});
