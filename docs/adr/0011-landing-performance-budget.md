# 0011 — Landing performansı: CI-da öz büdcə testimiz, Lighthouse əl ilə

- **Status:** Accepted
- **Tarix:** 2026-12-07
- **Qərar verən:** repo sahibi (E19 tapşırığı üzrə)
- **Əlaqəli:** E19-T09, `ci-web.yml`, `web/e2e/landing-perf.spec.ts`

## Kontekst

`CLAUDE.md` landing üçün "Lighthouse ≥ 90 (mobil), dörd kateqoriyada" tələb edir, E19-T09 isə ölçünün CI-da
yoxlanmasını və reqressiyada build-in qırılmasını istəyir. `lighthouse` npm paketi (Google) `docs/dependencies/allowlist.json`-da
yoxdur; npm üçün allowlist açıq siyahıdır və paket əlavə etmək ADR + `dependency-approved` etiketi tələb edir. Lighthouse-un
keçid asılılıqları da çoxdur (Sentry, Puppeteer-core və s.).

## Nəzərdən keçirilən variantlar

| Variant | Üstünlük | Çatışmazlıq |
|---|---|---|
| A. `lighthouse`-u allowlist-ə əlavə etmək, CI-da işlətmək | Dəqiq Lighthouse balı | Yeni böyük asılılıq ağacı; simulyasiya olunmuş bal CI maşınında səs-küylüdür (eyni build ±8 bal) — flaky |
| B. Öz Playwright büdcə testimiz + Angular build büdcələri; Lighthouse release-dən əvvəl əl ilə | Asılılıq yoxdur; deterministik; Lighthouse-un bal verdiyi səbəbləri birbaşa yoxlayır | Balın özü CI-da ölçülmür |

## Qərar

**B.**

- `web/e2e/landing-perf.spec.ts` (Pixel 7 emulyasiyası) hər PR-da:
  - CLS = 0 (`layout-shift` PerformanceObserver) əsas səhifələrdə;
  - hidrasiya zamanı API sorğusu yoxdur (transfer cache);
  - ana səhifənin ilkin JS-i sıxılmış ≤ 140 kB, bütün JS brotli/gzip ilə, lottie ilk yükləmədə gəlmir;
  - UI şrifti (Manrope) preload olunur, bütün şriftlər `font-display: optional` (şrift dəyişəndə layout sürüşmür);
  - əsas a11y/SEO: `lang="az"`, bir `h1`, description, canonical, mütləq `og:image`, `img[alt]`, adlı link/düymələr, label-li sahələr.
- `angular.json` landing build büdcəsi: ilkin bundle xəbərdarlıq 420 kB, xəta 450 kB (xam).
- Lighthouse (mobil) release-dən əvvəl `npx lighthouse` ilə repo-dan kənarda əl ilə işlədilir; nəticələr PR/release qeydinə yazılır.

## Nəticələr

- Müsbət: yeni asılılıq yoxdur; reqressiyalar (layout shift, böyüyən bundle, sıxılmanın itməsi, transfer cache-in qırılması) build-i qırır.
- Mənfi / qəbul edilən risk: Lighthouse balının özü CI-da görünmür; büdcə testi onun yerinə səbəbləri yoxlayır.
- `CLAUDE.md`-də dəyişməli olan sətir(lər): yoxdur.

## Yenidən baxış

Lighthouse allowlist-ə əlavə olunarsa və ya CI-da stabil (devtools throttling ilə) ölçmək mümkün olarsa.
