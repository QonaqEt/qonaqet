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

test('işçi kodu skanerlə oxudur, məhsul seçib təhvil verir, qəbzi görür və təhvili geri alır', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const base = '/api/v1/business/b1';
  const gift = {
    kind: 'Gift',
    id: 'g-1',
    title: 'Hədiyyə',
    status: 'Opened',
    amountQepik: null,
    label: 'Hədiyyə',
    expiresAt: inMinutes(60 * 24),
    canRedeem: true,
    redeemedAt: null,
    gift: {
      kind: 'Items',
      scope: 'Business',
      remainingQepik: 1100,
      items: [
        { catalogItemId: 'i-tea', title: 'Çay', unitPriceQepik: 300, remainingQty: 2 },
        { catalogItemId: 'i-cake', title: 'Paxlava', unitPriceQepik: 500, remainingQty: 1 },
      ],
    },
  };
  const item = { id: 'r-1', source: 'Gift', title: '1 × Çay', valueQepik: 300, isReversal: false, byMe: true, at: new Date().toISOString() };
  let redeemed = false;
  let reversed = false;
  let redeemBody: unknown;
  await mockApi(page, {
    'GET /api/v1/me': () => ({ status: 200, json: staff }),
    'GET /api/v1/business/mine': () => ({
      status: 200,
      json: { businesses: [{ businessId: 'b1', name: 'Çayxana', slug: 'cayxana', type: 'Cafe', status: 'Active', role: 'Staff' }], applications: [] },
    }),
    [`GET ${base}/redemptions`]: () => {
      const items = reversed ? [{ ...item, id: 'r-2', valueQepik: -300, isReversal: true, reversesId: 'r-1' }, item] : redeemed ? [item] : [];
      return { status: 200, json: { date: '2026-12-06', count: reversed ? 0 : items.length, valueQepik: 0, totals: [], items, truncated: false } };
    },
    [`POST ${base}/redeem/preview`]: () => ({ status: 200, json: gift }),
    [`POST ${base}/redeem`]: (body) => {
      redeemBody = body;
      redeemed = true;
      return { status: 200, json: { ...gift, redemptionId: 'r-1', redeemedAt: new Date().toISOString(), gift: { ...gift.gift, redeemedNowQepik: 300 } } };
    },
    [`POST ${base}/redemptions/r-1/reverse`]: () => {
      reversed = true;
      return { status: 200, json: { redemptionId: 'r-1', reversalId: 'r-2', redemption: gift } };
    },
  });
  await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [KEY, JSON.stringify(tokens('a1'))] as const);

  await page.goto('/redeem');
  await expect(page.getByText('Bu gün hələ təhvil yoxdur.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Kod' })).toBeFocused();

  // USB skaner klaviatura kimi yazıb Enter basır.
  await page.keyboard.type('QN-7Q2K');
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Çay')).toBeFocused();
  await page.getByLabel('Çay').fill('1');
  await page.getByLabel('Paxlava').fill('0');
  await page.getByRole('button', { name: /Təhvil ver/ }).click();

  await expect(page.getByRole('heading', { name: 'Təhvil verildi ✓' })).toBeVisible();
  expect(redeemBody).toEqual({ code: 'QN-7Q2K', lines: [{ catalogItemId: 'i-tea', qty: 1 }], amountQepik: null });
  await expect(page.getByRole('button', { name: 'Çap et' })).toBeVisible();

  await page.getByRole('row', { name: /1 × Çay/ }).getByRole('button', { name: 'Geri al' }).click();
  const dialog = page.getByRole('alertdialog', { name: 'Təhvili geri al?' });
  await dialog.getByRole('button', { name: 'Geri al' }).click();
  await expect(page.getByText('Geri alındı: 1 × Çay')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Geri al' })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('sahib paneldə göstəriciləri və qrafiki, satışlarda cədvəli görür və CSV yükləyir', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const owner = { ...staff, roles: ['BusinessOwner'] };
  const dayList = (from: string, to: string) => {
    const days = [];
    for (let d = new Date(`${from}T00:00:00Z`); d.toISOString().slice(0, 10) <= to; d.setUTCDate(d.getUTCDate() + 1)) {
      const date = d.toISOString().slice(0, 10);
      const n = d.getUTCDate() % 4;
      days.push({ date, giftsSoldCount: n % 2, giftsSoldQepik: (n % 2) * 2500, redemptionCount: n, redeemedQepik: n * 700, commissionQepik: n * 49, bySource: [] });
    }
    return days;
  };
  await mockApi(page, {
    'GET /api/v1/me': () => ({ status: 200, json: owner }),
    'GET /api/v1/business/mine': () => ({
      status: 200,
      json: { businesses: [{ businessId: 'b1', name: 'Çayxana', slug: 'cayxana', type: 'Cafe', status: 'Active', role: 'Owner' }], applications: [] },
    }),
  });
  await page.route('**/api/v1/business/b1/report?**', (route) => {
    const url = new URL(route.request().url());
    const days = dayList(url.searchParams.get('from')!, url.searchParams.get('to')!);
    const sum = (k: 'giftsSoldCount' | 'giftsSoldQepik' | 'redemptionCount' | 'redeemedQepik' | 'commissionQepik') => days.reduce((s, d) => s + d[k], 0);
    return route.fulfill({
      json: {
        from: url.searchParams.get('from'), to: url.searchParams.get('to'),
        giftsSoldCount: sum('giftsSoldCount'), giftsSoldQepik: sum('giftsSoldQepik'),
        redemptionCount: sum('redemptionCount'), redeemedQepik: sum('redeemedQepik'),
        bySource: [{ source: 'Gift', count: sum('redemptionCount'), valueQepik: sum('redeemedQepik') }],
        creditedQepik: sum('redeemedQepik'), commissionQepik: sum('commissionQepik'), balanceQepik: 123_45, days, truncated: false,
      },
    });
  });
  await page.route('**/api/v1/business/b1/export.csv?**', (route) =>
    route.fulfill({ status: 200, contentType: 'text/csv', body: '﻿Tarix,Təhvil (say)\r\n' }),
  );
  await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [KEY, JSON.stringify(tokens('a1'))] as const);

  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { level: 2, name: 'Bu ay' })).toBeVisible();
  await expect(page.getByText('123,45 ₼')).toBeVisible();
  await expect(page.getByRole('img', { name: /Son 30 gündə günlük təhvil dəyəri/ }).locator('svg')).toBeVisible();

  await page.getByRole('link', { name: 'Satışlar və təhvillər' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Satışlar və təhvillər' })).toBeVisible();
  await expect(page.getByRole('row', { name: /Hədiyyə/ })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'CSV yüklə' }).click();
  expect((await download).suggestedFilename()).toMatch(/^qonaqet-hesabat-\d{4}-\d{2}-\d{2}-\d{4}-\d{2}-\d{2}\.csv$/);
  expect(errors).toEqual([]);
});

