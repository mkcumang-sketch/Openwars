import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 45_000,
  expect: { timeout: 8_000 },
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: 'https://127.0.0.1:5175',
    ignoreHTTPSErrors: true,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    trace: 'retain-on-failure',
    launchOptions: {
      executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      args: [
        '--use-fake-device-for-media-stream',
        '--use-fake-ui-for-media-stream',
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-webgl',
        '--ignore-gpu-blocklist',
      ],
    },
  },
  webServer: [
    {
      command: 'npm run dev:server',
      port: 4010,
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        PORT: '4010',
        ALLOWED_ORIGINS: 'https://127.0.0.1:5175,https://localhost:5175',
      },
    },
    {
      command: 'npx vite --port 5175 --host 0.0.0.0',
      cwd: 'apps/web',
      url: 'https://127.0.0.1:5175',
      ignoreHTTPSErrors: true,
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        VITE_PORT: '5175',
        VITE_API_PROXY_TARGET: 'http://127.0.0.1:4010',
      },
    },
  ],
});
