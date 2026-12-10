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

test('the full screen gesture hides the sidebar and footer even when the browser refuses real full screen, and Esc or the gesture brings them back', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('file-input').setInputFiles(pdf);
  const sidebar = page.getByTestId('sidebar'), footer = page.getByTestId('footer');
  const send = (e: object) => page.evaluate((ev) => (window as any).__dispatch(ev), e);
  await expect(footer).toBeVisible();
  await send({ type: 'fullscreen', on: true }); // not a click, so the browser may say no: the app then fills the window itself
  await expect(sidebar).toBeHidden();
  await expect(footer).toBeHidden();
  await send({ type: 'pointer', hand: 'right', x: 0.5, y: 0.5 });
  await expect(page.getByTestId('gesture-dot')).toBeVisible(); // the pointer still shows
  await send({ type: 'fullscreen', on: false });
  await expect(sidebar).toBeVisible();
  await expect(footer).toBeVisible();
  await send({ type: 'fullscreen', on: true });
  await expect(footer).toBeHidden();
  if (await page.evaluate(() => document.fullscreenElement === null)) { // the window-filling mode: Esc leaves it
    await page.keyboard.press('Escape');
    await expect(footer).toBeVisible();
  }
});

test('removing the selected file selects another, then returns to the start screen', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('file-input').setInputFiles(['tests/fixtures/sample.pdf', 'tests/fixtures/sample.png']);
  const sidebar = page.getByTestId('sidebar');
  await page.getByRole('button', { name: 'Remove sample.png' }).click();
  await expect(sidebar.getByText('sample.png')).toHaveCount(0);
  await expect(page.getByTestId('footer')).toContainText('1 / 3');
  await page.getByRole('button', { name: 'Remove sample.pdf' }).click();
  await expect(page.getByRole('heading', { name: 'Drop a file to present' })).toBeVisible();
});

test('dropping a folder shows a notice', async ({ page }) => {
  await page.goto('/');
  // Playwright forces a MIME type on uploads, so build the folder-like entry (type '', size 0) in the page.
  await page.getByTestId('file-input').evaluate((i: HTMLInputElement) => {
    const dt = new DataTransfer();
    dt.items.add(new File([], 'Photos'));
    i.files = dt.files;
    i.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect(page.getByRole('status')).toContainText("Folders can't be opened (1 skipped)");
});
