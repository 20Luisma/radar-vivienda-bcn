import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4181',
    trace: 'on-first-retry'
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] }
    }
  ],
  webServer: {
    command: 'OFFLINE_FIXTURES=true PORT=4181 HOST=127.0.0.1 node dist/interfaces/http/index.js',
    url: 'http://127.0.0.1:4181/api/health',
    reuseExistingServer: !process.env.CI,
    timeout: 60000
  }
});