test('işçi askıya məhsul əlavə edir; sahib kataloqa məhsul əlavə edir', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  let role = 'Staff';
  const catalog = [{ id: 'i1', businessId: 'b1', title: 'Çay', priceQepik: 300, group: 'İsti içkilər', isActive: true, isGiftable: true }];
  const offers: unknown[] = [];
  let suspendedBody: unknown;
  let catalogBody: unknown;
  await mockApi(page, {
    'GET /api/v1/me': () => ({ status: 200, json: { ...staff, roles: [role === 'Owner' ? 'BusinessOwner' : 'BusinessStaff'] } }),
    'GET /api/v1/business/mine': () => ({
      status: 200,
      json: { businesses: [{ businessId: 'b1', name: 'Çayxana', slug: 'cayxana', type: 'Cafe', status: 'Active', role }], applications: [] },
    }),
    'GET /api/v1/business/b1/offers': () => ({ status: 200, json: offers }),
    'GET /api/v1/business/b1/catalog': () => ({ status: 200, json: catalog }),
    'GET /api/v1/categories': () => ({
      status: 200,
      json: [{ id: 'c1', code: 'c1', name: 'Hamı', sortOrder: 0, privacyLevel: 'Public', isActive: true, isDeleted: false }],
    }),
    'POST /api/v1/business/b1/offers/suspended': (body) => {
      suspendedBody = body;
      const created = { id: 'o1', businessId: 'b1', type: 'Suspended', title: 'Çay', categoryId: 'c1', categoryLabel: 'Hamı', donorDisplay: 'Anonymous', isActive: true, dailyQuota: 0, availableToday: 0, totalQuantity: 2, remaining: 2, createdAt: new Date().toISOString() };
      offers.push(created);
      return { status: 201, json: created };
    },
    'POST /api/v1/business/b1/catalog': (body) => {
      catalogBody = body;
      return { status: 201, json: { id: 'i2', businessId: 'b1', ...(body as object) } };
    },
  });
  await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [KEY, JSON.stringify(tokens('a1'))] as const);

  await page.goto('/offers');
  await page.getByLabel('Məhsul').selectOption({ label: 'Çay' });
  await page.getByRole('button', { name: 'Artır' }).click();
  await page.getByRole('button', { name: 'Askıya əlavə et: 2 × Çay' }).click();
  await expect(page.getByText('Askıya əlavə olundu: 2 × Çay')).toBeVisible();
  expect(suspendedBody).toEqual({ categoryId: 'c1', title: 'Çay', catalogItemId: 'i1', quantity: 2, donorDisplay: 'Anonymous', donorName: null });
  await expect(page.getByRole('button', { name: 'Gündəlik təklif yarat' })).toHaveCount(0);

  role = 'Owner';
  await page.goto('/catalog');
  await expect(page.getByRole('heading', { level: 2, name: 'İsti içkilər' })).toBeVisible();
  await page.getByRole('button', { name: 'Məhsul əlavə et' }).click();
  await page.getByLabel('Ad', { exact: true }).fill('Paxlava');
  await page.getByLabel('Qiymət (AZN)').fill('4,50');
  await page.getByLabel('Qrup').fill('Şirniyyat');
  await page.getByRole('button', { name: 'Yadda saxla' }).click();
  await expect(page.getByText('Əlavə olundu: Paxlava')).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Şirniyyat' })).toBeVisible();
  expect(catalogBody).toMatchObject({ title: 'Paxlava', priceQepik: 450, group: 'Şirniyyat', isGiftable: true });
  expect(errors).toEqual([]);
});

