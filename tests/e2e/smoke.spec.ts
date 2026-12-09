import { test, expect } from '@playwright/test';

test('start screen shows the drop area and both open actions', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Hand Remote');
  await expect(page.getByRole('heading', { name: 'Drop a file to present' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open a file' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Paste a video link' })).toBeVisible();
});
