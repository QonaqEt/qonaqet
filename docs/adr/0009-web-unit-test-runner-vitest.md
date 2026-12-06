# 0009 — Veb unit test runner: Vitest + jsdom (Angular CLI standartı)

- **Status:** Accepted (repo sahibi, 2026-12-06)
- **Tarix:** 2026-12-06
- **Qərar verən:** repo sahibi
- **Əlaqəli:** E17-T01, `ci-web.yml`

## Kontekst

`CLAUDE.md` → "Dependency policy" npm üçün "the Angular CLI default test runner"-ə icazə verir, amma
`docs/dependencies/allowlist.json`-da onun paket adı yox idi. Angular 21-dən bəri CLI-nin standart unit test
runner-i **Vitest**-dir (`@angular/build:unit-test` builder-i); Node mühitində DOM üçün builder `jsdom` və ya
`happy-dom` gözləyir. Hər ikisi workspace-in **birbaşa** dev asılılığı olmalıdır (`ng new` belə yaradır).

## Nəzərdən keçirilən variantlar

| Variant | Üstünlük | Çatışmazlıq |
|---|---|---|
| A. Vitest + jsdom | `ng new`-in standartı; Angular komandası rəsmi dəstəkləyir; jsdom çox-maintainer-li (6), WHATWG mühitinə ən yaxın | İki yeni birbaşa paket |
| B. Vitest + happy-dom | Daha sürətli | Əsasən tək maintainer — siyasətə ziddir |
| C. Vitest browser rejimi (Playwright) | Real brauzer | `@vitest/browser-playwright` əlavə paketi, CI-da daha yavaş |
| D. Karma + Jasmine | Köhnə standart | Angular-da köhnəlib (deprecated) |

## Qərar

**A.** `web/package.json` → `vitest`, `jsdom` (dev). Hər ikisi MIT lisenziyalıdır; keçid asılılıqları
`dependency-review-action` ilə yoxlanılır (ADR 0003). `tslib` əlavə edilmir: `importHelpers: false`.

Lint üçün də xarici paket götürülmür (`eslint` allowlist-də yoxdur): `web/tools/lint` öz qaydalarımızdır
(hard-code rəng/şrift yoxdur, standalone + yeni control flow, zoneless).

## Nəticələr

- Müsbət: CLI ilə eyni yol; `ng test` bütün app və paylaşılan layihələri işlədir.
- Mənfi / qəbul edilən risk: Vitest major yeniləmələri Angular-ın dəstəklədiyi diapazona bağlıdır (`@angular/build` peer).
- `CLAUDE.md`-də dəyişməli olan sətir(lər): yoxdur ("the Angular CLI default test runner" artıq var).

## Yenidən baxış

Angular CLI standart test runner-ini dəyişəndə.
