import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const executablePath = process.env.PW_CHROME || undefined;
const fake = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream']; // a test-pattern camera with no hands in it
// Real hand clips (recorded with a webcam, saved as .mjpeg) switch on the project that needs them.
const clipArgs = (name: string) => {
  const file = resolve('tests/fixtures/hands', `${name}.mjpeg`);
  return existsSync(file) ? [...fake, `--use-file-for-fake-video-capture=${file.replaceAll('\\', '/')}`] : null;
};
const withArgs = (args: string[]) => ({ launchOptions: { executablePath, args } });
const open = clipArgs('open-right-hand'), two = clipArgs('two-hands-spreading');

export default defineConfig({
  testDir: 'tests/e2e',
  use: { baseURL: 'http://localhost:4173', launchOptions: { executablePath } },
  projects: [
    { name: 'app', testIgnore: /hands?-|hands\.spec|gestures\.spec/ },
    { name: 'hands-camera', testMatch: /hands\.spec\.ts|gestures\.spec\.ts/, use: withArgs(fake) },
    { name: 'hands-no-camera', testMatch: /hands-denied\.spec\.ts/ },
    ...(open ? [{ name: 'hand-open', testMatch: /hand-open\.spec\.ts/, use: withArgs(open) }] : []),
    ...(two ? [{ name: 'hands-two', testMatch: /hands-two\.spec\.ts/, use: withArgs(two) }] : []),
  ],
  webServer: { command: 'node scripts/copy-mediapipe.mjs && npx vite build --mode e2e && npm run preview', port: 4173, reuseExistingServer: true },
});
