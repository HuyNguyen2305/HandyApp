import { test, expect, type Page } from '@playwright/test';

const openSettings = (page: Page) => page.getByRole('button', { name: 'Settings' }).click();
const tracksEnded = (page: Page, key: string) => page.evaluate((k) => ((window as any)[k] as MediaStreamTrack[]).every((t) => t.readyState === 'ended'), key);

test('a camera with no hands in view shows "No hands"', async ({ page }) => {
  await page.goto('/');
  await openSettings(page);
  await expect(page.getByTestId('hand-debug')).toContainText('No hands', { timeout: 20_000 });
});

test('closing Settings stops the camera', async ({ page }) => {
  await page.goto('/');
  await openSettings(page);
  const video = page.getByTestId('hand-debug').locator('video');
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.srcObject !== null), { timeout: 20_000 }).toBe(true);
  await video.evaluate((v: HTMLVideoElement) => { (window as any).__tracks = (v.srcObject as MediaStream).getTracks(); });
  await page.getByRole('button', { name: 'Done' }).click();
  await expect.poll(() => tracksEnded(page, '__tracks')).toBe(true);
});

test('opening and closing Settings five times quickly leaves no live camera track', async ({ page }) => {
  await page.addInitScript(() => {
    const all: MediaStreamTrack[] = [];
    (window as any).__all = all;
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (c) => { const s = await real(c); all.push(...s.getTracks()); return s; };
  });
  await page.goto('/');
  for (let i = 0; i < 5; i++) {
    await openSettings(page);
    await page.getByRole('button', { name: 'Done' }).click();
  }
  await page.waitForTimeout(500);
  await expect.poll(() => tracksEnded(page, '__all')).toBe(true);
});
