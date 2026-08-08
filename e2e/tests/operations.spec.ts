import { expect, test } from '@playwright/test';
import { loginAsStaff, principalCredentials } from './helpers';

test('release and readiness endpoints expose non-secret operational metadata', async ({ request }) => {
  const apiBase = process.env.E2E_API_BASE_URL ?? 'http://127.0.0.1:8000/api/v1';
  const release = await request.get(`${apiBase}/operations/release`);
  expect(release.ok()).toBeTruthy();
  const releaseBody = await release.json();
  expect(releaseBody.data.version).toBeTruthy();
  expect(releaseBody.data).not.toHaveProperty('accessToken');

  const readiness = await request.get(`${apiBase}/operations/readiness`);
  expect([200, 503]).toContain(readiness.status());
  const readinessBody = await readiness.json();
  expect(readinessBody.data.dependencies).toBeTruthy();
});

test('authenticated user can view system status', async ({ page }) => {
  await loginAsStaff(page, principalCredentials.identifier, principalCredentials.password);
  await page.goto('/system-status');
  await expect(page.getByRole('heading', { name: /system status/i })).toBeVisible();
  await expect(page.getByText(/MongoDB/i).first()).toBeVisible();
  await expect(page.getByText(/Redis/i).first()).toBeVisible();
});
