import { defineConfig, devices } from '@playwright/test';

/**
 * BASE_URL points the suite at a running storefront.
 * - Locally (unset): Playwright starts the mock store itself via `webServer`.
 * - In Docker Compose / CI: BASE_URL=http://store:3000 and the store runs in its own container.
 */
const externalBaseUrl = process.env.BASE_URL;
const baseURL = externalBaseUrl ?? 'http://localhost:3000';
const isCI = !!process.env.CI;

export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 4 : undefined,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['json', { outputFile: 'test-results/results.json' }],
    ...(isCI ? ([['github']] as const) : []),
  ],
  use: {
    baseURL,
    testIdAttribute: 'data-testid',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    // Pure logic tests don't need a browser matrix.
    { name: 'unit', testMatch: /unit\/.*\.spec\.ts/ },
    { name: 'chromium', testIgnore: /unit\//, use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', testIgnore: /unit\//, use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', testIgnore: /unit\//, use: { ...devices['Desktop Safari'] } },
    { name: 'mobile-chrome', testIgnore: /unit\//, testMatch: /search\.spec\.ts/, use: { ...devices['Pixel 7'] } },
  ],
  webServer: externalBaseUrl
    ? undefined
    : {
        command: 'node mock-store/server.mjs',
        url: `${baseURL}/health`,
        reuseExistingServer: !isCI,
        timeout: 30_000,
      },
});
