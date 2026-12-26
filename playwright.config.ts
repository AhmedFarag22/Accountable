import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/servers.ts',
  fullyParallel: true,
  workers: 4,
  forbidOnly: !!process.env.CI,
  timeout: 45_000,
  expect: { timeout: 7_000 },
  // CI uploads the HTML report when a run fails.
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'app', testIgnore: 'speed.spec.ts' },
    // Last, and one at a time, so nothing else slows it down.
    { name: 'speed', testMatch: 'speed.spec.ts', dependencies: ['app'], fullyParallel: false },
  ],
})
