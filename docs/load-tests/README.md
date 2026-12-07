# Yük testləri (k6)

- **Task:** E20-T02
- **Skriptlər:** `deploy/load-tests/` (`seed.mjs`, `load.js`, `contention.js`, `verify.mjs`, `run.sh`)
- **Alət:** k6 — rəsmi `grafana/k6:1.8.3` image-i ilə işləyir. Kodumuza link olunmur və lock faylında deyil, ona görə
  allowlist-ə düşmür (alət kimi, Docker image-ləri kimi pinlənib; CLAUDE.md E20-də adı çəkilir).

## Hədəf yük və SLA

Bakı, ilk il. Ehtiyatlı fərziyyə: 300 partnyor biznes, nahar saatında biznes başına 20 təhvil → saatda ~6 000 təhvil
(≈ 1,7/s). Bayram günlərində (8 Mart, Novruz) hədiyyə alışı saatda bir neçə min. Hədəf bunun bir neçə qatıdır:

| Yol | Hədəf yük | SLA |
|---|---|---|
| Kassada təhvil: `POST business/{id}/redeem/preview` + `POST business/{id}/redeem` | **10 təhvil/s** (20 sorğu/s), 30 kassir | p95 < 300 ms, p99 < 800 ms, xəta < 1 % |
| Ödəniş: `POST gifts` (ödəniş yaranır) → kassa → `GET payments/{id}` sorğusu | **2 hədiyyə/s** eyni vaxtda | `POST gifts` p95 < 500 ms, p99 < 1 s; status p95 < 200 ms; ödəniş təsdiqi görünür p95 < 2 s; xəta < 1 % |
| Paralel təhvil: 30 kassa eyni anda eyni 10 hədiyyəni təhvil verir | hər hədiyyəyə 30 eyni anda cəhd | qalıq heç vaxt < 0; uğurlu təhvillərin cəmi = məbləğ − qalıq; gözlənilməz cavab 0 |

Bu ədədlər `load.js`-in threshold-larıdır: biri pozulsa k6 sıfırdan fərqli kodla çıxır.

Rate limit-lər yükün necə paylandığını müəyyən edir: təhvil işçi başına dəqiqədə 60 sorğudur (təxmin etməyə qarşı), ona görə
yük 30 kassirə bölünür (hər biri ~40 sorğu/dəq). Hər VU ayrı `X-Forwarded-For` ilə gəlir; API yük generatorunun şəbəkəsini
`ReverseProxy:KnownNetworks`-də tanıyır (E20-T01), beləcə real həyatdakı kimi hər klient öz IP limitinə düşür.

## Necə işləyir

1. **`seed.mjs`** hər şeyi real API ilə qurur: OTP ilə qeydiyyat (kod Mailpit-dən oxunur), biznes müraciəti və admin
   təsdiqi, kataloq, 30 işçi, 15 göndərən; 40 vauçer hədiyyə Fake gateway-də ödənir, Worker-in consumer-i onları
   `Scheduled` edir, çatdırılma job-u `Delivered` edir, QR kodları ictimai hədiyyə səhifəsindən götürülür.
   Yeganə birbaşa baza addımı ilk admin-in roludur (sistemdə admin yaradan API yoxdur).
2. **`load.js`** üç ssenari: `redeem` (sabit 10 iterasiya/s; hər iterasiya preview + 1 AZN təhvil; hər kassirin öz
   hədiyyəsi var, ona görə versiya toqquşması yoxdur), `payment` (sabit 2 hədiyyə/s) və hədəf yükdən 10 s sonra
   `contention` (30 VU × 10 hədiyyə, hər cəhd 20 AZN; 50 AZN-lik hədiyyədən ən çox 2-si keçə bilər). Teardown hər
   contention hədiyyəsinin qalığını API-dən yoxlayır.
3. **`verify.mjs`** bazada bütün 40 hədiyyə üçün yoxlayır: `remainingQepik ≥ 0` və `giftRedemptions`-dakı təhvillərin
   cəmi = `amountQepik − remainingQepik` (təhvil itməyib, artıq təhvil yoxdur).

```bash
docker compose -f deploy/docker-compose.yml --env-file deploy/env/.env up -d --wait   # Development stack
deploy/load-tests/run.sh                    # nəticə: docs/load-tests/<tarix>/
API=https://staging-api… DURATION=10m deploy/load-tests/run.sh
```

## Nəticələr

| Tarix | Mühit | Nəticə |
|---|---|---|
| 2026-12-07 | Lokal, bir maşın (4 vCPU, 15 GB): API və Worker Release build kimi host-da, Mongo/Postgres/Valkey/RabbitMQ/RustFS/Mailpit `docker-compose.yml`-dən; Fake ödəniş; 3 dəq | **Bütün threshold-lar keçdi.** Təhvil p95 18 ms (p99 31 ms), preview p95 10 ms, `POST gifts` p95 33 ms, status p95 5 ms, ödəniş təsdiqi p95 19 ms; hədəf ssenarilərdə 0 xəta (3 600 + 1 083 sorğu). Paralel təhvil: 300 cəhddən 20-si keçdi (10 hədiyyə × mümkün olan 2), 280-i `gift_changed`/`gift_insufficient_balance`, gözlənilməz cavab 0. Baza: 40 hədiyyə, 1 820 təhvil, 2 200 AZN, minimum qalıq 10 AZN, pozuntu yoxdur. [k6](./2026-12-07/k6.txt) · [JSON](./2026-12-07/k6-summary.json) · [verify](./2026-12-07/verify.json) |

### Qeydlər

- Ölçmə lokal maşındadır: şəbəkə gecikməsi yoxdur və bütün servislər bir hostu bölüşür. Gecikmələr SLA-dan 10 qatdan çox
  aşağıdır, ona görə ehtiyat böyükdür, amma staging-də (E20-T06) eyni skriptlə təkrar ölçmə release-dən əvvəl məcburidir.
- Real Payriff gecikməsi ölçülmür (Fake gateway): `POST gifts`-ə Payriff `create order` çağırışının vaxtı əlavə olunacaq.
- Bu seed ilə təhvilin tavanı rate limit-dir (30 kassir × 60 sorğu/dəq = 15 təhvil/s). Daha böyük yük üçün `STAFF`-ı artırın.
- Paralel təhvildə qalığın mənfiyə düşməməsini `version` sahəsi ilə şərti yeniləmə təmin edir (CLAUDE.md, "Redemption at the business").