test('sahib balansı və ödənişləri görür, işçi dəvət edib çıxarır, parametrləri dəyişir', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const owner = { userId: 'u1', email: 'sahib@mail.az', firstName: 'Leyla', lastName: null, role: 'Owner', addedAt: '2026-11-01T08:00:00Z' };
  const members: unknown[] = [owner];
  let settingsBody: unknown;
  let removed = false;
  const business = {
    id: 'b1', name: 'Çayxana', slug: 'cayxana', type: 'Cafe', address: 'Bakı', latitude: 40.4, longitude: 49.8, phone: '+994', email: 'b@mail.az',
    workingHours: [], acceptsPool: false, acceptsNetworkVouchers: false, voucherMinQepik: 500, voucherMaxQepik: 10000, status: 'Active',
    ownerUserId: 'u1', createdAt: '2026-11-01T08:00:00Z', isDeleted: false, isSandbox: false,
  };
  await mockApi(page, {
    'GET /api/v1/me': () => ({ status: 200, json: { ...staff, roles: ['BusinessOwner'] } }),
    'GET /api/v1/business/mine': () => ({
      status: 200,
      json: { businesses: [{ businessId: 'b1', name: 'Çayxana', slug: 'cayxana', type: 'Cafe', status: 'Active', role: 'Owner' }], applications: [] },
    }),
    'GET /api/v1/business/b1/ledger': () => ({
      status: 200,
      json: {
        balanceQepik: 4300,
        total: 2,
        items: [
          { id: 'e1', type: 'RedemptionCredit', amountQepik: 10000, refType: 'GiftRedemption', refId: 'r1', createdAt: '2026-12-05T10:00:00Z' },
          { id: 'e2', type: 'Payout', amountQepik: -5000, refType: 'Payout', refId: 'p1', createdAt: '2026-12-05T12:00:00Z' },
        ],
      },
    }),
    'GET /api/v1/business/b1/payouts': () => ({
      status: 200,
      json: { items: [{ id: 'p1', businessId: 'b1', amountQepik: 5000, bankReference: 'TRX-778', createdAt: '2026-12-05T12:00:00Z' }], total: 1 },
    }),
    'GET /api/v1/business/b1/staff': () => ({ status: 200, json: members }),
    'POST /api/v1/business/b1/staff': (body) => {
      const created = { userId: 'u2', email: (body as { email: string }).email, firstName: 'Kamran', lastName: null, role: 'Staff', addedAt: new Date().toISOString() };
      members.push(created);
      return { status: 201, json: created };
    },
    'DELETE /api/v1/business/b1/staff/u2': () => {
      removed = true;
      return { status: 204 };
    },
    'GET /api/v1/business/b1': () => ({ status: 200, json: business }),
    'PATCH /api/v1/business/b1/settings': (body) => {
      settingsBody = body;
      return { status: 200, json: { ...business, ...(body as object) } };
    },
  });
  await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [KEY, JSON.stringify(tokens('a1'))] as const);

  await page.goto('/ledger');
  await expect(page.getByText('43,00 ₼')).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Ödəniş (bank köçürməsi)' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'TRX-778' })).toBeVisible();

  await page.goto('/staff');
  await page.getByLabel('Email').fill('kamran@mail.az');
  await page.getByRole('button', { name: 'Dəvət et' }).click();
  await expect(page.getByText('Əlavə olundu: kamran@mail.az')).toBeVisible();
  await page.getByRole('button', { name: 'Çıxar: kamran@mail.az' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Çıxar' }).click();
  await expect(page.getByText('Çıxarıldı: kamran@mail.az')).toBeVisible();
  expect(removed).toBe(true);

  await page.goto('/settings');
  await page.getByLabel('Şəbəkə vauçerləri').check();
  await page.getByLabel('Maksimum (AZN)').fill('200');
  await page.getByRole('button', { name: 'Yadda saxla' }).click();
  await expect(page.getByText('Parametrlər yadda saxlandı.')).toBeVisible();
  expect(settingsBody).toEqual({ acceptsPool: false, acceptsNetworkVouchers: true, voucherMinQepik: 500, voucherMaxQepik: 20000 });
  expect(errors).toEqual([]);
});

