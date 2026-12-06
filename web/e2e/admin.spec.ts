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

const studentCategory = {
  id: 'c1', code: 'student', name: 'Tələbə', description: null, iconFileId: null, color: '#16B89B', sortOrder: 20, isActive: true, isOpen: false,
  privacyLevel: 'Public', isDeleted: false,
  verification: { requiresFin: true, minFiles: 1, maxFiles: 2, documentHint: null, subtypes: [], fields: [], validity: { type: 'None' } },
  limits: { perDay: 2, perMonth: 40, poolAccess: false, poolSpendPerDayQepik: 0 },
};

test('kateqoriyalar: sahə konstruktoru ilə yeni kateqoriya yaradılır', async ({ page }) => {
  let created: Record<string, unknown> | null = null;
  await login(page, admin, {
    'GET /api/v1/admin/categories': () => ({ status: 200, json: { items: created ? [studentCategory, created] : [studentCategory], total: 1 } }),
    'POST /api/v1/admin/categories': (body) => {
      created = { ...studentCategory, ...(body as object), id: 'c9', isDeleted: false };
      return { status: 201, json: created };
    },
  });
  await page.getByRole('link', { name: 'Kateqoriyalar' }).click();
  await expect(page.getByRole('row', { name: /Tələbə/ })).toBeVisible();
  await page.getByRole('link', { name: 'Yeni kateqoriya' }).click();
  await page.getByLabel('Ad', { exact: true }).fill('Könüllü');
  await page.getByLabel('Kod', { exact: true }).fill('volunteer');
  await page.getByRole('button', { name: 'Sahə əlavə et' }).click();
  await page.getByLabel('Etiket', { exact: true }).fill('Təşkilat');
  await page.getByLabel('Açar', { exact: true }).fill('organization');
  await page.getByLabel('Növ', { exact: true }).selectOption('Select');
  await page.getByLabel('Variantlar').fill('ASAN\nDOST');
  await page.getByRole('button', { name: 'Saxla' }).click();
  await expect(page).toHaveURL(/\/categories$/);
  await expect(page.getByRole('status').filter({ hasText: 'Saxlanıldı' })).toHaveText('Saxlanıldı: Könüllü');
  expect((created as unknown as { verification: { fields: unknown[] } }).verification.fields).toEqual([
    { key: 'organization', label: 'Təşkilat', type: 'Select', required: true, options: ['ASAN', 'DOST'] },
  ]);
});

test('təsdiqlər: növbədən sorğunu açıb təsdiqləyir', async ({ page }) => {
  const request = {
    id: 'v1', categoryId: 'c1', categoryCode: 'student', categoryName: 'Tələbə', subtype: null, fields: {}, fileCount: 1,
    status: 'Pending', rejectReason: null, validUntil: null, createdAt: '2026-12-01T08:00:00Z', reviewedAt: null,
  };
  const item = { request, userId: 'u9', userEmail: 'telebe@mail.az', fileIds: ['f1'], hasFin: true };
  await login(page, admin, {
    'GET /api/v1/admin/categories': () => ({ status: 200, json: { items: [studentCategory], total: 1 } }),
    'GET /api/v1/admin/categories/c1': () => ({ status: 200, json: studentCategory }),
    'GET /api/v1/admin/verifications': () => ({ status: 200, json: { items: [item], total: 1 } }),
    'GET /api/v1/admin/verifications/v1': () => ({ status: 200, json: item }),
    'POST /api/v1/admin/verifications/v1/approve': () => ({ status: 200, json: { ...request, status: 'Approved', reviewedAt: '2026-12-06T10:00:00Z' } }),
  });
  await page.getByRole('link', { name: 'Təsdiqlər' }).click();
  await page.getByRole('link', { name: 'Bax: telebe@mail.az' }).click();
  await page.getByRole('button', { name: 'Təsdiqlə' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Təsdiqlə' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Təsdiqləndi' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Müddəti saxla' })).toBeVisible();
});
