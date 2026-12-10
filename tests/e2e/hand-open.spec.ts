// Runs only when tests/fixtures/hands/open-right-hand.mjpeg exists (see playwright.config.ts).
import { test, expect } from '@playwright/test';

const settings = async (page: import('@playwright/test').Page) => { await page.goto('/'); await page.getByRole('button', { name: 'Settings' }).click(); };

test('an open right hand is found, labelled and shown with five extended fingers', async ({ page }) => {
  await settings(page);
  await expect(page.getByTestId('hand-debug')).toContainText(/Right · thumb, index, middle, ring, pinky extended/, { timeout: 20_000 });
});

test('a small hand is ignored at maximum Range and shown at minimum', async ({ page }) => {
  await settings(page);
  const slider = page.getByRole('slider', { name: 'Range' });
  await slider.fill('0');
  await expect(page.getByTestId('hand-debug')).toContainText('No hands', { timeout: 20_000 }); // minimum reach wants a big (near) hand
  await slider.fill('1');
  await expect(page.getByTestId('hand-debug')).toContainText(/Right ·/, { timeout: 20_000 });
});
