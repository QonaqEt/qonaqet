import { defineConfig, devices } from '@playwright/test';

// Smoke testlər üç app-ın production build-i üzərində işləyir (CI əvvəlcə `ng build` edir).
// Lokal: PW_CHROMIUM_PATH ilə hazır Chromium göstərilə bilər.
const apps = [
  { name: 'business-portal', port: 4301 },
  { name: 'admin', port: 4302 },
  { name: 'landing', port: 4303 },
];

/** App Links / Universal Links e2e-si üçün saxta dəyərlər (real imza və Team ID mühitdən gəlir). */
const E2E_APP_LINKS = [
  'APP_LINKS_ANDROID_PACKAGE=az.qonaqet.app.dev',
  `APP_LINKS_ANDROID_SHA256=${Array.from({ length: 32 }, () => 'AB').join(':')}`,
  'APP_LINKS_APPLE_TEAM_ID=TESTTEAM01',
  'APP_LINKS_APPLE_BUNDLE_ID=az.qonaqet.app.dev',
].join(' ');

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { trace: 'off' },
  projects: apps.map((app) => ({
    name: app.name,
    testMatch: `${app.name}*.spec.ts`,
    use: {
      ...devices['Desktop Chrome'],
      baseURL: `http://127.0.0.1:${app.port}`,
      launchOptions: process.env['PW_CHROMIUM_PATH'] ? { executablePath: process.env['PW_CHROMIUM_PATH'] } : {},
    },
  })),
  webServer: apps.map((app) => ({
    // landing SSR serveri ilə işləyir (backend əvəzinə saxta API: tools/e2e/landing-api.mjs); portallar statik.
    command:
      app.name === 'landing'
        ? `node tools/e2e/landing-api.mjs 4399 & PORT=${app.port} API_BASE_URL=http://127.0.0.1:4399 ${E2E_APP_LINKS} node dist/landing/server/server.mjs`
        : `node tools/e2e/static-server.mjs ${app.name} ${app.port}`,
    url: `http://127.0.0.1:${app.port}`,
    reuseExistingServer: !process.env['CI'],
  })),
});
