# App Links / Universal Links (E14-T09)

`{PublicBaseUrl}/g/:token` linki tətbiq quraşdırılıbsa tətbiqdə (`/g/:token` marşrutu), quraşdırılmayıbsa
brauzerdə landing-in public hədiyyə səhifəsində açılır (E19-T02). İkinci hal üçün tətbiqdə heç nə lazım deyil:
doğrulanmamış və ya tətbiqi olmayan cihazda OS linki brauzerə verir.

| Flavor | Host | Android paket | iOS bundle |
|---|---|---|---|
| dev | `dev.qonaqet.az` | `az.qonaqet.app.dev` | `az.qonaqet.app.dev` |
| staging | `staging.qonaqet.az` | `az.qonaqet.app.staging` | `az.qonaqet.app.staging` |
| prod | `qonaqet.az` | `az.qonaqet.app` | `az.qonaqet.app` |

Tətbiq tərəfi:
- Android: `AndroidManifest.xml`-də `autoVerify` intent-filter, host `appLinkHost` manifest placeholder-indən (flavor).
- iOS: `Runner.entitlements` → `applinks:$(APP_LINK_HOST)` (build setting, flavor-a görə), `FlutterDeepLinkingEnabled`.

Sayt tərəfi (landing, E19-T11): landing-in SSR serveri bu iki faylı **redirect-siz**, `application/json` ilə verir və
onları hər mühitdə **mühit dəyişənlərindən** qurur (`web/projects/landing/src/well-known.ts`; repoda sirr yoxdur):
- `https://<host>/.well-known/assetlinks.json` (format: [assetlinks.json](assetlinks.json))
- `https://<host>/.well-known/apple-app-site-association` (format: [apple-app-site-association](apple-app-site-association); yalnız `/g/*`)

| Dəyişən | Nə | Nümunə |
|---|---|---|
| `APP_LINKS_ANDROID_PACKAGE` | flavor-un paket adı (default `az.qonaqet.app`) | `az.qonaqet.app.staging` |
| `APP_LINKS_ANDROID_SHA256` | Play App Signing (və istəyə görə upload) sertifikatının SHA-256-sı, vergüllə | `AB:CD:…` (32 bayt) |
| `APP_LINKS_APPLE_TEAM_ID` | Apple Developer Team ID (10 simvol) | `ABCDE12345` |
| `APP_LINKS_APPLE_BUNDLE_ID` | flavor-un bundle ID-si (default `az.qonaqet.app`) | `az.qonaqet.app.staging` |

Dəyər yoxdursa (və ya formatı səhvdirsə — server başlayanda xəbərdarlıq yazır) fayllar etibarlı, amma boş JSON-dur:
heç bir tətbiq təsdiqlənmir və `/g/:token` brauzerdə public hədiyyə səhifəsini açır. Bu repodakı iki fayl yalnız formatın nümunəsidir.

Yoxlama: `adb shell pm get-app-links az.qonaqet.app` (Android), iOS-da Notes-a linki yazıb uzun basmaq.
