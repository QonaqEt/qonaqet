# QONAQET — veb workspace

Angular CLI multi-project workspace (`ng new --create-application=false`, **Nx yoxdur**). Angular 22: standalone
komponentlər, signals, yeni control flow (`@if`/`@for`), zoneless (`provideZonelessChangeDetection`, zone.js yoxdur).

| Layihə | Növ | Nədir |
|---|---|---|
| `projects/business-portal` | app | Xidmət təchizatçıları portalı (E17) |
| `projects/admin` | app | Admin + korporativ portal (E18) |
| `projects/landing` | app | Public sayt; SSR E19-T01-də gəlir |
| `projects/ui` | lib | Öz UI kitabxanamız (UI qaydaları gələnə qədər yalnız skelet köməkçiləri) |
| `projects/design-tokens` | lib | `/design-tokens` → CSS dəyişənləri (`--qn-*`) + qlobal əsas stil |
| `projects/api-client` | lib | OpenAPI-dan yaradılan tipli client (E17-T02) |
| `projects/auth` | lib | Email + OTP, token-lər, rol guard-ları (E17-T03) |
| `projects/util` | lib | Pul (qəpik → ₼), Bakı vaxtı |

Paylaşılan layihələr `@qonaqet/<ad>` kimi import olunur: `tsconfig.json` → `paths` mənbəyə göstərir, ayrıca
ng-packagr build-i yoxdur.

## Əmrlər

```bash
(cd ../design-tokens && npm ci && npm run build)   # tokens.css generasiya olunur (git-də deyil)
npm ci
npm run lint            # tools/lint: hard-code rəng/şrift, NgModule, *ngIf, zone.js qadağası
npm test -- --watch=false   # ng test: bütün app və lib-lər (Vitest + jsdom, ADR 0009)
npx ng build business-portal
npx playwright test     # e2e smoke: üç app-ın build-i üzərində (tools/e2e/static-server.mjs)
```

## API client (E17-T02)

`projects/api-client/openapi/app-v1.json` backend-in "QONAQET API v1" sənədinin snapshot-ıdır. Öz generatorumuz
(`tools/openapi-gen`, Node + TypeScript, asılılıqsız) ondan `projects/api-client/src/generated/`-i yaradır:
tipli interfeyslər (`models.ts`) və tag başına `HttpClient` servisləri (`AuthApi`, `BusinessPanelApi`, …).
Generated kod git-də deyil; `npm run generate:api` (lint/test/build/start-dan əvvəl avtomatik) və CI onu yenidən yaradır.

API dəyişəndə backend testi `AppOpenApiSnapshotTests` qırılır; snapshot-ı yeniləmək üçün:

```bash
cd backend && QONAQET_OPENAPI_UPDATE=1 dotnet test --project tests/Qonaqet.IntegrationTests -- --filter-class "*AppOpenApiSnapshotTests"
```

Snapshot yenilənəndə veb kodu dəyişən tiplərə uyğun gəlmirsə, veb build-i tip xətası ilə qırılır.

## Giriş və rollar (E17-T03)

`@qonaqet/auth`: `OtpLogin` (email → 6 rəqəmli kod → yeni istifadəçidə ad), `AuthService` (signals: sessiya, istifadəçi, rollar),
`authInterceptor` (Bearer token; bitməyə 30 s qalanda və ya 401-də refresh rotasiyası, eyni anda gələn sorğular tək refresh-i
paylaşır; refresh uğursuzdursa sessiya bağlanır və `/login?returnUrl=…`-a qaytarılır), `roleGuard(...roles)`, `guestGuard`.
`business-portal`-da bölmələr və onları görən rollar `src/app/navigation.ts`-dədir; səhifələr hələ skeletdir.
Dev-də `ng serve business-portal` `/api`-ni `http://localhost:5080`-ə ötürür (`proxy.conf.json`).

Lokal Chromium başqa versiyadırsa: `PW_CHROMIUM_PATH=/yol/chromium npx playwright test`.

## Qaydalar

- Rənglər və şriftlər yalnız `var(--qn-…)` ilə; lint hex/rgb()/şrift adını tutur.
- UI qaydaları (`CLAUDE.md` → "Angular UI guidelines") gələnə qədər komponent kitabxanası quraşdırılmır və son ekranlar qurulmur.
- Yeni npm paketi: ADR + `docs/dependencies/allowlist.json` + `dependency-approved` label.
