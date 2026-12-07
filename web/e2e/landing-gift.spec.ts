import { expect, test, type Page, type Route } from '@playwright/test';

/** 21×21 saxta QR matrisi (server formatı: '1' tünd modul, kənar boşluq yoxdur). */
const QR = {
  version: 1,
  size: 21,
  rows: Array.from({ length: 21 }, (_, y) => Array.from({ length: 21 }, (_, x) => ((x + y) % 3 === 0 ? '1' : '0')).join('')),
};

const BUSINESS = { id: 'b1', name: 'Nar Kafe', slug: 'nar-kafe', address: 'Nizami küç. 10', latitude: 40.377, longitude: 49.847 };

function itemsGift(overrides: Record<string, unknown> = {}) {
  return {
    theme: 'Birthday',
    senderName: 'Leyla',
    recipientName: 'Anar',
    message: 'Ad günün mübarək, dostum!',
    kind: 'Items',
    scope: 'Business',
    items: [
      { catalogItemId: 'i1', title: 'Kapuçino', unitPriceQepik: 450, qty: 2, remainingQty: 1 },
      { catalogItemId: 'i2', title: 'Paxlava', unitPriceQepik: 300, qty: 1, remainingQty: 1 },
    ],
    amountQepik: 1200,
    remainingQepik: 750,
    status: 'PartiallyRedeemed',
    deliveredAt: '2026-12-01T08:00:00Z',
    expiresAt: '2027-01-30T08:00:00Z',
    isRedeemable: true,
    isClaimedToAccount: false,
    codes: { qrPayload: 'Zy5zYXh0YQ', qr: QR, shortCode: 'QN7K2P' },
    businesses: [BUSINESS],
    ...overrides,
  };
}

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

async function mockGift(page: Page, token: string, gift: unknown) {
  const opened: string[] = [];
  await page.route(`**/api/v1/public/gifts/${token}`, (route) => {
    opened.push(route.request().method());
    return json(route, gift);
  });
  // Xəritə iframe-i testdə xaricə getməsin.
  await page.route('https://www.openstreetmap.org/**', (route) => route.fulfill({ status: 200, body: '' }));
  return opened;
}

test('SSR: önizləmə temaya görə OG şəkli və göndərəni yazır, hədiyyəni açmır', async ({ request }) => {
  const html = await (await request.get('/g/demo-token')).text();
  expect(html).toContain('/og/gift-birthday.png');
  expect(html).toContain('Leyla sizə QONAQET hədiyyəsi göndərdi.');
  expect(html).toContain('noindex, nofollow');
  // Tam hədiyyə (alıcı adı, mesaj, kodlar) server HTML-ində yoxdur.
  expect(html).not.toContain('QN7K2P');

  const anon = await (await request.get('/g/anon-token')).text();
  expect(anon).toContain('/og/gift-love.png');
  expect(anon).toContain('Anonim dost');
});

test('SSR: naməlum token 404 qaytarır', async ({ request }) => {
  const response = await request.get('/g/yoxdur');
  expect(response.status()).toBe(404);
  expect(await response.text()).toContain('Hədiyyə tapılmadı');
});

