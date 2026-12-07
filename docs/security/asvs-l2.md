# Təhlükəsizlik baxışı — OWASP ASVS 5.0, Level 2

- **Task:** E20-T01
- **Tarix:** 2026-12-07
- **Əhatə:** `Qonaqet.Api`, `Qonaqet.Integration.Api`, `Qonaqet.Worker`, veb (`landing` SSR, `business-portal`, `admin` + `web/tools/serve/portal-server.mjs`), deploy (`deploy/`).
  Mobil tətbiq ayrıca MASVS baxışı tələb edir və bu sənədə daxil deyil.
- **Metod:** ASVS 5.0 fəsilləri üzrə kod oxuma və avtomatik testlər. Hər sətirdə sübut kimi test və ya kod göstərilir.
  Tələb ID-ləri fəsil səviyyəsindədir; ayrı-ayrı tələblər fəsil daxilində qruplaşdırılıb.

Status: ✅ ödənilir · 🔧 bu baxışda düzəldildi · ⚠️ qəbul edilmiş risk (ADR 0012) · — tətbiq olunmur

## Tapıntılar (bu baxışda düzəldildi)

| # | Tapıntı | Təsir | Düzəliş | Sübut |
|---|---|---|---|---|
| F1 | Proxy arxasında API klient IP-sini görmürdü: landing və portal serverləri `/api`-ni ötürür, rate limit və audit `RemoteIpAddress`-dən istifadə edir. Bütün ziyarətçilər bir IP limitini bölüşürdü (OTP limitini bir nəfər hamı üçün tükədə bilərdi), IP-yə görə limit isə faktiki işləmirdi. | Giriş üçün DoS, brute-force limitlərinin zəifləməsi | Node proxy-ləri `X-Forwarded-For`/`-Proto` əlavə edir; API yalnız `ReverseProxy:KnownNetworks` CIDR-lərindən gələn hop-lara inanır (sağdan sola, ən çox 3 hop) | `SecurityHardeningTests.Forwarded_for_*`, `forwarded.spec.ts`, `portal-server.test.mjs` |
| F2 | Hədiyyə webhook-u SSRF-ə açıq idi: sandbox client `http://` URL verə bilirdi, ünvan yoxlanmırdı, cavabın ilk 500 simvolu portalın çatdırılma logunda göstərilirdi; cavab bütövlükdə yaddaşa oxunurdu. | Daxili servislərə (Mongo, Valkey, metadata 169.254.169.254) sorğu və cavabın oxunması | `OutboundAddressPolicy`: socket açılarkən DNS-dən sonra yalnız ictimai ünvanlar (rebinding və yönləndirmə keçmir), proxy-siz, redirect-siz; cavabdan ən çox 500 simvol oxunur. Development-də `Webhooks:AllowPrivateNetworks` default açıqdır (lokal echo) | `SecurityHardeningTests.Only_public_addresses_*`, `Webhook_handler_refuses_*` |
| F3 | Staging/prod-da sirlər startda yoxlanmırdı: çatışmayan sirr yalnız ilk istifadədə xəta verirdi, compose-un `qonaqet-dev-only-*` defoltları isə səssizcə qəbul olunurdu. | Proqnozlaşdırıla bilən imza/HMAC açarları (JWT saxtalaşdırma, QR saxtalaşdırma, FIN hash-lərinin açılması) | `ProductionSecretsGuard` (ilk hosted service): Development-dən başqa mühitdə 5 açar məcburi, ≥ 32 simvol, fərqli, `dev-only`-siz; infrastruktur sirləri `dev-only` ola bilməz. Mesajda yalnız açar adları | `SecurityHardeningTests.Guard_*`, `Api_host_refuses_to_start_*` |
| F4 | API cavablarında təhlükəsizlik başlıqları yox idi (`nosniff`, frame qadağası, keş). | Şəxsi JSON cavablarının ara keşlərdə qalması, MIME sniffing | `SecurityHeadersMiddleware`: `nosniff`, `X-Frame-Options: DENY`, `CSP: default-src 'none'; frame-ancestors 'none'`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store` (cavab öz keş başlığını qoymayıbsa) | `SecurityHardeningTests.Api_responses_carry_security_headers`, `Partner_api_*` |
| F5 | Portallarda CSP yox idi, refresh token isə `localStorage`-dadır. | XSS olarsa sessiyanın oğurlanması | `portal-server.mjs` CSP: `script-src 'self'` + index.html-in daxili skriptinin SHA-256-sı, `object-src 'none'`, `frame-ancestors 'none'`, `connect-src 'self'`. Hər iki portal build-i CSP ilə yoxlanıb (pozuntu yoxdur) | `portal-server.test.mjs` "CSP" |

Qalan risklər (landing CSP, HttpOnly refresh cookie, Valkey fail-open, HS256, access token geri çağırılması, HSTS ingress-də): **ADR 0012**.

## V1 · Kodlaşdırma və sanitizasiya

| Mövzu | Status | Sübut |
|---|---|---|
| HTML çıxışı kontekstə uyğun escape olunur | ✅ | Angular şablonları; `bypassSecurityTrust*` yalnız `landing/src/app/gift/business-map.ts` (URL rəqəmlərdən qurulur). Email şablonları: öz `{{placeholder}}` mühərriki HTML-encode edir (`EmailTemplateTests`) |
| NoSQL/SQL injection | ✅ | Mongo yalnız `MongoDB.Driver` builder/filter-ləri; Postgres EF Core parametrli sorğular; raw SQL yalnız sabit mətnlər (`ON CONFLICT` upsert) |
| CSV injection | ✅ | Öz RFC 4180 writer-i; ixrac sütunları şəxsi məlumat daşımır (`BusinessReportTests`, `CorporateReportTests`) |

## V2 · Validasiya və biznes məntiqi

| Mövzu | Status | Sübut |
|---|---|---|
| Hər əmr server tərəfdə yoxlanır | ✅ | `ValidationBehavior` + `IValidator<T>`; DTO-larda DataAnnotations; model binding xətaları `validation_failed` |
| Məbləğlər yalnız serverdə hesablanır | ✅ | `CreateGiftHandler`, donation əmrləri; klient məbləği qəbul edilmir (`CreateGiftTests`) |
| Paralel təhvildə qalıq mənfiyə düşmür | ✅ | Şərti `FindOneAndUpdate` + `version` (`GiftRedemptionTests`, `ClaimRedemptionTests`); yük testi E20-T02 |
| Avtomatlaşdırmaya qarşı limitlər (OTP, claim, link, təhvil, ödəniş) | ✅ | `RateLimitCoverageTests` (həssas endpoint-lərin siyahısı), `RateLimitPolicies`; domen limitləri: OTP 15 dəq-də 3 göndərmə, 5 cəhd; claim: 1 aktiv, gündə 1 təklif |
| İdempotentlik (pul hərəkəti) | ✅ | `Idempotency-Key` (`IdempotencyBehavior`, `PartnerIdempotencyFilter`; `PartnerIdempotencyTests`) |

## V3 · Veb frontend

| Mövzu | Status | Sübut |
|---|---|---|
| Portallarda CSP | 🔧 | F5 |
| Landing-də CSP | ⚠️ | ADR 0012 R1 |
| Clickjacking | ✅ | `X-Frame-Options: DENY` landing, portallar, API (`portal-server.test.mjs`, F4) |
| Bearer link (`/g/:token`) sızmır | ✅ | `Referrer-Policy: no-referrer`, `no-store`, `noindex` (`landing/src/server.ts`); log/trace-də maskalanır (`ObservabilityTests`) |
| Sessiya token-inin saxlanması | ⚠️ | `localStorage` + CSP; ADR 0012 R2 |

## V4 · API və veb servis

| Mövzu | Status | Sübut |
|---|---|---|
| Xəta cavabları daxili məlumat vermir | ✅ | `UnhandledExceptionHandler`: prod-da yalnız `code` + `traceId` (`ErrorHandlingTests.Unhandled_exception_in_production_*`) |
| Content-Type və cavab başlıqları | 🔧 | F4 |
| OpenAPI yalnız Development-də | ✅ | `WebHostExtensions.UseQonaqetWeb` |
| Partner API-də hər çağırış audit olunur | ✅ | `PartnerAuditMiddleware` |

## V5 · Fayllar

| Mövzu | Status | Sübut |
|---|---|---|
| Tip məzmundan yoxlanır (magic bytes), ölçü limiti | ✅ | `FileContentSniffer`, `FileUploader` (məqsədə görə tip və ölçü siyasəti) |
| Obyekt açarı dəyişməz, klient açar seçmir; silinmiş fayl verilmir | ✅ | `S3FileStorage`, `files` metadata, `FileAccessRules` |
| Şəxsi fayllar (verifikasiya sənədləri) yalnız sahibi/admin | ✅ | `FileAccessRules.CanRead` |

## V6 · Autentifikasiya

| Mövzu | Status | Sübut |
|---|---|---|
| Email OTP: 6 rəqəm, 10 dəq, 5 cəhd, 15 dəq-də 3 göndərmə; kod hash-lənir, sabit vaxtlı müqayisə | ✅ | `OtpPolicy`, `HmacSecretHasher.Verify` (`FixedTimeEquals`), `OtpTests` |
| Hesab mövcudluğu cavabdan bilinmir | ✅ | `otp/send` həmişə eyni cavab (`OtpTests`) |
| Partner: client credentials, secret hash-lə saxlanılır, 24 s rotasiya | ✅ | `PartnerAuthTests` |
| Brute-force limiti real klient IP-si ilə | 🔧 | F1 |

## V7 · Sessiyalar

| Mövzu | Status | Sübut |
|---|---|---|
| Refresh token: 32 bayt, hash-lə saxlanılır, hər istifadədə rotasiya, təkrar istifadə bütün sessiyaları bağlayır | ✅ | `RefreshToken`, `SessionTests` |
| Çıxış, hesab silinməsi və bloklama sessiyaları bitirir | ✅ | `SessionTests`, `AuthorizationBehavior` (`RequiresActiveAccount`) |
| Access token geri çağırılması | ⚠️ | 15 dəq ömür; ADR 0012 R5 |

## V8 · Avtorizasiya

| Mövzu | Status | Sübut |
|---|---|---|
| Default olaraq rədd: `[PublicRequest]` olmayan hər əmr autentifikasiya tələb edir | ✅ | `AuthorizationBehavior`; `ConventionTests.Controllers_leave_authorization_to_the_pipeline` |
| Resurs yoxlaması (işçi bu biznesə aiddir, client bu biznesə bağlıdır) | ✅ | handler-lərdə; `StaffMembershipTests`, `PartnerRedemptionTests` |
| Tərəflər arası şəxsi məlumat sızmır (biznes ↔ alan/göndərən, donor ↔ alan, korporativ ↔ şəxs) | ✅ | `GiftRedemptionTests`, `PartnerRedemptionTests`, `BusinessRedemptionsTests`, `BusinessReportTests`, `SocialPrivacyTests`, `DonorAttributionTests`, `CorporateReportTests`, `LeaderboardApiTests`, `PublicGiftTests` (hamısı `Assert.DoesNotContain` ilə) |
| Həssas kateqoriya adı biznesə göstərilmir ("Qonaq") | ✅ | `SocialPrivacyTests` |
| Silinmiş qeydlər yalnız admin sorğularında | ✅ | `SourceScanTests.Source_tree_reads_deleted_records_only_in_admin_features` |

## V9 · Özünü təsdiqləyən token-lər (JWT)

| Mövzu | Status | Sübut |
|---|---|---|
| Alqoritm sabitdir (`HS256`), issuer/audience/ömür yoxlanır, saat fərqi 30 s | ✅ | `Jwt.cs`, `PartnerJwt.cs` (`ValidAlgorithms`) |
| App və partner token-ləri bir-birinin yerinə keçmir | ✅ | ayrıca audience (`qonaqet-app` / `qonaqet-partner`), `PartnerAuthTests` |
| Token-də şəxsi məlumat yoxdur | ✅ | yalnız `sub` + rollar (`JwtAccessTokenIssuer`) |
| Simmetrik açar | ⚠️ | ADR 0012 R4 |

## V10 · OAuth

| Mövzu | Status | Sübut |
|---|---|---|
| Client credentials token endpoint-i `no-store`, scope-lar yoxlanır | ✅ | `OAuthController`, `PartnerAuthTests` |
| Digər axınlar (authorization code, OIDC) | — | istifadə olunmur |

## V11 · Kriptoqrafiya

| Mövzu | Status | Sübut |
|---|---|---|
| Yalnız .NET-in standart primitivləri: HMAC-SHA256, AES-256-GCM, `RandomNumberGenerator` | ✅ | `IdentityServices`, `AesSecretSealer`, `GiftLinkTokens`, `RedemptionCodes` |
| FIN heç vaxt açıq saxlanmır (HMAC, ayrıca açar) | ✅ | `FinHashTests` |
| QR imzası ayrıca açarla, sabit vaxtlı müqayisə | ✅ | `RedemptionCodes` |
| Açarların gücü və ayrılığı mühitdə məcburidir | 🔧 | F3 |

## V12 · Təhlükəsiz kommunikasiya

| Mövzu | Status | Sübut |
|---|---|---|
| Xarici trafikdə TLS, HSTS | ⚠️ | ingress-də (ADR 0012 R6, E20-T06) |
| Çıxan sorğular: Payriff `https://api.payriff.com`, webhook-lar yalnız HTTPS (sandbox istisna) və ictimai ünvana | 🔧 | `PayriffGateway`, `WebhookSubscription.IsValidUrl`, F2 |
| Webhook imzası: `HMAC(secret, timestamp + "." + body)`, 5 dəq pəncərə | ✅ | `PartnerWebhookTests`, `docs/integration-guide.md` |

