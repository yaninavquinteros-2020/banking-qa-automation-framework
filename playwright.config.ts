import { defineConfig, devices } from '@playwright/test';

// Silences Node's "SQLite is experimental" warning in the workers.
process.env.NODE_NO_WARNINGS = '1';

const PORT = Number(process.env.PORT ?? 3000);
const isCI = !!process.env.CI;

export default defineConfig({
  testDir: './tests',
  // Safe parallelism: every test creates its own customer, so there is no shared data.
  fullyParallel: true,
  forbidOnly: isCI, // Gate: a forgotten test.only fails CI.
  // Retries ONLY in CI. A test that passes on retry is reported as "flaky", not hidden.
  retries: isCI ? 2 : 0,
  workers: isCI ? 4 : undefined,
  reporter: isCI
    ? [['list'], ['html', { open: 'never' }], ['junit', { outputFile: 'test-results/junit.xml' }], ['github']]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry', // evidence to debug flaky tests without bloating every run
    screenshot: 'only-on-failure',
    video: process.env.PW_VIDEO === 'off' ? 'off' : 'retain-on-failure',
    testIdAttribute: 'data-testid',
  },
  projects: [
    { name: 'api', testMatch: /api\/.*\.spec\.ts/ },
    { name: 'db', testMatch: /db\/.*\.spec\.ts/ },
    // AI assistant evals. In "claude" mode each question calls the model, so allow more time.
    { name: 'ai-evals', testMatch: /ai\/.*\.spec\.ts/, timeout: 5 * 60_000 },
    {
      name: 'ui-chromium',
      testMatch: /ui\/.*\.spec\.ts/,
      // PW_CHANNEL=chrome uses the locally installed Chrome instead of Playwright's bundled browser.
      use: {
        ...devices['Desktop Chrome'],
        channel: process.env.PW_CHANNEL || undefined,
        // SLOWMO=800 slows every action by 800 ms: useful for live demos.
        launchOptions: { slowMo: Number(process.env.SLOWMO ?? 0) },
      },
    },
  ],
  // Playwright starts the demo bank before the tests, with a clean database.
  webServer: {
    command: 'npm run bank:test',
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: !isCI,
    timeout: 30_000,
  },
});