test('hədiyyə kartı: göndərən, mesaj, məzmun, qalıq, QR, qısa kod, xəritə və müddət', async ({ page }) => {
  const opened = await mockGift(page, 'demo-token', itemsGift());
  await page.goto('/g/demo-token');

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sizə hədiyyə var');
  await expect(page.getByText('Ad günün mübarək, dostum!')).toBeVisible();
  await expect(page.locator('.from')).toContainText('Leyla');
  await expect(page.locator('.to')).toContainText('Anar');
  await expect(page.locator('.items li').first()).toContainText('Kapuçino');
  await expect(page.locator('.items li').first()).toContainText('1 / 2 qalıb');
  await expect(page.getByRole('img', { name: 'Hədiyyənin QR kodu' })).toBeVisible();
  await expect(page.locator('.short-code')).toHaveText('QN7K2P');
  await expect(page.getByText('30.01.2027')).toBeVisible();
  await expect(page.getByText('Nar Kafe')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Xəritədə aç' })).toHaveAttribute('href', /mlat=40\.37700/);
  await expect(page.locator('iframe.map')).toHaveAttribute('referrerpolicy', 'no-referrer');
  expect(opened).toEqual(['GET']);
});

test('şəbəkə vauçeri: məbləğ və qalıq göstərilir', async ({ page }) => {
  await mockGift(
    page,
    'demo-token',
    itemsGift({ kind: 'Voucher', scope: 'Network', items: [], amountQepik: 2000, remainingQepik: 1250, senderName: 'Anonim dost' }),
  );
  await page.goto('/g/demo-token');
  await expect(page.getByText('Şəbəkə vauçeri')).toBeVisible();
  await expect(page.locator('.remaining')).toContainText('12,50');
  await expect(page.locator('.from')).toContainText('Anonim dost');
});

test('istifadə olunmuş hədiyyədə kod yoxdur, izah var', async ({ page }) => {
  await mockGift(page, 'demo-token', itemsGift({ status: 'Redeemed', isRedeemable: false, codes: null }));
  await page.goto('/g/demo-token');
  await expect(page.getByText('Bu hədiyyə tam istifadə olunub')).toBeVisible();
  await expect(page.locator('.short-code')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Hesabıma əlavə et' })).toHaveCount(0);
});

test('"Hesabıma əlavə et": email OTP, claim və sessiyanın bağlanması', async ({ page }) => {
  await mockGift(page, 'demo-token', itemsGift());
  const calls: { url: string; auth?: string; body?: unknown }[] = [];
  const record = (route: Route) => {
    const req = route.request();
    calls.push({ url: new URL(req.url()).pathname, auth: req.headers()['authorization'], body: req.postDataJSON() as unknown });
  };
  await page.route('**/api/v1/auth/otp/send', (route) => {
    record(route);
    return route.fulfill({ status: 204 });
  });
  await page.route('**/api/v1/auth/otp/verify', (route) => {
    record(route);
    const body = route.request().postDataJSON() as { code: string };
    if (body.code !== '123456') return json(route, { status: 400, code: 'otp_invalid' }, 400);
    return json(route, {
      userId: 'u1',
      isNewUser: false,
      profileCompleted: true,
      tokens: { accessToken: 'acc', accessTokenExpiresAt: '2026-12-07T10:00:00Z', refreshToken: 'ref', refreshTokenExpiresAt: '2027-01-07T10:00:00Z' },
    });
  });
  await page.route('**/api/v1/public/gifts/demo-token/claim', (route) => {
    record(route);
    return json(route, { id: 'g1', gift: itemsGift({ isClaimedToAccount: true }) });
  });
  await page.route('**/api/v1/auth/logout', (route) => {
    record(route);
    return route.fulfill({ status: 204 });
  });

  await page.goto('/g/demo-token');
  await page.getByRole('button', { name: 'Hesabıma əlavə et' }).click();
  await page.getByLabel('Email').fill('yanlis');
  await page.getByRole('button', { name: 'Kod göndər' }).click();
  await expect(page.getByRole('alert')).toHaveText('Düzgün email daxil edin.');

  await page.getByLabel('Email').fill('Anar@Example.com');
  await page.getByRole('button', { name: 'Kod göndər' }).click();
  await page.getByLabel('Kod', { exact: true }).fill('000000');
  await page.getByRole('button', { name: 'Təsdiqlə' }).click();
  await expect(page.getByRole('alert')).toHaveText('Kod yanlışdır və ya vaxtı bitib.');

  await page.getByLabel('Kod', { exact: true }).fill('123456');
  await page.getByRole('button', { name: 'Təsdiqlə' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'hesabınıza əlavə olundu' })).toBeVisible();

  expect(calls.map((c) => c.url)).toEqual([
    '/api/v1/auth/otp/send',
    '/api/v1/auth/otp/verify',
    '/api/v1/auth/otp/verify',
    '/api/v1/public/gifts/demo-token/claim',
    '/api/v1/auth/logout',
  ]);
  expect(calls[0].body).toEqual({ email: 'anar@example.com' });
  expect(calls[3].auth).toBe('Bearer acc');
  expect(calls[4].body).toEqual({ refreshToken: 'ref' });
  // Sessiya saxlanılmır.
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
});
