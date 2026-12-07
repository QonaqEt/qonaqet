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
    let body: unknown = null;
    try {
      body = route.request().postDataJSON();
    } catch {
      body = route.request().postData(); // multipart (CSV yükləmə)
    }
    const result = handler(body, url);
    if (result.body !== undefined) return route.fulfill({ status: result.status, body: result.body, contentType: result.contentType });
    return result.json === undefined ? route.fulfill({ status: result.status }) : route.fulfill({ status: result.status, json: result.json });
  });
}

/** Sol naviqasiyadan bölməyə keçid (paneldə eyni adlı kartlar da var). */
const section = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Portal bölmələri' }).getByRole('link', { name, exact: true }).click();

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
  await section(page, 'Kateqoriyalar');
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
  await section(page, 'Təsdiqlər');
  await page.getByRole('link', { name: 'Bax: telebe@mail.az' }).click();
  await page.getByRole('button', { name: 'Təsdiqlə' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Təsdiqlə' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Təsdiqləndi' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Müddəti saxla' })).toBeVisible();
});

const giftRow = {
  id: 'g1', kind: 'Voucher', scope: 'Business', businessId: 'b1', businessName: 'Çayxana', items: [],
  amountQepik: 3000, remainingQepik: 1000, redeemedQepik: 2000, refundedQepik: 0, refundDueQepik: 0, donatedQepik: 0,
  status: 'PartiallyRedeemed', theme: 'Family', senderDisplay: 'Named', senderName: 'Kamal', senderUserId: 'u2',
  senderEmail: 'kamal@mail.az', corporateOrderId: null, partnerClientId: null, recipientName: 'Ana',
  recipientEmail: 'ana@mail.az', recipientUserId: null, paymentId: 'p1', createdAt: '2026-12-01T08:00:00Z',
  paidAt: '2026-12-01T08:01:00Z', deliverAt: '2026-12-01T08:01:00Z', deliveredAt: '2026-12-01T08:02:00Z', openedAt: null,
  expiresAt: '2027-01-30T08:02:00Z', expiryAction: 'RefundToPayer', isSandbox: false, isDeleted: false,
  canResendEmail: true, canRefund: true,
};

