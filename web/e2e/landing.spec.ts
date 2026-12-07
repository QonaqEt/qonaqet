import { expect, test } from '@playwright/test';

test('landing server render olunur və hydrate edilir', async ({ page, request }) => {
  const html = await (await request.get('/')).text();
  expect(html).toContain('Qonaq et, xoşbəxt et');
  expect(html).toContain('ng-server-context="ssr"');

  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Qonaq et, xoşbəxt et');
  await expect(page.locator('html')).toHaveAttribute('lang', 'az');
  await expect(page).toHaveTitle('QONAQET');
  expect(errors).toEqual([]);
});

test('landing design token-lərini yükləyir', async ({ page }) => {
  await page.goto('/');
  const nar = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--qn-color-brand-nar').trim(),
  );
  expect(nar).not.toBe('');
});

test('route-lar: reytinq, kampaniya, developers, hüquqi səhifələr; naməlum ünvan 404', async ({ page, request }) => {
  for (const [path, heading] of [
    ['/reytinq', 'Reytinq'],
    ['/developers', 'Partner API'],
    ['/mexfilik', 'Məxfilik siyasəti'],
    ['/istifade-sertleri', 'İstifadə şərtləri'],
  ] as const) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
  }
  const missing = await request.get('/bele-sehife-yoxdur');
  expect(missing.status()).toBe(404);
  expect(await missing.text()).toContain('Bu səhifə tapılmadı');
});

test('hədiyyə linki keşlənmir, referrer ötürülmür və axtarışa düşmür', async ({ request }) => {
  const response = await request.get('/g/test-token');
  expect(response.headers()['cache-control']).toBe('no-store');
  expect(response.headers()['referrer-policy']).toBe('no-referrer');
  expect(response.headers()['x-robots-tag']).toContain('noindex');
});

test('hero: CTA-lar, zəncir səhnəsi və lottie buğu yalnız brauzerdə yüklənir', async ({ page, request }) => {
  const html = await (await request.get('/')).text();
  expect(html).toContain('class="chain"');
  expect(html).not.toContain('lottie_light');

  let lottieRequests = 0;
  page.on('request', (r) => {
    if (r.url().includes('/lottie/')) lottieRequests++;
  });
  await page.goto('/');
  const hero = page.locator('qn-hero');
  await expect(hero.getByRole('link', { name: 'Hədiyyə göndər' })).toHaveAttribute('href', '#tetbiq');
  await expect(hero.getByRole('link', { name: 'Google Play' })).toBeVisible();
  await expect(page.getByRole('img', { name: /xeyirxahlıq zənciri/ })).toBeVisible();
  // Buğ animasiyası (lottie SVG) ilk hərəkətdə (və ya boş vaxtda) yüklənir, ilk render-də yox.
  await page.waitForTimeout(300);
  expect(lottieRequests).toBe(0);
  await page.keyboard.press('Shift');
  await expect(page.locator('.lottie svg')).toHaveCount(1);
  const animation = await page.locator('.chain').evaluate((el) => getComputedStyle(el).animationName);
  expect(animation).toMatch(/draw$/);
});

test('hero: prefers-reduced-motion animasiyanı söndürür, lottie yüklənmir', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Qonaq et, xoşbəxt et');
  await page.waitForTimeout(300);
  await expect(page.locator('.lottie svg')).toHaveCount(0);
  const animation = await page.locator('.chain').evaluate((el) => getComputedStyle(el).animationName);
  expect(animation).toBe('none');
});

test('hero: telefonda "Hədiyyə göndər" mağazaya aparır', async ({ browser }) => {
  const context = await browser.newContext({ userAgent: 'Mozilla/5.0 (Linux; Android 14) Mobile' });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.locator('qn-hero').getByRole('link', { name: 'Hədiyyə göndər' })).toHaveAttribute('href', 'https://play.google.com/store/apps/details?id=az.qonaqet.app');
  await context.close();
});

test('sayğaclar: SSR rəqəmləri yazır, görünəndə count-up edir, yer dəyişmir', async ({ page, request }) => {
  const html = await (await request.get('/')).text();
  expect(html).toContain('15&nbsp;342');
  expect(html).toContain('partnyor biznes');

  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto('/');
  const counters = page.locator('qn-impact-counters');
  const before = await counters.boundingBox();
  await counters.scrollIntoViewIfNeeded();
  await expect(counters.locator('.value').nth(1)).toHaveText('15\u00a0342', { timeout: 5000 });
  await expect(counters.locator('.value').first()).toHaveText('128');
  const after = await counters.boundingBox();
  expect(after?.height).toBe(before?.height);
});

