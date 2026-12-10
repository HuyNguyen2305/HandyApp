import { defineConfig } from '@playwright/test';

const executablePath = process.env.PW_CHROME || undefined;

export default defineConfig({
  testDir: 'tests/e2e',
  use: { baseURL: 'http://localhost:4173', launchOptions: { executablePath } },
  webServer: { command: 'node scripts/copy-mediapipe.mjs && npx vite build --mode e2e && npm run preview', port: 4173, reuseExistingServer: true },
});
