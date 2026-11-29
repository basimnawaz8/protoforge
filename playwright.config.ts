import { defineConfig, devices } from '@playwright/test'

// E2E tests. By default they run against a local production build with the
// Gemini endpoint MOCKED (deterministic fixtures, no network, no API key).
// Set LIVE_BASE_URL to also run tests/e2e/live.spec.ts against a deployed
// site, which checks real images, fonts and live generation.
const chromiumPath = process.env.PW_CHROMIUM_PATH

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  fullyParallel: true,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL: process.env.LIVE_BASE_URL || 'http://localhost:4173',
    trace: 'off',
    screenshot: 'only-on-failure',
    launchOptions: chromiumPath ? { executablePath: chromiumPath } : {},
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1600, height: 1000 } } }],
  webServer: process.env.LIVE_BASE_URL
    ? undefined
    : { command: 'npm run build && npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: true, timeout: 180_000 },
})