## V13 · Konfiqurasiya

| Mövzu | Status | Sübut |
|---|---|---|
| Sirlər kodda və image-də deyil; yalnız mühitdən | ✅ | `appsettings*.json`-da sirr yoxdur; `.dockerignore` `deploy/env/.env`-i çıxarır; GitHub secret scanning + push protection (`docs/github-setup.md`) |
| Staging/prod-da dev sirləri ilə qalxmaq mümkün deyil | 🔧 | F3 |
| Proxy etibarı açıq konfiqurasiyadır | 🔧 | F1 (`ReverseProxy:KnownNetworks`) |
| Asılılıqlar: allowlist, SHA-pinli Actions, Dependabot, CodeQL | ✅ | `dependency-guard.yml`, `codeql.yml`, ADR 0003 |
| Konteynerlər non-root, pinli image-lər | ✅ | `backend.Dockerfile` (chiseled, `app`), `web.Dockerfile` (`node`) |

## V14 · Məlumatların qorunması

| Mövzu | Status | Sübut |
|---|---|---|
| Şəxsi API cavabları keşlənmir | 🔧 | F4 (`Cache-Control: no-store`) |
| Heç nə fiziki silinmir; hesab silinməsi soft delete + giriş bloku | ✅ | `SourceScanTests.Source_tree_has_no_hard_deletes`; E20-T07 məxfilik siyasəti |
| Hədiyyə link token-i yalnız müvəqqəti şifrəli nüsxədə | ✅ | ADR 0007 |

