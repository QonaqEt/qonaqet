import { expect, test, type Page } from '@playwright/test';

const KEY = 'qn.business-portal.session';
const inMinutes = (m: number) => new Date(Date.now() + m * 60_000).toISOString();
const tokens = (access: string, minutes = 15) => ({
  accessToken: access,
  accessTokenExpiresAt: inMinutes(minutes),
  refreshToken: `refresh-${access}`,
  refreshTokenExpiresAt: inMinutes(60 * 24 * 30),
});
const staff = { id: 'u-1', email: 'isci@example.az', firstName: 'Elvin', roles: ['BusinessStaff'], profileCompleted: true };

/** Backend-i saxtalaşdırır: yalnız portalın bu testdə çağırdığı endpoint-lər. */
async function mockApi(page: Page, handlers: Record<string, (body: unknown) => { status: number; json?: unknown }>) {
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    const handler = handlers[`${route.request().method()} ${path}`];
    if (!handler) return route.fulfill({ status: 404, json: { code: 'not_mocked' } });
    const result = handler(route.request().postDataJSON());
    return result.json === undefined ? route.fulfill({ status: result.status }) : route.fulfill(result);
  });
}

test('business-portal açılır: sessiya yoxdursa login', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Daxil ol');
  await expect(page.locator('html')).toHaveAttribute('lang', 'az');
  expect(errors).toEqual([]);
});

test('business-portal design token-lərini yükləyir', async ({ page }) => {
  await page.goto('/login');
  const nar = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--qn-color-brand-nar').trim(),
  );
  expect(nar).not.toBe('');
});

test('email + OTP ilə giriş: işçi təhvil ekranına düşür', async ({ page }) => {
  await mockApi(page, {
    'POST /api/v1/auth/otp/send': () => ({ status: 204 }),
    'POST /api/v1/auth/otp/verify': () => ({
      status: 200,
      json: { userId: 'u-1', isNewUser: false, profileCompleted: true, tokens: tokens('a1') },
    }),
    'GET /api/v1/me': () => ({ status: 200, json: staff }),
  });

  await page.goto('/');
  await page.getByLabel('Email').fill('isci@example.az');
  await page.getByRole('button', { name: 'Kod göndər' }).click();
  await page.getByLabel('Kod').fill('123456');
  await page.getByRole('button', { name: 'Təsdiqlə' }).click();

  await expect(page).toHaveURL(/\/redeem$/);
  await expect(page.getByRole('navigation')).toContainText('Kod yoxla / Təhvil ver');
  await expect(page.getByRole('navigation')).not.toContainText('İnteqrasiyalar');
  await expect(page.locator('main h1')).toHaveText('Kod yoxla / Təhvil ver');
});

test('bitmiş token yenilənir; refresh uğursuzdursa login-ə qaytarır', async ({ page }) => {
  let refreshes = 0;
  await mockApi(page, {
    'POST /api/v1/auth/refresh': () => {
      refreshes++;
      return { status: 401, json: { code: 'refresh_invalid' } };
    },
  });
  await page.addInitScript(
    ([key, value]) => localStorage.setItem(key, value),
    [KEY, JSON.stringify(tokens('old', -5))] as const,
  );

  await page.goto('/catalog');
  await expect(page).toHaveURL(/\/login\?returnUrl=%2Fcatalog$/);
  expect(refreshes).toBe(1);
});
