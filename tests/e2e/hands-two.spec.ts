// Runs only when tests/fixtures/hands/two-hands-spreading.mjpeg exists (see playwright.config.ts).
import { test, expect } from '@playwright/test';

test('two hands are shown, one left and one right', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  const debug = page.getByTestId('hand-debug');
  await expect(debug).toContainText(/Left ·/, { timeout: 20_000 });
  await expect(debug).toContainText(/Right ·/);
});
