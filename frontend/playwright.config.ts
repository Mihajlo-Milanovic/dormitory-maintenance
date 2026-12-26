import { defineConfig, devices } from '@playwright/test';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const envFile = resolve(__dirname, '../.env');
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

const API_PORT = '3001';
const APP_URL = 'http://localhost:4201';

export default defineConfig({
  testDir: 'e2e',
  // All tests use the same database and server.
  workers: 1,
  forbidOnly: !!process.env['CI'],
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: APP_URL, trace: 'retain-on-failure', locale: 'en-GB' },
  projects: [
    {
      name: 'phone',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: [
    {
      command: 'node dist/main.js',
      cwd: resolve(__dirname, '../backend'),
      url: `http://localhost:${API_PORT}/api/health`,
      env: {
        NODE_ENV: 'test',
        PORT: API_PORT,
        APP_URL,
        DATABASE_URL: process.env['DATABASE_URL_E2E'] ?? '',
      },
      reuseExistingServer: false,
    },
    {
      command: 'npx ng serve',
      cwd: __dirname,
      url: APP_URL,
      env: { API_PORT, PORT: '4201' },
      reuseExistingServer: false,
    },
  ],
});
