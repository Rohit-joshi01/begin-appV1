import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests run the production web build as a Cloudflare Worker in workerd (wrangler dev
 * on build/server/wrangler.json, the same output `wrangler deploy` uploads) against the real
 * Begin API on an isolated, freshly seeded local libSQL file database
 * (tests/e2e/support/api-server.ts). Nothing here talks to Turso cloud or any shared data.
 * Ports differ from `pnpm dev` so both can run.
 */
const WEB_PORT = 4173;
const API_PORT = 8790;
const WEB = `http://localhost:${WEB_PORT}`;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  // The web app runs in one local workerd process (wrangler dev). With 4 parallel browsers it
  // saturates on a laptop (static files took 4-7 s, multi-user tests timed out); with 2, p95
  // stays near 120 ms and the whole suite finishes sooner. CI already used 2.
  workers: 2,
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
      command: `react-router build && wrangler dev -c build/server/wrangler.json --port ${WEB_PORT} --var API_URL:http://localhost:${API_PORT}`,
      url: WEB,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
