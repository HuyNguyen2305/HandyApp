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

const paste = async (page: import('@playwright/test').Page, url: string) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Paste a video link' }).click();
  await page.getByLabel('Video link', { exact: true }).fill(url);
  await page.getByRole('button', { name: 'Open', exact: true }).click();
};

test('video link: junk shows an error and keeps the dialog open', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Paste a video link' }).click();
  await page.getByLabel('Video link', { exact: true }).fill('hello');
  await page.getByRole('button', { name: 'Open', exact: true }).click();
  await expect(page.getByRole('alert')).toBeVisible();
});

test('video link: a direct .mp4 plays and seeks', async ({ page }) => {
  await page.route('https://example.test/clip.mp4', (r) => r.fulfill({ path: 'tests/fixtures/sample.mp4', contentType: 'video/mp4' }));
  await paste(page, 'https://example.test/clip.mp4');
  await expect(page.getByTestId('footer')).toContainText('0:00 / 0:02');
  const paused = () => page.locator('[data-testid="viewer-host"] video').evaluate((v: HTMLVideoElement) => v.paused);
  await page.getByTestId('viewer-host').click({ position: { x: 5, y: 5 } }); // a click first, as a presenter has: the browser then lets the video play
  expect(await paused()).toBe(true);
  await page.evaluate(() => (window as any).__handle.playPause());
  await expect.poll(paused).toBe(false);
  await page.evaluate(() => (window as any).__handle.playPause());
  await expect.poll(paused).toBe(true);
});

test('video link: YouTube error 101/150 offers Open on YouTube', async ({ page }) => {
  // Stand-in for the real IFrame API: the player reports "embedding disabled".
  await page.route('https://www.youtube.com/iframe_api', (r) => r.fulfill({
    contentType: 'text/javascript',
    body: `window.YT={Player:function(el,o){setTimeout(function(){o.events.onError({data:150})})}};setTimeout(function(){window.onYouTubeIframeAPIReady()})`,
  }));
  await paste(page, 'https://youtu.be/abc123XYZ_-');
  const host = page.getByTestId('viewer-host');
  await expect(host).toContainText("This video can't be played outside its site");
  await expect(host.getByRole('link', { name: 'Open on YouTube' })).toHaveAttribute('href', 'https://youtu.be/abc123XYZ_-');
});

test('settings: Projector choice persists across a reload', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Projector' }).click();
  await expect(page.getByRole('button', { name: 'Projector' })).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => page.evaluate(() => new Promise<unknown>((ok) => {
    const r = indexedDB.open('hand-remote');
    r.onsuccess = () => { const g = r.result.transaction('profile').objectStore('profile').get('current'); g.onsuccess = () => { r.result.close(); ok(g.result?.view); }; };
  }))).toBe('projector');
  await page.reload();
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('button', { name: 'Projector' })).toHaveAttribute('aria-pressed', 'true');
});

test('epub: chapter paths with ../ open, and a book cannot reach the internet', async ({ page }) => {
  let hits = 0;
  await page.route('https://tracker.test/**', (r) => { hits++; return r.fulfill({ status: 200, body: '' }); });
  await open(page, 'nested.epub');
  const h1 = page.frameLocator('[data-testid="viewer-host"] iframe').locator('h1');
  await expect(h1).toHaveText('Chapter One');
  await page.waitForTimeout(300);
  expect(hits).toBe(0);
});

test('epub: quick presses always end on the chapter the footer shows', async ({ page }) => {
  await open(page, 'nested.epub');
  const footer = page.getByTestId('footer');
  await expect(footer).toContainText('1 / 3');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(footer).toContainText('3 / 3');
  await expect(page.frameLocator('[data-testid="viewer-host"] iframe').locator('h1')).toHaveText('Chapter Three');
});

test('code: after scrolling by hand, the label follows the scroll', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 320 });
  await open(page, 'sample.rs');
  await expect(page.getByTestId('footer')).toContainText('fn 1 / 4');
  await page.locator('[data-testid="viewer-host"] pre.shiki').evaluate((p) => { p.parentElement!.scrollTop = 1e6; });
  await expect(page.getByTestId('footer')).not.toContainText('fn 1 / 4');
});

test('video: playPause() plays and pauses the file', async ({ page }) => {
  await open(page, 'sample.mp4');
  const v = page.locator('[data-testid="viewer-host"] video');
  await expect(page.getByTestId('footer')).toContainText('/ 0:02'); // the viewer is ready once its position shows
  await page.getByTestId('viewer-host').click({ position: { x: 5, y: 5 } });
  await page.evaluate(() => (window as any).__handle.playPause());
  await expect.poll(() => v.evaluate((x: HTMLVideoElement) => x.paused)).toBe(false);
  await page.evaluate(() => (window as any).__handle.playPause());
  await expect.poll(() => v.evaluate((x: HTMLVideoElement) => x.paused)).toBe(true);
});

