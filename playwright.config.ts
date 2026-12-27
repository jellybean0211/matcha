import { defineConfig } from '@playwright/test';

/** E2E_PORT lets several people run the suite at the same time. */
const port = Number(process.env.E2E_PORT ?? 4317);
const gpu = process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
export default defineConfig({
  testDir: './tests/e2e',
  outputDir: `test-results/${port}`,
  timeout: 60_000,
  workers: process.env.WORKERS ? Number(process.env.WORKERS) : 3,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${port}`,
    channel: 'chrome', headless: true, viewport: { width: 1440, height: 900 }, actionTimeout: 8000,
    launchOptions: { args: [...gpu, '--ignore-gpu-blocklist'] },
  },
  webServer: { command: 'npx vite', env: { PORT: String(port), FROZEN: '1' }, url: `http://localhost:${port}`, reuseExistingServer: false, timeout: 30_000 },
});
