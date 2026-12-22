import { defineConfig } from '@playwright/test';

const url = 'http://127.0.0.1:4200';

export default defineConfig({
  testDir: './tests',
  // One retry on CI; Playwright still reports a retried pass as flaky.
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'line' : 'list',
  use: {
    baseURL: url,
    trace: process.env.CI ? 'retain-on-failure' : 'off',
    locale: 'en-US',
    // Contrast checks must not catch a button halfway through a colour change.
    contextOptions: { reducedMotion: 'reduce' },
    storageState: {
      cookies: [],
      origins: [
        {
          origin: url,
          localStorage: [
            { name: 'nabs.browser-fixture-access', value: 'enabled' },
          ],
        },
      ],
    },
  },
  webServer: {
    command: 'npm start',
    url,
    reuseExistingServer: !process.env.CI,
  },
});
