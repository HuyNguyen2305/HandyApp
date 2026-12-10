import { test, expect } from '@playwright/test';

test('turning gestures on with no usable camera tells the user why', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByLabel('Gestures').check();
  await expect(page.getByRole('status').filter({ hasText: /Gestures can't start|Gestures stopped/ })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('gesture-hands')).toHaveCount(0); // review 2026-12-10: no "No hand in view" when the camera never ran
});

test('without a usable camera, Settings says so plainly and the viewer still works', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByTestId('hand-debug')).toContainText(/denied|No camera|went wrong/i, { timeout: 20_000 });
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByTestId('file-input').setInputFiles('tests/fixtures/sample.pdf');
  await expect(page.getByTestId('footer')).toContainText('1 / 3');
});
