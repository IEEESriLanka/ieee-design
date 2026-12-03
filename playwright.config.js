import { defineConfig, devices } from '@playwright/test';

const PORT = 5179;
const ORIGIN = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: 'tests/browser',
  reporter: 'list',
  use: { baseURL: ORIGIN },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  // Vite dev at the repository root, so /studio, /engine and /tests/fixtures are all served.
  webServer: {
    command: `npx vite --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `${ORIGIN}/@vite/client`,
    reuseExistingServer: !process.env.CI,
  },
});
