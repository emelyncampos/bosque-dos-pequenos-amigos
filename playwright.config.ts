import { defineConfig, devices } from '@playwright/test';

const fakeCamera = {
  permissions: ['camera'],
  launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
};

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  timeout: 60_000,
  reporter: [['list']],
  use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:4173', locale: 'pt-BR' },
  projects: [
    { name: 'tv-1080', use: { viewport: { width: 1920, height: 1080 }, ...fakeCamera } },
    { name: 'notebook', use: { viewport: { width: 1280, height: 720 }, ...fakeCamera } },
  ],
  webServer: [
    { command: 'npm run build && npm run preview', url: 'http://localhost:4173', reuseExistingServer: !process.env.CI, timeout: 120_000 },
    { command: 'npm run ponte', port: 4174, reuseExistingServer: !process.env.CI, timeout: 120_000 },
  ],
});