test('bölmələr: necə işləyir, ssenarilər, kampaniya tərəqqisi və kateqoriyalar SSR-də', async ({ page, request }) => {
  const html = await (await request.get('/')).text();
  for (const text of ['Kafedə dadını çıxar', 'Tələbəyə ısmarla', 'Askıda çay', 'Ramazan süfrəsi', 'Qazi və şəhid ailələri']) {
    expect(html).toContain(text);
  }

  await page.goto('/');
  await expect(page.locator('.categories')).not.toContainText('Köhnə kateqoriya');
  await expect(page.locator('#nece-isleyir .steps li')).toHaveCount(3);
  await expect(page.locator('qn-use-cases .case')).toHaveCount(5);
  const campaign = page.getByRole('link', { name: /Ramazan süfrəsi/ });
  await expect(campaign).toHaveAttribute('href', '/kampaniya/ramazan');
  await expect(page.getByRole('progressbar', { name: 'Ramazan süfrəsi: 65%' })).toHaveAttribute('aria-valuenow', '65');
});

test('reytinq: teaser podiumu və /reytinq lövhəsi (SSR, keçidlər)', async ({ page, request }) => {
  const home = await (await request.get('/')).text();
  expect(home).toContain('Bu ayın ən qonaqpərvərləri');
  await page.goto('/');
  const people = page.getByRole('list', { name: 'İnsanlar' });
  await expect(people.locator('li')).toHaveCount(3);
  await expect(page.locator('qn-podium').first().locator('.rest li')).toHaveCount(2);

  const board = await (await request.get('/reytinq?kim=biznesler&dovr=umumi')).text();
  expect(board).toContain('Paxlava Dünyası');

  await page.goto('/reytinq');
  await expect(page.locator('tbody tr')).toHaveCount(6);
  await expect(page.getByRole('link', { name: 'İnsanlar', exact: true })).toHaveAttribute('aria-current', 'page');
  await page.getByRole('link', { name: 'Bizneslər', exact: true }).click();
  await expect(page).toHaveURL(/kim=biznesler/);
  await expect(page.locator('tbody tr').first()).toContainText('Nar Kafe');
  await page.getByRole('link', { name: 'Şirkətlər', exact: true }).click();
  await expect(page.getByText('Bu dövrdə hələ heç kim yoxdur')).toBeVisible();
});

test('bizneslər və şirkətlər: "Partnyor ol" forması validasiya edir və göndərir; honeypot boş gedir', async ({ page, request }) => {
  const home = await (await request.get('/')).text();
  expect(home).toContain('Bizneslər üçün');
  expect(home).toContain('Şirkətlər üçün');
  expect(home).toContain('Developers üçün');

  let body: Record<string, unknown> | null = null;
  await page.route('**/api/v1/public/partner-applications', async (route) => {
    body = route.request().postDataJSON() as Record<string, unknown>;
    await route.fulfill({ json: { received: true } });
  });
  await page.goto('/#biznesler');
  const form = page.locator('#biznesler form');
  await form.getByRole('button', { name: 'Partnyor ol' }).click();
  await expect(form.getByLabel('Adınız')).toHaveAttribute('aria-invalid', 'true');
  expect(body).toBeNull();

  await form.getByLabel('Adınız').fill('Aysel');
  await form.getByLabel('Biznesin adı').fill('Nar Kafe');
  await form.getByLabel('Email', { exact: true }).fill('aysel@example.az');
  await form.getByLabel('Biznesin növü').selectOption('Cafe');
  await form.getByRole('button', { name: 'Partnyor ol' }).click();
  await expect(page.locator('#biznesler [role=status]')).toContainText('Təşəkkürlər');
  expect(body).toMatchObject({ contactName: 'Aysel', organization: 'Nar Kafe', email: 'aysel@example.az', topic: 'Cafe', website: null });
});

