import { expect, test, type Page } from '@playwright/test';

const inMinutes = (m: number) => new Date(Date.now() + m * 60_000).toISOString();
const tokens = (access: string, minutes = 15) => ({
  accessToken: access,
  accessTokenExpiresAt: inMinutes(minutes),
  refreshToken: `refresh-${access}`,
  refreshTokenExpiresAt: inMinutes(60 * 24 * 30),
});
const admin = { id: 'u-1', email: 'admin@example.az', firstName: 'Aysel', roles: ['Admin'], profileCompleted: true };
const corporate = { id: 'u-2', email: 'hr@example.az', firstName: 'Nərmin', roles: ['CorporateUser'], profileCompleted: true };

type Handler = (body: unknown, url: URL) => { status: number; json?: unknown; body?: string; contentType?: string };

/** Backend-i saxtalaşdırır: yalnız portalın bu testdə çağırdığı endpoint-lər. */
export async function mockApi(page: Page, handlers: Record<string, Handler>) {
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const handler = handlers[`${route.request().method()} ${url.pathname}`];
    if (!handler) return route.fulfill({ status: 404, json: { code: 'not_mocked' } });
    const result = handler(route.request().postDataJSON(), url);
    if (result.body !== undefined) return route.fulfill({ status: result.status, body: result.body, contentType: result.contentType });
    return result.json === undefined ? route.fulfill({ status: result.status }) : route.fulfill({ status: result.status, json: result.json });
  });
}

/** Email + OTP girişi (saxta backend ilə). */
export async function login(page: Page, user: typeof admin, handlers: Record<string, Handler> = {}) {
  await mockApi(page, {
    'POST /api/v1/auth/otp/send': () => ({ status: 204 }),
    'POST /api/v1/auth/otp/verify': () => ({
      status: 200,
      json: { userId: user.id, isNewUser: false, profileCompleted: true, tokens: tokens('a1') },
    }),
    'GET /api/v1/me': () => ({ status: 200, json: user }),
    ...handlers,
  });
  await page.goto('/');
  await page.getByLabel('Email').fill(user.email);
  await page.getByRole('button', { name: 'Kod göndər' }).click();
  await page.getByLabel('Kod').fill('123456');
  await page.getByRole('button', { name: 'Təsdiqlə' }).click();
}

test('admin açılır: sessiya yoxdursa login', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Daxil ol');
  await expect(page.locator('html')).toHaveAttribute('lang', 'az');
  expect(errors).toEqual([]);
});

test('admin design token-lərini yükləyir', async ({ page }) => {
  await page.goto('/login');
  const nar = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--qn-color-brand-nar').trim(),
  );
  expect(nar).not.toBe('');
});

test('email + OTP ilə giriş: admin idarəetmə naviqasiyasını görür', async ({ page }) => {
  await login(page, admin);
  const nav = page.getByRole('navigation', { name: 'Portal bölmələri' });
  await expect(nav).toContainText('Kateqoriyalar');
  await expect(nav).toContainText('Fon işləri');
  await expect(nav).not.toContainText('Hədiyyə sifarişləri');
});

test('korporativ istifadəçi yalnız şirkət bölmələrini görür və admin bölməsi bağlıdır', async ({ page }) => {
  await login(page, corporate);
  await expect(page).toHaveURL(/\/gift-orders/);
  const nav = page.getByRole('navigation', { name: 'Portal bölmələri' });
  await expect(nav.getByRole('link')).toHaveText(['Hədiyyə sifarişləri', 'CSR kampaniyaları']);
  await page.goto('/categories');
  await expect(page).toHaveURL(/\/forbidden$/);
});

test('bitmiş token yenilənir; refresh uğursuzdursa login-ə qaytarır', async ({ page }) => {
  await mockApi(page, { 'POST /api/v1/auth/refresh': () => ({ status: 401, json: { code: 'refresh_invalid' } }) });
  await page.addInitScript(
    ([key, value]) => localStorage.setItem(key, value),
    ['qn.admin.session', JSON.stringify(tokens('old', -5))] as const,
  );
  await page.goto('/users');
  await expect(page).toHaveURL(/\/login\?returnUrl=%2Fusers$/);
});
