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

Sayt tərəfi (landing, E19-T11) bu iki faylı **redirect-siz**, `application/json` ilə verməlidir:
- `https://<host>/.well-known/assetlinks.json` ← [assetlinks.json](assetlinks.json)
- `https://<host>/.well-known/apple-app-site-association` ← [apple-app-site-association](apple-app-site-association)

Yer tutucular: `<RELEASE_SIGNING_SHA256>` — Play App Signing sertifikatının SHA-256-sı (release imzası E20-də),
`<APPLE_TEAM_ID>` — Apple Developer hesabının Team ID-si. Hər flavor üçün paket/bundle adı cədvəldəki kimidir.

Yoxlama: `adb shell pm get-app-links az.qonaqet.app` (Android), iOS-da Notes-a linki yazıb uzun basmaq.
