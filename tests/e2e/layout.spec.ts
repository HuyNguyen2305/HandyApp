import { test, expect } from '@playwright/test';

const pdf = 'tests/fixtures/sample.pdf';

test('sidebar, footer, keyboard and full screen follow the real fullscreen state', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('file-input').setInputFiles(pdf);

  const sidebar = page.getByTestId('sidebar');
  const footer = page.getByTestId('footer');
  await expect(sidebar.getByText('sample.pdf')).toBeVisible();
  await expect(footer).toContainText('1 / 3');

  await page.keyboard.press('ArrowRight');
  await expect(footer).toContainText('2 / 3');

  await page.getByRole('button', { name: 'Collapse sidebar' }).click();
  expect((await sidebar.boundingBox())?.width).toBe(68);

  await page.keyboard.press('f');
  await expect(sidebar).toBeHidden();
  await expect(footer).toBeHidden();
  expect(await page.evaluate(() => document.fullscreenElement?.getAttribute('data-testid'))).toBe('viewer-host');

  await page.evaluate(() => document.exitFullscreen());
  await expect(sidebar).toBeVisible();
  await expect(footer).toBeVisible();
});