test('hədiyyələr: email ilə tapıb qalığı refund edir (Idempotency-Key ilə)', async ({ page }) => {
  let key: string | null = null;
  await login(page, admin, {
    'GET /api/v1/admin/gifts': (_, url) => ({ status: 200, json: { items: url.searchParams.get('query') ? [giftRow] : [], total: 0 } }),
    'GET /api/v1/admin/gifts/g1': () => ({ status: 200, json: giftRow }),
  });
  // Sonra qeydə alınan route üstünlük təşkil edir: başlığı oxumaq üçün.
  await page.route('**/api/v1/admin/gifts/g1/refund', async (route) => {
    key = route.request().headers()['idempotency-key'] ?? null;
    await route.fulfill({ status: 200, json: { ...giftRow, status: 'Refunded', refundedQepik: 1000, canRefund: false, canResendEmail: false } });
  });
  await section(page, 'Hədiyyələr');
  await page.getByLabel('Hədiyyə ID-si və ya email').fill('ana@mail.az');
  await page.getByRole('button', { name: 'Axtar' }).click();
  await page.getByRole('link', { name: 'Bax: Ana hədiyyəsi' }).click();
  await page.getByRole('button', { name: 'Qalığı refund et' }).click();
  const dialog = page.getByRole('alertdialog');
  await dialog.getByLabel('Səbəb').fill('Alıcı xaricdədir');
  await dialog.getByRole('button', { name: /refund et$/ }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Refund edildi' })).toBeVisible();
  expect(key).toBeTruthy();
});

test('bizneslər və istifadəçilər: müraciəti aktivləşdirir, istifadəçini bloklayır', async ({ page }) => {
  const biz = {
    id: 'b1', name: 'Çayxana', slug: 'cayxana', type: 'Cafe', voen: '1234567890', address: 'Nizami 1', latitude: 40.4,
    longitude: 49.8, phone: '+994501112233', email: 'cay@mail.az', iban: null, workingHours: [], logoFileId: null,
    coverFileId: null, acceptsPool: true, acceptsNetworkVouchers: false, voucherMinQepik: 500, voucherMaxQepik: 10000,
    status: 'Pending', ownerUserId: 'u9', createdAt: '2026-12-01T08:00:00Z', activatedAt: null, suspendedAt: null,
    isDeleted: false, isSandbox: false,
  };
  const person = {
    id: 'u9', email: 'leyla@mail.az', firstName: 'Leyla', lastName: null, roles: ['User'], isBlocked: false,
    blockReason: null, businessId: null, corporateId: null, brandId: null, verifiedCategoryCount: 0,
    createdAt: '2026-11-01T08:00:00Z', isDeleted: false, deletedAt: null, deleteReason: null,
  };
  let blocked = false;
  await login(page, admin, {
    'GET /api/v1/admin/businesses': () => ({ status: 200, json: { items: [biz], total: 1 } }),
    'POST /api/v1/admin/businesses/b1/activate': () => ({ status: 200, json: { ...biz, status: 'Active' } }),
    'GET /api/v1/admin/users': () => ({ status: 200, json: { items: [person], total: 1 } }),
    'POST /api/v1/admin/users/u9/block': () => ((blocked = true), { status: 204 }),
    'GET /api/v1/admin/users/u9': () => ({ status: 200, json: { ...person, isBlocked: blocked, blockReason: 'Spam' } }),
  });
  await section(page, 'Bizneslər');
  await page.getByRole('button', { name: 'Aktivləşdir' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Aktivləşdir' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Aktivləşdirildi' })).toBeVisible();

  await section(page, 'İstifadəçilər');
  await page.getByRole('button', { name: 'Blokla: leyla@mail.az' }).click();
  await page.getByRole('alertdialog').getByLabel('Səbəb').fill('Spam');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Blokla' }).click();
  await expect(page.getByRole('row', { name: /leyla@mail.az/ })).toContainText('Bloklanıb');
});

