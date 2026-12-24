import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests run the production SSR build against the real Begin API on an isolated,
 * freshly seeded local libSQL file database (tests/e2e/support/api-server.ts). Nothing here
 * talks to Turso cloud or any shared data. Ports differ from `pnpm dev` so both can run.
 */
const WEB_PORT = 4173;
const API_PORT = 8790;
const WEB = `http://localhost:${WEB_PORT}`;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: process.env.CI ? 2 : 4,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  use: { baseURL: WEB, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, grep: /@mobile/ },
  ],
  webServer: [
    {
      command: 'tsx tests/e2e/support/api-server.ts --seed',
      url: `http://localhost:${API_PORT}/api/v1/health`,
      env: { API_PORT: String(API_PORT), WEB_ORIGIN: WEB },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: 'react-router build && react-router-serve ./build/server/index.js',
      url: WEB,
      env: {
        PORT: String(WEB_PORT),
        API_URL: `http://localhost:${API_PORT}`,
        NODE_ENV: 'production',
      },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