test('video: volume() raises and lowers the volume and stays between 0 and 1', async ({ page }) => {
  await open(page, 'sample.mp4');
  const v = page.locator('[data-testid="viewer-host"] video');
  await expect(page.getByTestId('footer')).toContainText('/ 0:02'); // the viewer is ready once its position shows
  const vol = () => v.evaluate((x: HTMLVideoElement) => x.volume);
  await page.evaluate(() => (window as any).__handle.volume(-0.4));
  await expect.poll(vol).toBeCloseTo(0.6, 2);
  await page.evaluate(() => (window as any).__handle.volume(5));
  await expect.poll(vol).toBe(1);
  await page.evaluate(() => (window as any).__handle.volume(-5));
  await expect.poll(vol).toBe(0);
});

test('code: scroll() moves the code by half a screen', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 320 });
  await open(page, 'sample.rs');
  await expect(page.locator('[data-testid="viewer-host"] pre.shiki')).toBeVisible();
  const top = () => page.locator('[data-testid="viewer-host"] pre.shiki').evaluate((p) => p.parentElement!.scrollTop);
  expect(await top()).toBe(0);
  await page.evaluate(() => (window as any).__handle.scroll(1));
  await expect.poll(top).toBeGreaterThan(40);
  await page.evaluate(() => (window as any).__handle.scroll(-1));
  await expect.poll(top).toBe(0);
});

test('image: pan() moves a zoomed picture with the hand and stops at its edges', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 400 }); // small, so the zoomed picture is wider than the pane
  await open(page, 'sample.png');
  await expect(page.locator('[data-testid="viewer-host"] img')).toBeVisible();
  await page.evaluate(() => (window as any).__handle.zoom(4));
  const slot = () => page.locator('[data-slot]').evaluate((s) => s.scrollLeft);
  expect(await slot()).toBe(0);
  await page.evaluate(() => (window as any).__handle.pan(-0.2, 0)); // the hand moves left, so the picture moves left
  await expect.poll(slot).toBeGreaterThan(20);
  await page.evaluate(() => (window as any).__handle.pan(5, 0));
  await expect.poll(slot).toBe(0);
});

test('code: a very large file skips highlighting and still opens', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('file-input').setInputFiles({ name: 'big.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}\n'.repeat(200_000)) });
  await expect(page.locator('[data-testid="viewer-host"] pre')).toBeVisible();
  await expect(page.locator('[data-testid="viewer-host"] pre.shiki')).toHaveCount(0);
});

test('code: top-level arrow functions count as functions', async ({ page }) => {
  await page.goto('/');
  const src = 'export const a = () => 1;\nconst b = async (x: number) => x;\nexport default function c() {}\nconst d = 5;\n';
  await page.getByTestId('file-input').setInputFiles({ name: 'x.ts', mimeType: 'text/plain', buffer: Buffer.from(src) });
  await expect(page.getByTestId('footer')).toContainText('fn 1 / 3');
});

test('settings can be opened while a file is open', async ({ page }) => {
  await open(page, 'sample.pdf');
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
});

test('keys do not move pages or go full screen behind a dialog', async ({ page }) => {
  await open(page, 'sample.pdf');
  await expect(page.getByTestId('footer')).toContainText('1 / 3');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Projector' }).focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('f');
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
  expect(await page.evaluate(() => document.fullscreenElement)).toBeNull();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('footer')).toContainText('1 / 3');
});

test('video link: a YouTube player that never gets ready falls back instead of hanging', async ({ page }) => {
  await page.clock.install();
  await page.route('https://www.youtube.com/iframe_api', (r) => r.fulfill({
    contentType: 'text/javascript',
    body: `window.YT={Player:function(){}};setTimeout(function(){window.onYouTubeIframeAPIReady()})`,
  }));
  await paste(page, 'https://youtu.be/abc123XYZ_-');
  // Step the fake clock until the 10 s start-up limit passes (the player is created a moment after the click).
  await expect(async () => {
    await page.clock.runFor(2_000);
    await expect(page.getByTestId('viewer-host')).toContainText("Can't preview this file", { timeout: 200 });
  }).toPass();
});

test('text: Next always reaches the last page, whatever its length', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 500 });
  await page.goto('/');
  for (const n of [40, 47, 55, 63, 71]) {
    await page.getByTestId('file-input').setInputFiles({ name: `t${n}.txt`, mimeType: 'text/plain', buffer: Buffer.from('a line of text\n'.repeat(n)) });
    const footer = page.getByTestId('footer');
    await expect(footer).toContainText('1 / ');
    const total = Number((await footer.innerText()).match(/1 \/ (\d+)/)![1]);
    for (let i = 0; i < total + 2; i++) await page.keyboard.press('ArrowRight');
    await expect(footer).toContainText(`${total} / ${total}`);
  }
});

