import { test, expect } from '@playwright/test';

const open = async (page: import('@playwright/test').Page, file: string) => {
  await page.goto('/');
  await page.getByTestId('file-input').setInputFiles(`tests/fixtures/${file}`);
};

test('pdf: shows page 1 / 3, navigates, clamps at both ends, renders one canvas', async ({ page }) => {
  await open(page, 'sample.pdf');
  const footer = page.getByTestId('footer');
  await expect(footer).toContainText('1 / 3');
  await expect(page.locator('[data-testid="viewer-host"] canvas')).toHaveCount(1);
  await page.keyboard.press('ArrowLeft');
  await expect(footer).toContainText('1 / 3');
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
  await expect(footer).toContainText('3 / 3');
});

test('a text file named .pdf shows the unsupported card and the session keeps working', async ({ page }) => {
  await open(page, 'fake.pdf');
  await expect(page.getByTestId('viewer-host')).toContainText("Can't preview this file");
  await page.getByTestId('file-input').setInputFiles('tests/fixtures/sample.pdf');
  await expect(page.getByTestId('footer')).toContainText('1 / 3');
});

test('image: displays the picture', async ({ page }) => {
  await open(page, 'sample.png');
  const img = page.locator('[data-testid="viewer-host"] img');
  await expect(img).toBeVisible();
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
});

test('video: shows 0:00 / 0:02 after load and seeks with arrows', async ({ page }) => {
  await open(page, 'sample.mp4');
  const footer = page.getByTestId('footer');
  await expect(footer).toContainText('0:00 / 0:02');
  await page.keyboard.press('ArrowRight');
  await expect(footer).toContainText('0:02 / 0:02');
});

test('pdf refits when the sidebar collapses and in full screen', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 700 }); // narrow, so the page is width-limited
  await open(page, 'sample.pdf');
  const canvas = page.locator('[data-testid="viewer-host"] canvas');
  const width = () => canvas.evaluate((c: HTMLCanvasElement) => c.getBoundingClientRect().width);
  await expect(canvas).toHaveCount(1);
  const normal = await width();
  await page.getByRole('button', { name: 'Collapse sidebar' }).click();
  await expect.poll(width).toBeGreaterThan(normal + 50);
  const collapsed = await width();
  await page.keyboard.press('f');
  await expect.poll(width).toBeGreaterThan(collapsed + 20);
});
