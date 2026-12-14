import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './staging',
  testMatch: /vue-order-status\.spec\.ts$/,
  forbidOnly: true,
  workers: 1,
  retries: 0,
  timeout: 45_000,
  reporter: 'list',
  globalSetup: './staging/global-setup.ts',
  // The fixture carries order lookup inputs. Keep network/debug artifacts off.
  use: { trace: 'off', screenshot: 'off', video: 'off' },
});
