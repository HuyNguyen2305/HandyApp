import { test, expect, type Page } from '@playwright/test';

// Sends gesture events straight to the app's dispatcher (a hook that exists only in the e2e build),
// so the whole chain from event to viewer and overlay runs in a real browser.
const send = (page: Page, e: object) => page.evaluate((ev) => (window as any).__dispatch(ev), e);

test('swipes change the file; pointing highlights Next and choosing presses it', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('file-input').setInputFiles(['tests/fixtures/sample.png', 'tests/fixtures/sample.pdf']);
  const footer = page.getByTestId('footer');
  const current = page.getByTestId('sidebar').locator('[aria-current="true"]');
  await expect(current).toHaveAttribute('title', 'sample.pdf'); // the last one added is open
  await expect(footer).toContainText('1 / 3');
  await send(page, { type: 'swipe', hand: 'right', dir: 'right' }); // already the last file: stays
  await expect(current).toHaveAttribute('title', 'sample.pdf');
  await send(page, { type: 'swipe', hand: 'right', dir: 'left' });
  await expect(current).toHaveAttribute('title', 'sample.png');
  await send(page, { type: 'swipe', hand: 'right', dir: 'right' });
  await expect(current).toHaveAttribute('title', 'sample.pdf');
  await expect(footer).toContainText('1 / 3');

  const box = (await page.getByRole('button', { name: 'Next' }).boundingBox())!, vp = page.viewportSize()!;
  const at = { x: (box.x + box.width / 2) / vp.width, y: (box.y + box.height / 2) / vp.height };
  await send(page, { type: 'pointer', hand: 'right', ...at });
  await expect(page.getByTestId('gesture-dot')).toBeVisible();
  await expect(page.getByTestId('gesture-ring')).toBeVisible();
  await page.waitForTimeout(400); // rest on it, so it counts as pointed at
  await send(page, { type: 'pointer', hand: 'right', ...at });
  await send(page, { type: 'pointer-lost', hand: 'right' }); // the hand turns into a thumbs up
  await expect(page.getByTestId('gesture-dot')).toHaveCount(0);
  await send(page, { type: 'confirm', hand: 'right' });
  await expect(footer).toContainText('2 / 3');
});
