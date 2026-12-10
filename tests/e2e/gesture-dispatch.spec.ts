import { test, expect, type Page } from '@playwright/test';

// Sends gesture events straight to the app's dispatcher (a hook that exists only in the e2e build),
// so the whole chain from event to viewer and app runs in a real browser.
const send = (page: Page, e: object) => page.evaluate((ev) => (window as any).__dispatch(ev), e);

test('page and file events turn pages and change files; file bar and full screen events set them on or off', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('file-input').setInputFiles(['tests/fixtures/sample.png', 'tests/fixtures/sample.pdf']);
  const footer = page.getByTestId('footer'), sidebar = page.getByTestId('sidebar');
  const current = sidebar.locator('[aria-current="true"]');
  await expect(current).toHaveAttribute('title', 'sample.pdf'); // the last one added is open
  await expect(footer).toContainText('1 / 3');
  await send(page, { type: 'page', dir: 1 });
  await expect(footer).toContainText('2 / 3');
  await send(page, { type: 'page', dir: -1 });
  await expect(footer).toContainText('1 / 3');
  await send(page, { type: 'file', dir: 1 }); // already the last file: stays
  await expect(current).toHaveAttribute('title', 'sample.pdf');
  await send(page, { type: 'file', dir: -1 });
  await expect(current).toHaveAttribute('title', 'sample.png');

  await send(page, { type: 'sidebar', open: false });
  await expect.poll(async () => (await sidebar.boundingBox())?.width).toBe(68);
  await send(page, { type: 'sidebar', open: false }); // closed stays closed: not a toggle
  await expect.poll(async () => (await sidebar.boundingBox())?.width).toBe(68);
  await send(page, { type: 'sidebar', open: true });
  await expect.poll(async () => (await sidebar.boundingBox())?.width).toBeGreaterThan(68);

  await send(page, { type: 'fullscreen', on: true }); // not a click, so the browser refuses true full screen: the app fills the window
  await expect(footer).toBeHidden();
  await send(page, { type: 'fullscreen', on: true }); // on stays on
  await expect(footer).toBeHidden();
  await send(page, { type: 'fullscreen', on: false });
  await expect(footer).toBeVisible();
});

test('a fist drag over a video moves through it: right goes forward', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('file-input').setInputFiles(['tests/fixtures/sample.mp4']);
  await expect(page.getByTestId('footer')).toContainText('0:02');
  await send(page, { type: 'drag', dx: 0.25, dy: 0 }); // a quarter of the camera frame: a quarter of the video
  await expect.poll(() => page.evaluate(() => (window as any).__handle.position().index)).toBeGreaterThan(0.4);
});
