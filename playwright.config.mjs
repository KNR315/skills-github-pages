// End-to-end checks for the NeuroKare page. Serves the repository root over
// plain HTTP so ../neuroKare/ and ../spin-diesel-recovery/ resolve as on Pages.
// Override the port with E2E_PORT if 8791 is taken.
import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.E2E_PORT || 8791);

export default defineConfig({
  testDir: './neuroKare/tests',
  testMatch: /.*\.spec\.mjs$/,
  timeout: 30_000,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    ...devices['Desktop Chrome'],
    timezoneId: 'America/Chicago',
    trace: 'retain-on-failure'
  },
  webServer: {
    command: `python3 -m http.server ${port} --bind 127.0.0.1`,
    url: `http://127.0.0.1:${port}/neuroKare/`,
    reuseExistingServer: false,
    timeout: 15_000
  }
});
