import { defineConfig, devices } from '@playwright/test';

// Always use an isolated, in-memory board for tests that publish messages.
const port = 4182;
process.env.TEST_STAFF_CODE ??= crypto.randomUUID();
export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  timeout: 60_000,
  workers: 2,
  use: {
    ...devices['Desktop Chrome'],
    ...(process.env.PLAYWRIGHT_BROWSER_CHANNEL ? { channel: process.env.PLAYWRIGHT_BROWSER_CHANNEL } : {}),
    baseURL: 'http://127.0.0.1:' + port,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node --experimental-strip-types scripts/preview.mjs',
    env: { PORT: String(port), LUGARI_TEST_DB: 'memory', COMMUNITY_STAFF_KEY: process.env.TEST_STAFF_CODE },
    url: 'http://127.0.0.1:' + port,
    timeout: 30_000,
    reuseExistingServer: false,
  },
});