test('developers: bölmələr SSR-də, OpenAPI sənədi JSON kimi yüklənir', async ({ page, request }) => {
  const html = await (await request.get('/developers')).text();
  expect(html).toContain('POST /oauth/token');
  expect(html).toContain('X-Qonaqet-Signature');

  const doc = await request.get('/developers/partner-v1.json');
  expect(doc.status()).toBe(200);
  expect(doc.headers()['content-type']).toContain('application/json');
  expect((await doc.json()).info.title).toBe('QONAQET Partner API v1');

  await page.goto('/developers');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Partner API');
  await page.getByRole('navigation', { name: 'Bölmələr' }).getByRole('link', { name: 'Webhook-lar' }).click();
  await expect(page).toHaveURL(/#webhooks$/);
});

test('kampaniya: SSR tərəqqi, OG şəkli, tətbiqdə ianə; bitmiş arxiv; naməlum slug 404', async ({ page, request }) => {
  const live = await request.get('/kampaniya/ramazan');
  expect(live.status()).toBe(200);
  const html = await live.text();
  expect(html).toContain('<title>Ramazan süfrəsi — QONAQET</title>');
  expect(html).toMatch(/property="og:image" content="http:\/\/[^"]+\/og\/campaign\.png"/);
  expect(html).toContain('Bakı Texnologiya MMC');

  await page.goto('/kampaniya/ramazan');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ramazan süfrəsi');
  await expect(page.getByRole('progressbar', { name: 'Ramazan süfrəsi: 65%' })).toHaveAttribute('aria-valuenow', '65');
  await expect(page.getByText('Aktiv kampaniya')).toBeVisible();
  await expect(page.locator('.progress-card').getByRole('link', { name: 'Google Play' })).toBeVisible();

  await page.route('**/api/v1/files/**', (route) => route.fulfill({ status: 200, contentType: 'image/png', body: Buffer.alloc(0) }));
  const archived = await (await request.get('/kampaniya/novruz-2026')).text();
  expect(archived).toMatch(/property="og:image" content="http:\/\/[^"]+\/api\/v1\/files\/f-banner"/);
  await page.goto('/kampaniya/novruz-2026');
  await expect(page.getByText('Arxiv · kampaniya bitib')).toBeVisible();
  await expect(page.getByText('qalıq kateqoriyanın ümumi hovuzuna keçdi')).toBeVisible();
  await expect(page.locator('.progress-card').getByRole('link')).toHaveCount(0);

  const missing = await request.get('/kampaniya/bele-kampaniya-yoxdur');
  expect(missing.status()).toBe(404);
  expect(await missing.text()).toContain('Kampaniya tapılmadı');
});

test('FAQ JS-siz açılır və altlıq bölmələrə aparır', async ({ page }) => {
  await page.goto('/#faq');
  const question = page.getByText('Hədiyyəni necə istifadə edirəm? Tətbiq lazımdır?');
  await question.click();
  await expect(page.getByText('kassada QR kodu göstərin')).toBeVisible();
  const footer = page.getByRole('contentinfo');
  await expect(footer.getByRole('navigation', { name: 'Tərəfdaşlar' }).getByRole('link', { name: 'Developers' })).toHaveAttribute('href', '/developers');
  await expect(footer.getByRole('link', { name: 'Tez-tez verilən suallar' })).toHaveAttribute('href', '/#faq');
  await expect(footer.getByRole('link', { name: 'Məxfilik siyasəti' })).toHaveAttribute('href', '/mexfilik');
  await expect(footer.getByRole('link', { name: 'İstifadə şərtləri' })).toHaveAttribute('href', '/istifade-sertleri');
});

test('hidrasiya API-ni təkrar çağırmır (transfer cache), daxili backend ünvanı HTML-ə düşmür', async ({ page, request }) => {
  const html = await (await request.get('/kampaniya/ramazan')).text();
  expect(html).not.toContain('4399');
  const apiCalls: string[] = [];
  page.on('request', (r) => {
    if (new URL(r.url()).pathname.startsWith('/api/')) apiCalls.push(r.url());
  });
  for (const path of ['/', '/reytinq', '/kampaniya/ramazan']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
  }
  expect(apiCalls).toEqual([]);
});

test('konteyner sağlamlıq yoxlaması /healthz backend-siz işləyir', async ({ request }) => {
  const health = await request.get('/healthz');
  expect(health.status()).toBe(200);
  expect(await health.text()).toBe('ok');
  expect(health.headers()['cache-control']).toBe('no-store');
});

test('mətn cavabları sıxılır, şriftlər preload olunur', async ({ request }) => {
  const home = await request.get('/', { headers: { 'Accept-Encoding': 'br, gzip' } });
  expect(home.headers()['content-encoding']).toBe('br');
  expect(home.headers()['vary']).toContain('Accept-Encoding');
  const html = await home.text();
  expect(html).toContain('<link rel="preload" href="/fonts/manrope-az.woff2" as="font" type="font/woff2" crossorigin');
  const script = html.match(/src="(main-[^"]+\.js)"/)![1];
  const js = await request.get(`/${script}`, { headers: { 'Accept-Encoding': 'gzip' } });
  expect(js.headers()['content-encoding']).toBe('gzip');
  expect(js.headers()['cache-control']).toContain('immutable');
  const font = await request.get('/fonts/manrope-az.woff2', { headers: { 'Accept-Encoding': 'br, gzip' } });
  expect(font.headers()['content-type']).toBe('font/woff2');
  expect(font.headers()['content-encoding']).toBeUndefined();
});

test('App Links / Universal Links: .well-known faylları redirect-siz JSON, mühitdən; tətbiqsiz /g/:token brauzerdə açılır', async ({ request, page }) => {
  const android = await request.get('/.well-known/assetlinks.json', { maxRedirects: 0 });
  expect(android.status()).toBe(200);
  expect(android.headers()['content-type']).toBe('application/json');
  const [statement] = await android.json();
  expect(statement.target.package_name).toBe('az.qonaqet.app.dev');
  expect(statement.target.sha256_cert_fingerprints).toEqual([Array.from({ length: 32 }, () => 'AB').join(':')]);

  const apple = await request.get('/.well-known/apple-app-site-association', { maxRedirects: 0 });
  expect(apple.status()).toBe(200);
  expect(apple.headers()['content-type']).toBe('application/json');
  expect((await apple.json()).applinks.details).toEqual([
    { appIDs: ['TESTTEAM01.az.qonaqet.app.dev'], components: [{ '/': '/g/*', comment: 'Public hədiyyə linki' }] },
  ]);

  // Tətbiq quraşdırılmayan cihazda OS linki brauzerə verir: public hədiyyə səhifəsi açılır.
  await page.goto('/g/demo-token');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/g/demo-token');
});