test('sahib client yaradır, secret-i bir dəfə görür, webhook əlavə edib çatdırılmanı yenidən göndərir', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const clients: Record<string, unknown>[] = [];
  let redelivered = false;
  await mockApi(page, {
    'GET /api/v1/me': () => ({ status: 200, json: { ...staff, roles: ['BusinessOwner'] } }),
    'GET /api/v1/business/mine': () => ({
      status: 200,
      json: { businesses: [{ businessId: 'b1', name: 'Çayxana', slug: 'cayxana', type: 'Cafe', status: 'Active', role: 'Owner' }], applications: [] },
    }),
    'GET /api/v1/business/integrations/clients': () => ({ status: 200, json: clients }),
    'POST /api/v1/business/integrations/clients': (body) => {
      const b = body as { name: string; businessIds: string[]; scopes: string[]; isSandbox: boolean };
      const client = { id: 'c1', clientId: 'qc_live_abc', ownerType: 'Business', ownerId: 'b1', rateLimitPerMinute: 120, createdAt: new Date().toISOString(), ...b };
      clients.push(client);
      return { status: 201, json: { client, clientSecret: 'qs_ONCE_ONLY' } };
    },
    'GET /api/v1/business/integrations/clients/c1/webhooks': () => ({ status: 200, json: [] }),
    'POST /api/v1/business/integrations/clients/c1/webhooks': (body) => ({
      status: 201,
      json: { subscription: { id: 's1', isActive: true, createdAt: new Date().toISOString(), ...(body as object) }, secret: 'whsec_ONCE' },
    }),
    'GET /api/v1/business/integrations/clients/c1/webhooks/deliveries': () => ({
      status: 200,
      json: {
        total: 1,
        items: [{ deliveryId: 'd1', subscriptionId: 's1', eventId: 'e1', eventType: 'redemption.created', status: redelivered ? 'Pending' : 'Failed', attempt: 7, nextAttemptAt: new Date().toISOString(), responseCode: 500, updatedAt: new Date().toISOString() }],
      },
    }),
    'POST /api/v1/business/integrations/clients/c1/webhooks/deliveries/d1/redeliver': () => {
      redelivered = true;
      return { status: 200, json: { deliveryId: 'd1', subscriptionId: 's1', eventId: 'e1', eventType: 'redemption.created', status: 'Pending', attempt: 8, nextAttemptAt: new Date().toISOString(), updatedAt: new Date().toISOString() } };
    },
    'GET /api/v1/business/integrations/clients/c1/requests': () => ({ status: 200, json: { items: [], total: 0 } }),
  });
  await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [KEY, JSON.stringify(tokens('a1'))] as const);

  await page.goto('/integrations');
  await page.getByRole('button', { name: 'Client yarat' }).click();
  await page.getByLabel('Ad', { exact: true }).fill('Kassa POS');
  await page.getByLabel(/Webhook-lar/).check();
  await page.getByRole('button', { name: 'Yarat' }).click();
  await expect(page.getByText('qs_ONCE_ONLY')).toBeVisible();
  await page.getByRole('button', { name: 'Saxladım' }).click();
  await expect(page.getByText('qs_ONCE_ONLY')).toHaveCount(0);

  await page.getByRole('link', { name: 'Webhook və jurnallar' }).click();
  await page.getByLabel('URL').fill('https://pos.example.az/qonaqet');
  await page.getByRole('button', { name: 'Əlavə et' }).click();
  await expect(page.getByText('whsec_ONCE')).toBeVisible();

  await page.getByRole('tab', { name: 'Çatdırılma jurnalı' }).click();
  await page.getByRole('button', { name: 'Yenidən göndər: Təhvil verildi' }).click();
  await expect(page.getByText('Yenidən növbəyə qoyuldu: redemption.created')).toBeVisible();
  expect(redelivered).toBe(true);
  expect(errors).toEqual([]);
});

