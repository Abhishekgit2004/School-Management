import { expect, test } from '@playwright/test';
import { loginAsStaff, principalCredentials } from './helpers';

test('principal cannot open platform-only organisation administration when permission is absent', async ({ page }) => {
  await loginAsStaff(page, principalCredentials.identifier, principalCredentials.password);
  await page.goto('/organisations');
  await expect(page).toHaveURL(/\/(forbidden|organisations)$/);
  if (page.url().endsWith('/organisations')) {
    await expect(page.getByText(/forbidden|permission|not authorised/i).first()).toBeVisible();
  }
});