test('korporativ sifariş və hovuz: bank köçürməsini təsdiqləyir, hovuza depozit yazır', async ({ page }) => {
  const order = {
    id: 'o1', kind: 'Voucher', scope: 'Network', businessId: null, items: [], unitPriceQepik: 2000, message: null,
    deliverAt: '2026-12-10T08:00:00Z', expiryAction: 'DonateToPool', recipientCount: 100, totalQepik: 200000,
    paymentMethod: 'BankTransfer', paymentId: null, bankReference: null, status: 'AwaitingPayment', sentCount: 0,
    createdAt: '2026-12-01T08:00:00Z', paidAt: null, completedAt: null,
  };
  const pool = {
    id: 'p1', categoryId: 'c1', categoryName: 'Tələbələr', campaignId: null, campaignTitle: null, campaignStatus: null,
    balanceQepik: 10000, reservedQepik: 0, availableQepik: 10000, ledgerQepik: 10000, differenceQepik: 0,
  };
  let deposited: unknown = null;
  await login(page, admin, {
    'GET /api/v1/admin/corporate-orders': () => ({ status: 200, json: { items: [{ order, corporateId: 'co1', corporateName: 'Kapital' }], total: 1 } }),
    'POST /api/v1/admin/corporate-orders/o1/confirm-bank-transfer': (body) => ({
      status: 200, json: { ...order, status: 'Paid', bankReference: (body as { bankReference: string }).bankReference, paidAt: '2026-12-06T10:00:00Z' },
    }),
    'GET /api/v1/admin/pools': () => ({ status: 200, json: [deposited ? { ...pool, balanceQepik: 160000, availableQepik: 160000, ledgerQepik: 160000 } : pool] }),
    'GET /api/v1/admin/ledger/reconciliation': () => ({ status: 200, json: { ranAt: null, accountsChecked: 0, mismatches: [] } }),
    'GET /api/v1/admin/corporates': () => ({ status: 200, json: [{ id: 'co1', name: 'Kapital', voen: '1234567890', contactEmail: 'hr@kapital.az' }] }),
    'POST /api/v1/admin/pools/p1/deposits': (body) => (
      (deposited = body), { status: 201, json: { donationId: 'd1', poolId: 'p1', amountQepik: 150000, bankReference: 'KAP-7', createdAt: '2026-12-06T10:00:00Z' } }
    ),
  });

  await section(page, 'Korporativ sifarişlər');
  await page.getByRole('button', { name: 'Köçürməni təsdiqlə: Kapital' }).click();
  const dialog = page.getByRole('alertdialog');
  await dialog.getByLabel('Bank referansı').fill('KAPITAL-42');
  await dialog.getByRole('button', { name: 'Ödənişi təsdiqlə' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Ödəniş təsdiqləndi' })).toBeVisible();
  await expect(page.getByRole('row', { name: /Kapital/ })).toContainText('Ref: KAPITAL-42');

  await section(page, 'Hovuzlar');
  await page.getByRole('button', { name: /^Depozit: Tələbələr/ }).click();
  await page.getByLabel('Məbləğ (AZN)').fill('1500');
  await page.getByLabel('Bank referansı').fill('KAP-7');
  await page.getByLabel('Şirkət (istəyə görə)').selectOption('co1');
  await page.getByRole('button', { name: 'Depoziti yaz' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: /depozit yaz$/ }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Depozit yazıldı' })).toBeVisible();
  expect(deposited).toEqual({ amountQepik: 150000, bankReference: 'KAP-7', corporateId: 'co1', donorDisplay: 'Anonymous', donorName: null });
});

test('partnyorlar və şikayətlər: client yaradılır (secret bir dəfə), şikayət həll olunur', async ({ page }) => {
  const client = {
    id: 'ic1', name: 'Kassa POS', clientId: 'qn_pos', ownerType: 'Business', ownerId: 'b1', businessIds: ['b1'],
    scopes: ['codes:read', 'redemptions:write'], isSandbox: true, rateLimitPerMinute: 120, createdAt: '2026-12-06T10:00:00Z',
  };
  const business = { id: 'b1', name: 'Nar Kafe', isSandbox: true, status: 'Active' };
  let created: Record<string, unknown> | null = null;
  const openReport = {
    id: 'r1', reporterUserId: 'u9', reporterEmail: 'leyla@example.az', targetType: 'Business', targetId: 'b1', targetName: 'Nar Kafe',
    reason: 'Kodu qəbul etmədilər', status: 'Open', createdAt: '2026-12-05T10:00:00Z',
  };
  await login(page, admin, {
    'GET /api/v1/admin/integration-clients': () => ({ status: 200, json: created ? [client] : [] }),
    'GET /api/v1/admin/integration-clients/balances': () => ({ status: 200, json: [] }),
    'GET /api/v1/admin/businesses': () => ({ status: 200, json: { items: [business], total: 1 } }),
    'POST /api/v1/admin/integration-clients': (body) => (
      (created = body as Record<string, unknown>), { status: 201, json: { client, clientSecret: 'sek-123-bir-dəfə' } }
    ),
    'GET /api/v1/admin/reports': () => ({ status: 200, json: { items: [openReport], total: 1 } }),
    'POST /api/v1/admin/reports/r1/resolve': (body) => ({
      status: 200, json: { ...openReport, status: 'Resolved', reviewNote: (body as { note: string }).note },
    }),
  });

  await section(page, 'Partnyorlar');
  await page.getByRole('button', { name: 'Yeni client' }).click();
  await page.getByLabel('Ad', { exact: true }).fill('Kassa POS');
  await page.getByLabel('Sahib').selectOption('Business');
  await page.getByLabel('Biznes', { exact: true }).selectOption('b1');
  await page.getByLabel(/codes:read/).check();
  await page.getByLabel(/redemptions:write/).check();
  await page.getByRole('button', { name: 'Yarat' }).click();
  await expect(page.getByRole('heading', { name: 'Secret-i indi saxlayın' })).toBeVisible();
  await expect(page.getByText('sek-123-bir-dəfə')).toBeVisible();
  expect(created).toMatchObject({ name: 'Kassa POS', ownerType: 'Business', ownerId: 'b1', scopes: ['codes:read', 'redemptions:write'] });
  await page.getByRole('button', { name: 'Saxladım' }).click();
  await expect(page.getByText('sek-123-bir-dəfə')).toHaveCount(0);

  await section(page, 'Şikayətlər');
  await page.getByRole('button', { name: 'Həll et: Kodu qəbul etmədilər' }).click();
  const dialog = page.getByRole('alertdialog');
  await dialog.getByLabel('Qeyd').fill('Biznesə xəbərdarlıq edildi');
  await dialog.getByRole('button', { name: 'Həll olundu' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Şikayət həll olundu.' })).toBeVisible();
  await expect(page.getByRole('row', { name: /Nar Kafe/ })).toContainText('Həll olunub');
});

test('korporativ portal: şablon → CSV → bank köçürməsi; CSR hesabatı', async ({ page }) => {
  const draft = {
    id: '0f1e2d3c-4b5a-6978-8796-a5b4c3d2e1f0', kind: 'Voucher', scope: 'Network', businessId: null, items: [], unitPriceQepik: 2000,
    message: 'Təşəkkürlər!', deliverAt: '2026-12-06T10:00:00Z', expiryAction: 'DonateToPool', recipientCount: 0, totalQepik: 0,
    paymentMethod: null, paymentId: null, bankReference: null, status: 'Draft', sentCount: 0, createdAt: '2026-12-06T10:00:00Z', paidAt: null, completedAt: null,
  };
  let current: Record<string, unknown> = draft;
  let created: unknown = null;
  let uploaded = '';
  await login(page, corporate, {
    'GET /api/v1/corporate/orders': () => ({ status: 200, json: created ? [current] : [] }),
    'GET /api/v1/corporate/me': () => ({ status: 200, json: { id: 'co1', name: 'Kapital', voen: '1234567890', brandColor: null, contactEmail: 'hr@kapital.az' } }),
    'GET /api/v1/businesses': () => ({ status: 200, json: { items: [], total: 0 } }),
    'POST /api/v1/corporate/orders': (body) => ((created = body), { status: 201, json: draft }),
    [`GET /api/v1/corporate/orders/${draft.id}`]: () => ({ status: 200, json: current }),
    [`POST /api/v1/corporate/orders/${draft.id}/recipients`]: () => (
      (current = { ...draft, recipientCount: 2, totalQepik: 4000 }), { status: 200, json: { accepted: true, recipientCount: 2, totalQepik: 4000, errors: [] } }
    ),
    [`POST /api/v1/corporate/orders/${draft.id}/pay`]: (body) => (
      (current = { ...current, status: 'AwaitingPayment', paymentMethod: (body as { method: string }).method }),
      { status: 200, json: { orderId: draft.id, method: 'BankTransfer', amountQepik: 4000, bankTransferReference: 'QONAQET-0F1E2D3C4B5A' } }
    ),
    'GET /api/v1/corporate/campaigns': () => ({
      status: 200, json: [{ id: 'k1', title: 'Novruz süfrəsi', status: 'Active', startsAt: '2026-03-01T20:00:00Z', endsAt: '2026-03-31T20:00:00Z', goalQepik: 100000, raisedQepik: 50000 }],
    }),
    'GET /api/v1/corporate/campaigns/k1/report': () => ({
      status: 200, json: { campaignId: 'k1', title: 'Novruz süfrəsi', status: 'Active', startsAt: '2026-03-01T20:00:00Z', endsAt: '2026-03-31T20:00:00Z', goalQepik: 100000, raisedQepik: 50000, donations: 4, treatsFunded: 120, treatsValueQepik: 48000 },
    }),
  });
  page.on('request', (r) => { if (r.url().endsWith('/recipients')) uploaded = r.postData() ?? ''; });

  await expect(page).toHaveURL(/\/gift-orders$/);
  await page.getByRole('link', { name: 'Yeni sifariş' }).click();
  await page.getByLabel('Hər alıcıya məbləğ (AZN)').fill('20');
  await page.getByLabel('Mesaj (istəyə görə)').fill('Təşəkkürlər!');
  await expect(page.locator('.preview')).toContainText('Kapital sizə hədiyyə göndərdi');
  await page.getByRole('button', { name: 'Davam et: alıcılar' }).click();
  await expect(page).toHaveURL(new RegExp(`/gift-orders/${draft.id}$`));
  expect(created).toMatchObject({ kind: 'Voucher', scope: 'Network', amountQepik: 2000, message: 'Təşəkkürlər!', expiryAction: 'DonateToPool' });

  await page.getByLabel('Alıcı siyahısı (CSV)').setInputFiles({
    name: 'alicilar.csv', mimeType: 'text/csv', buffer: Buffer.from('name,email\nLeyla,leyla@example.az\nRauf,rauf@example.az\n'),
  });
  await expect(page.getByText('Qəbul edildi: 2 alıcı')).toBeVisible();
  expect(uploaded).toContain('leyla@example.az');
  await page.getByLabel(/Bank köçürməsi/).check();
  await page.getByRole('button', { name: /^Ödənişə keç/ }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Bank köçürməsini seç' }).click();
  await expect(page.getByRole('heading', { name: 'Ödəniş gözlənilir' })).toBeVisible();
  await expect(page.getByText('QONAQET-0F1E2D3C4B5A')).toBeVisible();

  await section(page, 'CSR kampaniyaları');
  await page.getByRole('link', { name: 'Hesabat: Novruz süfrəsi' }).click();
  await expect(page.locator('dl.stats')).toContainText('120');
  await expect(page.getByText('Hesabatda heç bir şəxs')).toBeVisible();
});

test('monitorinq: aktiv xəbərdarlıqlar və pozulan göstərici görünür', async ({ page }) => {
  await login(page, admin, {
    'GET /api/v1/admin/monitoring': () => ({
      status: 200,
      json: {
        measuredAt: new Date().toISOString(),
        snapshot: {
          at: new Date().toISOString(), paymentsPaidLastHour: 40, paymentsFailedLastHour: 1, postgresOutboxPending: 0,
          postgresOutboxOldestSeconds: null, mongoOutboxPending: 0, mongoOutboxOldestSeconds: null, webhookDeliveriesFailedLastHour: 0,
          lastReconciliationAt: new Date().toISOString(), lastReconciliationMismatches: 0, failedJobsLastHour: [],
          backupMonitored: true, backupLastSuccessAt: inMinutes(-60 * 30), backupLastFailureAt: null,
          disks: [{ path: '/tmp', freeRatio: 0.5, freeBytes: 50e9 }],
        },
        alerts: [{ rule: 'backup_stale', severity: 'Critical', message: 'Son uğurlu backup 30 saat əvvəldir; hədd 26 saat.' }],
      },
    }),
  });

  await section(page, 'Monitorinq');
  await expect(page.getByRole('heading', { name: 'Monitorinq', level: 1 })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Backup köhnədir' })).toContainText('30 saat əvvəldir');
  await expect(page.locator('.tile.alert')).toHaveCount(1);
  await expect(page.locator('.tile.alert')).toContainText('Backup');
});
