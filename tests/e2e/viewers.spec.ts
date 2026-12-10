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

test('code: highlights with Shiki, jumps between functions, is read-only', async ({ page }) => {
  await open(page, 'sample.rs');
  const footer = page.getByTestId('footer');
  await expect(footer).toContainText('fn 1 / 4');
  await expect(page.locator('[data-testid="viewer-host"] pre.shiki')).toBeVisible();
  await expect(page.locator('[contenteditable]')).toHaveCount(0);
  await page.keyboard.press('ArrowRight');
  await expect(footer).toContainText('fn 2 / 4');
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
  await expect(footer).toContainText('fn 4 / 4');
});

test('text: pages by screen height', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 500 });
  await open(page, 'sample.md');
  const footer = page.getByTestId('footer');
  await expect(footer).toContainText('1 / ');
  const total = Number((await footer.innerText()).match(/1 \/ (\d+)/)![1]);
  expect(total).toBeGreaterThan(2);
  await page.keyboard.press('ArrowRight');
  await expect(footer).toContainText(`2 / ${total}`);
});

test('epub: count equals the spine length and chapters change', async ({ page }) => {
  await open(page, 'sample.epub');
  const footer = page.getByTestId('footer');
  await expect(footer).toContainText('1 / 2');
  await expect(page.frameLocator('[data-testid="viewer-host"] iframe').locator('h1')).toHaveText('Chapter One');
  await page.keyboard.press('ArrowRight');
  await expect(footer).toContainText('2 / 2');
  await expect(page.frameLocator('[data-testid="viewer-host"] iframe').locator('h1')).toHaveText('Chapter Two');
});
