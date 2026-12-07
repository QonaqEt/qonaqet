# Açıq qeydlər (follow-ups)

Bağlanmış epic-lərdən qalan, bilərəkdən sonraya saxlanmış işlər. Bunlar bloklayıcı deyil; hər biri götürüləndə
`docs/epics`-də öz task-ı ilə işlənir (CLAUDE.md, "Work management"). Bağlananda sətir buradan silinmir,
"Həll olunub" sütunu doldurulur.

| # | Mənbə | Qeyd | Nə lazımdır | Task / ADR | Həll olunub |
|---|---|---|---|---|---|
| 1 | E19-T09 | **Lighthouse CI-da işləmir.** `lighthouse` paketi allowlist-də deyil; CI-da onun səbəblərini yoxlayan öz Playwright büdcə testimiz (`web/e2e/landing-perf.spec.ts`) işləyir. Son əl ilə ölçmə: dörd səhifədə 91–96, CLS 0. | Hər release-dən əvvəl Lighthouse-u (mobil) əl ilə işlətmək və nəticəni release qeydinə yazmaq. | ADR 0011 | — |
| 2 | E19-T11 | **App Links / Universal Links dəyərləri boşdur.** Landing `/.well-known/assetlinks.json` və `apple-app-site-association`-u `APP_LINKS_*` mühit dəyişənlərindən qurur; dev-də SHA-256 və Team ID boşdur. | Staging/prod mühitində `APP_LINKS_ANDROID_PACKAGE`, `APP_LINKS_ANDROID_SHA256` (Play App Signing sertifikatı), `APP_LINKS_APPLE_TEAM_ID`, `APP_LINKS_APPLE_BUNDLE_ID` doldurulmalıdır (`mobile/deep-links/README.md`). | E20-T06: yer `deploy/prod/web.env.example`, addımlar `docs/runbooks/deploy.md` → "İlk deploy" 4; real dəyərlər Play Console və Apple Developer hesablarından gəlir | — |
| 3 | E19-T07 | **Saytdan gələn müraciətlər admin-də görünmür.** "Partnyor ol" və "Əlaqə" formaları `inquiries` kolleksiyasına yazılır, amma admin portalında siyahı yoxdur. | Admin siyahısı, "İşləndi" əməliyyatı, istəyə bağlı email bildirişi. | E18-T07 (todo) | — |
| 4 | E20-T01 | **Landing-də Content-Security-Policy yoxdur.** SSR hidrasiyası daxili skriptlər yazır; nonce lazımdır. | SSR serverində hər sorğuya nonce + Angular `CSP_NONCE`. | ADR 0012 | — |
| 5 | E20-T01 | **Veb portallarda refresh token `localStorage`-dadır.** Portallara sərt CSP qoyuldu (XSS-də yad skript işləmir), amma HttpOnly cookie daha güclüdür. | API-də cookie əsaslı refresh (SameSite=Strict) + CSRF qorunması. | ADR 0012 | — |
| 6 | E20-T07 | **Hüquqi mətnlər hüquqşünas tərəfindən yoxlanmayıb.** `/mexfilik` və `/istifade-sertleri` platformanın faktiki davranışına əsasən yazılıb; layihə sahibi ayrıca təsdiqdən imtina etdi. Hüquqi şəxsin adı, VÖEN-i və ünvanı mətndə yoxdur, `privacy@qonaqet.az` qutusu hələ açılmalıdır. | Hüquqşünas yoxlaması ("Fərdi məlumatlar haqqında" Qanun, istehlakçı hüquqları); hüquqi şəxs rekvizitlərini `web/projects/landing/src/app/legal/` səhifələrinə əlavə etmək; email qutusunu yaratmaq. | — | — |