test('ayın qalibi sertifikatı PDF kimi endirir; brend istifadəçisi kupon kodunu yoxlayır', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  let roles = ['BusinessOwner'];
  let polls = 0;
  const cert = (status: string) => ({ id: 'cert1', periodKey: '2026-12', points: 120, isFinal: false, status, createdAt: new Date().toISOString() });
  await mockApi(page, {
    'GET /api/v1/me': () => ({ status: 200, json: { ...staff, roles } }),
    'GET /api/v1/business/mine': () => ({
      status: 200,
      json: { businesses: [{ businessId: 'b1', name: 'Çayxana', slug: 'cayxana', type: 'Cafe', status: 'Active', role: 'Owner' }], applications: [] },
    }),
    'GET /api/v1/business/b1/leaderboard': () => ({
      status: 200,
      json: {
        places: [
          { periodType: 'Week', periodKey: '2026-W49', rank: 2, points: 30 },
          { periodType: 'Month', periodKey: '2026-12', rank: 1, points: 120 },
          { periodType: 'Month', periodKey: '2026-11', rank: 4, points: 60 },
          { periodType: 'AllTime', periodKey: 'all', rank: 5, points: 800 },
        ],
        certificatePeriods: ['2026-12'],
        certificates: [],
      },
    }),
    'POST /api/v1/business/b1/certificates': () => ({ status: 202, json: cert('Pending') }),
    'GET /api/v1/business/b1/certificates/cert1': () => ({ status: 200, json: cert(++polls > 1 ? 'Ready' : 'Pending') }),
    'GET /api/v1/brand/coupons': () => ({
      status: 200,
      json: [{ id: 'k1', brandId: 'br', title: 'Kino −20%', eligibleCategoryIds: [], codeType: 'Unique', perUserLimit: 1, validFrom: '2026-01-01T00:00:00Z', validUntil: '2099-01-01T00:00:00Z', isActive: true, codes: { total: 100, assigned: 40, used: 10 } }],
    }),
    'POST /api/v1/brand/coupons/validate': (body) => ({
      status: 200,
      json: { couponId: 'k1', title: 'Kino −20%', codeType: 'Unique', code: (body as { code: string }).code, validatedAt: new Date().toISOString() },
    }),
  });
  await page.route('**/api/v1/business/b1/certificates/cert1/file', (route) =>
    route.fulfill({ status: 200, contentType: 'application/pdf', headers: { 'Content-Disposition': 'attachment' }, body: '%PDF-1.4\n%%EOF' }),
  );
  await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [KEY, JSON.stringify(tokens('a1'))] as const);

  await page.goto('/leaderboard');
  await expect(page.getByText('Bu ayın ən qonaqpərvər biznesi sizsiniz!')).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Sertifikatı endir · Dekabr 2026' }).click();
  expect((await download).suggestedFilename()).toBe('qonaqet-sertifikat-2026-12.pdf');
  await expect(page.getByText('Sertifikat endirildi: Dekabr 2026')).toBeVisible();

  roles = ['BrandUser'];
  await page.goto('/brand');
  await expect(page.getByRole('cell', { name: 'Unikal kodlar' })).toBeVisible();
  await expect(page.getByLabel('Kupon kodu')).toBeFocused();
  await page.keyboard.type('kino-7x2q');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Kod etibarlıdır')).toBeVisible();
  await expect(page.getByText('KINO-7X2Q')).toBeVisible();
  expect(errors).toEqual([]);
});
