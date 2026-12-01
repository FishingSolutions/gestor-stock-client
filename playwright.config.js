import { defineConfig, devices } from '@playwright/test'

// Pruebas funcionales opt-in: solo corren si se pasan credenciales QA por
// variables de entorno (ver .env.e2e.example). En CI sin credenciales se
// saltean y no afectan el pipeline.
const executablePath = process.env.PLAYWRIGHT_CHROME_PATH

export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: process.env.CI ? 'dot' : 'list',
  use: {
    baseURL:
      process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5199/gestor-stock-client',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    ...(executablePath ? { launchOptions: { executablePath } } : {}),
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
  ],
})
