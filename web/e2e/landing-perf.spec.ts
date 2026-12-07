import { devices, expect, test, type Page } from '@playwright/test';

/**
 * Landing performans və keyfiyyət büdcəsi (E19-T09). Lighthouse-un ölçdüyü əsas şeylər öz testimizlə, CI-da hər PR-da yoxlanılır
 * (Lighthouse paketi allowlist-də deyil — ADR 0011): CLS = 0, ilkin JS ölçüsü, sıxılma, şrift preload-u, lazy animasiya,
 * hidrasiyada təkrar API sorğusu yoxdur, əsas a11y/SEO qaydaları. Büdcə aşılarsa build qırılır.
 */
const PAGES = ['/', '/reytinq', '/kampaniya/ramazan', '/developers'] as const;
/** Ana səhifənin ilkin (ilk render-ə qədər yüklənən) JS-i, sıxılmış: hazırda ~110 kB. */
const INITIAL_JS_BUDGET_BYTES = 140 * 1024;

const { defaultBrowserType: _ignored, ...pixel } = devices['Pixel 7'];
test.use(pixel);

async function layoutShift(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let total = 0;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
            if (!entry.hadRecentInput) total += entry.value;
          }
        }).observe({ type: 'layout-shift', buffered: true });
        setTimeout(() => resolve(total), 1500);
      }),
  );
}

for (const path of PAGES) {
  test(`${path}: CLS = 0, hidrasiyada API sorğusu yoxdur, əsas a11y/SEO`, async ({ page }) => {
    const api: string[] = [];
    page.on('request', (r) => {
      if (new URL(r.url()).pathname.startsWith('/api/')) api.push(r.url());
    });
    await page.goto(path, { waitUntil: 'load' });
    expect(await layoutShift(page)).toBe(0);
    expect(api).toEqual([]);

    await expect(page.locator('html')).toHaveAttribute('lang', 'az');
    await expect(page.locator('h1')).toHaveCount(1);
    expect(await page.locator('meta[name="description"]').getAttribute('content')).toBeTruthy();
    expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toContain(path === '/' ? '/' : path);
    expect(await page.locator('meta[property="og:image"]').getAttribute('content')).toMatch(/^https?:\/\//);
    // Hər şəklin alt-ı var (dekorativ: alt=""), hər link və düymənin adı var, hər sahənin label-i var.
    expect(await page.locator('img:not([alt])').count()).toBe(0);
    const unnamed = await page.evaluate(() =>
      [...document.querySelectorAll('a[href], button')].filter(
        (el) => !el.closest('[aria-hidden="true"]') && !(el.textContent?.trim() || el.getAttribute('aria-label') || el.getAttribute('aria-labelledby')),
      ).length,
    );
    expect(unnamed).toBe(0);
    const unlabeled = await page.evaluate(() =>
      [...document.querySelectorAll('input:not([type=hidden]), select, textarea')].filter(
        (el) => !el.closest('[aria-hidden="true"]') && !(el.id && document.querySelector(`label[for="${el.id}"]`)) && !el.getAttribute('aria-label'),
      ).length,
    );
    expect(unlabeled).toBe(0);
  });
}

test('ana səhifə: ilkin JS büdcəsi, sıxılma, şriftlər preload, animasiyalar lazy', async ({ page }) => {
  const scripts = new Map<string, number>();
  page.on('response', async (response) => {
    const url = new URL(response.url());
    if (!url.pathname.endsWith('.js')) return;
    const size = Number(response.headers()['content-length'] ?? (await response.body()).length);
    scripts.set(url.pathname, size);
    expect(response.headers()['content-encoding'], url.pathname).toMatch(/^(br|gzip)$/);
  });
  await page.goto('/', { waitUntil: 'load' });
  await page.waitForLoadState('networkidle');
  const initial = [...scripts.values()].reduce((a, b) => a + b, 0);
  expect(initial, `ilkin JS: ${[...scripts].map(([k, v]) => `${k} ${v}`).join(', ')}`).toBeLessThanOrEqual(INITIAL_JS_BUDGET_BYTES);
  // lottie (dekorativ buğ) ilk yükləmədə gəlmir; ekrandan aşağıdakı bölmələr incremental hydration ilə lazy-dir.
  expect([...scripts.keys()].some((k) => k.includes('lottie'))).toBe(false);
  // UI şrifti (LCP mətni) preload olunur; başlıq şrifti (Unbounded) preload-suz, `optional` — kritik yolda 60 kB az.
  await expect(page.locator('link[rel="preload"][as="font"]')).toHaveAttribute('href', '/fonts/manrope-az.woff2');
  const fontDisplay = await page.evaluate(() => [...document.fonts].map((f) => `${f.family}:${f.display}`));
  expect(fontDisplay.length).toBeGreaterThan(0);
  expect(fontDisplay.every((f) => f.endsWith(':optional'))).toBe(true);
  // Ekrandan aşağıdakı bölmə serverdə render olunub (SEO), JS-i isə hələ yüklənməyib.
  await expect(page.locator('#faq details').first()).toBeAttached();
});
