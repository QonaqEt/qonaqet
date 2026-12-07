# 0012 — Təhlükəsizlik baxışı (ASVS L2): qəbul edilən qalıq risklər

- **Status:** Accepted
- **Tarix:** 2026-12-07
- **Qərar verən:** repo sahibi (E20-T01 üzrə)
- **Əlaqəli:** E20-T01, `docs/security/asvs-l2.md`, `docs/follow-ups.md`

## Kontekst

E20-T01 OWASP ASVS 5.0 Level 2 üzrə baxışı tələb edir: hər açıq tapıntı ya düzəlməli, ya da ADR ilə qəbul
edilməlidir. Baxışda beş tapıntı düzəldildi (bax: `docs/security/asvs-l2.md`, "Tapıntılar"). Aşağıdakılar bu
mərhələdə düzəldilmir; risk, onu azaldan tədbirlər və yenidən baxma şərti burada yazılıb.

## Qərar

| # | Risk | Niyə indi düzəldilmir | Azaldan tədbirlər | Yenidən baxış |
|---|---|---|---|---|
| R1 | **Landing-də CSP yoxdur.** | Angular SSR hidrasiyası (event replay, transfer state) daxili skript yazır; hash ilə bağlamaq olmur, hər sorğuya nonce və `CSP_NONCE` lazımdır. Landing-də istifadəçi sessiyası yalnız "Hesabıma əlavə et" anında yaranır. | Angular şablonları avtomatik escape edir; `bypassSecurityTrust*` yalnız rəqəmlərdən qurulan OSM URL-ində (`business-map.ts`); `X-Frame-Options: DENY`, `nosniff`; `/g/*` `no-store`, `no-referrer`, `noindex`. | `docs/follow-ups.md` #4; prod-dan əvvəl arzu olunan |
| R2 | **Portallarda refresh token `localStorage`-dadır.** | HttpOnly cookie API-də yeni auth axını və CSRF qorunması tələb edir (mobil tətbiq token-lə qalır). | Portallara sərt CSP qoyuldu (`script-src 'self'` + daxili skriptin SHA-256-sı): XSS olsa belə yad skript işləmir. Access token 15 dəq; refresh rotasiyası, təkrar istifadədə bütün sessiyalar bağlanır. | `docs/follow-ups.md` #5 |
| R3 | **Rate limit Valkey əlçatmaz olanda fail-open-dir.** | Valkey ikinci dərəcəli store-dur (CLAUDE.md: "never a source of truth"); onun düşməsi girişi və təhvili dayandırmamalıdır. | OTP üçün Mongo-da ayrıca limitlər (15 dəq-də 3 göndərmə, 5 cəhd); təhvil kodları HMAC imzalıdır; hər fail-open hadisəsi loglanır (`Valkey əlçatan deyil: … fail-open`) və E20-T05 xəbərdarlığına düşür. | E20-T05 xəbərdarlıqları ilə birlikdə |
| R4 | **JWT HS256, açar API və Partner API arasında ortaqdır.** | Hər iki host eyni etibar zonasıdır, eyni prosesdən idarə olunur; asimmetrik açar infrastrukturu (KMS) hələ yoxdur. | Açar ≥ 32 bayt, `ProductionSecretsGuard` dev açarını və təkrarı rədd edir; `ValidAlgorithms = HS256`, issuer/audience yoxlanır, saat fərqi 30 s; partner token-in ayrıca audience-i var. | KMS/secret store qurulanda (E20-T06) |
| R5 | **Access token 15 dəqiqə ərzində geri çağırıla bilmir.** | Stateless JWT. | Bloklanmış istifadəçi `RequiresActiveAccount` olan bütün əmrlərdə hər sorğuda yoxlanır; refresh token dərhal ləğv olunur. | — |
| R6 | **HSTS və TLS API/landing-də deyil, ingress-dədir.** | TLS ingress-də bitir; konteynerlər daxili şəbəkədə HTTP danışır. | E20-T06 deploy sənədi ingress-də `Strict-Transport-Security: max-age=31536000; includeSubDomains` və HTTP→HTTPS yönləndirməsini məcburi edir. | E20-T06 |

## Nəticələr

- Müsbət: qalan risklər açıq yazılıb, hər birinin sahibi və yenidən baxma nöqtəsi var.
- Mənfi / qəbul edilən risk: R1 və R2 prod-dan əvvəl bağlanmasa, XSS zəifliyi olarsa təsiri daha böyük olar.
- `CLAUDE.md`-də dəyişməli olan sətir(lər): yoxdur.