## V15 · Təhlükəsiz kodlaşdırma və arxitektura

| Mövzu | Status | Sübut |
|---|---|---|
| Qat qaydaları, controller-lərdə məntiq yoxdur | ✅ | `LayerDependencyTests`, `ConventionTests` |
| Kateqoriya koduna görə budaqlanma yoxdur | ✅ | `SourceScanTests.Source_tree_never_branches_on_a_category_code` |
| Mass assignment | ✅ | hər use case öz açıq command/DTO-su ilə; entity birbaşa bind olunmur |

## V16 · Loglama və xətalar

| Mövzu | Status | Sübut |
|---|---|---|
| Token, OTP, FIN, kart, email, IBAN loglanmır | ✅ | `RedactingJsonConsoleFormatter` (ad əsaslı maskalama), `SensitivePathRedactor` (`/public/gifts/{token}`, `/g/{token}` log və trace-də `***`); OTP yalnız Development-də (`EmailOtpSender`); `ObservabilityTests.Sensitive_values_never_reach_the_output` |
| Exception mesajı loga yazılmır (şəxsi məlumat daşıya bilər) | ✅ | `UnhandledExceptionHandler` yalnız tip + trace id |
| Təhlükəsizlik hadisələri izlənir | ✅ | `audit_logs` (soft delete/restore, admin, partner çağırışları); xəbərdarlıqlar E20-T05 |

## V17 · WebRTC

— istifadə olunmur (kassa kamerası yalnız lokal `getUserMedia`).
