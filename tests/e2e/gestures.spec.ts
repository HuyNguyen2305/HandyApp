import { test, expect, type Page } from '@playwright/test';

// Records every camera track the page opens, so a test can tell live from ended.
const spyOnCamera = (page: Page) => page.addInitScript(() => {
  const all: MediaStreamTrack[] = [];
  (window as any).__all = all;
  const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = async (c) => { const s = await real(c); all.push(...s.getTracks()); return s; };
});
const live = (page: Page) => page.evaluate(() => ((window as any).__all as MediaStreamTrack[]).filter((t) => t.readyState === 'live').length);
const settings = (page: Page) => page.getByRole('button', { name: 'Settings' }).click();

test('gestures are off by default: the camera is not opened', async ({ page }) => {
  await spyOnCamera(page);
  await page.goto('/');
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => ((window as any).__all as unknown[]).length)).toBe(0);
});

test('turning gestures on keeps the camera live after Settings closes, turning them off ends it', async ({ page }) => {
  await spyOnCamera(page);
  await page.goto('/');
  await settings(page);
  await page.getByLabel('Gestures').check();
  await expect(page.getByTestId('hand-debug')).toContainText('No hands', { timeout: 20_000 });
  await page.getByRole('button', { name: 'Done' }).click();
  await page.waitForTimeout(500);
  expect(await live(page)).toBeGreaterThan(0);
  await expect(page.getByTestId('gesture-dot')).toHaveCount(0); // no hands, no pointer
  // The hand readout says so, low on the screen, clear of the notices at the top (review 2026-12-10).
  await expect(page.getByTestId('gesture-hands')).toHaveText('No hand in view');
  const box = (await page.getByTestId('gesture-hands').boundingBox())!, view = page.viewportSize()!;
  expect(box.y).toBeGreaterThan(view.height / 2);
  await settings(page);
  await page.getByLabel('Gestures').uncheck();
  await page.waitForTimeout(500);
  expect(await live(page)).toBeGreaterThan(0); // the preview in Settings is still showing
  await page.getByRole('button', { name: 'Done' }).click();
  await expect.poll(() => live(page)).toBe(0);
});
