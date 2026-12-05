import { defineConfig, devices } from '@playwright/test';

// Silencia el aviso "SQLite is experimental" de Node en los workers.
process.env.NODE_NO_WARNINGS = '1';

const PORT = Number(process.env.PORT ?? 3000);
const isCI = !!process.env.CI;

export default defineConfig({
  testDir: './tests',
  // Paralelismo seguro: cada test crea su propio cliente, no hay datos compartidos.
  fullyParallel: true,
  forbidOnly: isCI, // Gate: si alguien deja un test.only, el CI falla.
  // Reintentos SOLO en CI. Un test que pasa al reintentar queda marcado como "flaky" en el reporte.
  retries: isCI ? 2 : 0,
  workers: isCI ? 4 : undefined,
  reporter: isCI
    ? [['list'], ['html', { open: 'never' }], ['junit', { outputFile: 'test-results/junit.xml' }], ['github']]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry', // evidencia para depurar flaky tests sin inflar el pipeline
    screenshot: 'only-on-failure',
    video: process.env.PW_VIDEO === 'off' ? 'off' : 'retain-on-failure',
    testIdAttribute: 'data-testid',
  },
  projects: [
    { name: 'api', testMatch: /api\/.*\.spec\.ts/ },
    { name: 'db', testMatch: /db\/.*\.spec\.ts/ },
    // Evals del asistente IA. En modo "claude" cada pregunta llama al modelo: más tiempo por test.
    { name: 'ai-evals', testMatch: /ai\/.*\.spec\.ts/, timeout: 5 * 60_000 },
    {
      name: 'ui-chromium',
      testMatch: /ui\/.*\.spec\.ts/,
      // PW_CHANNEL=chrome permite usar el Chrome instalado en la máquina en vez del navegador de Playwright.
      use: {
        ...devices['Desktop Chrome'],
        channel: process.env.PW_CHANNEL || undefined,
        // SLOWMO=800 frena cada acción 800 ms: útil para mostrar los tests en vivo (demo, entrevista).
        launchOptions: { slowMo: Number(process.env.SLOWMO ?? 0) },
      },
    },
  ],
  // Playwright levanta el banco demo antes de los tests, con una base de datos limpia.
  webServer: {
    command: 'npm run bank:test',
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: !isCI,
    timeout: 30_000,
  },
});