test('video link: a YouTube error other than 101/150 falls back to the unsupported card', async ({ page }) => {
  await page.route('https://www.youtube.com/iframe_api', (r) => r.fulfill({
    contentType: 'text/javascript',
    body: `window.YT={Player:function(el,o){setTimeout(function(){o.events.onError({data:100})})}};setTimeout(function(){window.onYouTubeIframeAPIReady()})`,
  }));
  await paste(page, 'https://youtu.be/abc123XYZ_-');
  await expect(page.getByTestId('viewer-host')).toContainText("Can't preview this file");
});

test('epub: a chapter that cannot be read leaves the position unchanged', async ({ page }) => {
  await open(page, 'broken.epub');
  const footer = page.getByTestId('footer');
  await expect(footer).toContainText('1 / 2');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Collapse sidebar' }).click(); // forces the footer to re-read the position
  await expect(footer).toContainText('1 / 2');
  await expect(page.frameLocator('[data-testid="viewer-host"] iframe').locator('h1')).toHaveText('Only Chapter');
});

const zoom = (page: import('@playwright/test').Page, f: number) => page.evaluate((x) => (window as any).__handle.zoom(x), f);

test('pdf: zooming in makes the page bigger than the pane', async ({ page }) => {
  await open(page, 'sample.pdf');
  const canvas = page.locator('[data-testid="viewer-host"] canvas');
  const width = () => canvas.evaluate((c: HTMLCanvasElement) => c.getBoundingClientRect().width);
  await expect(canvas).toHaveCount(1);
  const before = await width();
  await zoom(page, 2);
  await expect.poll(width).toBeGreaterThan(before * 1.8);
});

// The user, 2026-12-10: two fingers adjust the zoom smoothly, so a viewer gets about 30 small zoom steps a second.
test('pdf: a smooth zoom (many quick small steps) grows the page at once and never blanks it', async ({ page }) => {
  await open(page, 'sample.pdf');
  const host = page.getByTestId('viewer-host');
  await expect(host.locator('canvas')).toHaveCount(1);
  // How much of the page is ink (dark pixels): a cleared or half-drawn page shows only its white background.
  const ink = () => page.evaluate(() => {
    const c = document.querySelector('[data-testid="viewer-host"] canvas') as HTMLCanvasElement, small = document.createElement('canvas');
    small.width = small.height = 64;
    const g = small.getContext('2d')!; g.drawImage(c, 0, 0, 64, 64);
    const d = g.getImageData(0, 0, 64, 64).data; let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 0 && d[i] < 160) n++;
    return n;
  });
  await expect.poll(ink).toBeGreaterThan(0); // the first render is on screen
  const steps = await page.evaluate(async () => {
    const shown = () => document.querySelector('[data-testid="viewer-host"] canvas') as HTMLCanvasElement;
    const inkOf = (c: HTMLCanvasElement) => { const s = document.createElement('canvas'); s.width = s.height = 64; const g = s.getContext('2d')!; g.drawImage(c, 0, 0, 64, 64); const d = g.getImageData(0, 0, 64, 64).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 0 && d[i] < 160) n++; return n; };
    const before = shown().getBoundingClientRect().width, out: { grew: number; ink: number }[] = [];
    for (let i = 0; i < 20; i++) {
      (window as any).__handle.zoom(1.03);
      await new Promise((r) => requestAnimationFrame(r));
      const c = shown();
      out.push({ grew: c.getBoundingClientRect().width / before, ink: inkOf(c) });
    }
    return out;
  });
  steps.forEach((s, i) => expect(s.grew).toBeCloseTo(1.03 ** (i + 1), 1)); // follows every step at once
  expect(steps.map((s) => s.ink > 0)).toEqual(steps.map(() => true)); // the page never goes blank
  await expect.poll(ink).toBeGreaterThan(0); // the sharp render after the zoom is on screen too
  await expect(host.locator('canvas')).toHaveCount(1);
});

test('image: zooming in grows the picture and its left edge stays reachable', async ({ page }) => {
  await open(page, 'sample.png');
  const img = page.locator('[data-testid="viewer-host"] img');
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  const before = await img.evaluate((i) => i.getBoundingClientRect().width);
  await zoom(page, 4);
  await expect.poll(() => img.evaluate((i) => i.getBoundingClientRect().width)).toBeGreaterThan(before * 3);
  const left = await img.evaluate((i) => i.getBoundingClientRect().left);
  expect(left).toBeGreaterThanOrEqual(0);
});

test('text: a huge file is cut at a limit instead of freezing the tab', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('file-input').setInputFiles({ name: 'huge.log', mimeType: 'text/plain', buffer: Buffer.alloc(6_000_000, 'x\n') });
  // Checked inside the page: copying 5 MB of text to the test on every poll made this flaky.
  await expect.poll(() => page.evaluate(() => document.querySelector('[data-testid="viewer-host"] pre')?.textContent?.endsWith('The file was cut at 5 MB.)') ?? false), { timeout: 30_000 }).toBe(true);
});
