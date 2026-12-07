# Runbook: staging və production deploy (E20-T06)

Kim oxuyur: deploy edən və növbətçi. Əlaqəli runbook-lar: [backup və bərpa](restore.md), [monitorinq](monitoring.md).

## Qısaca

```bash
cd /opt/qonaqet && git fetch origin && git checkout <sha>             # buraxılan commit (main)
deploy/release/deploy.sh staging    <sha>                              # əvvəl staging
deploy/release/deploy.sh production <sha>                              # sonra prod
deploy/release/deploy.sh production --rollback                         # problem olsa: əvvəlki versiya
```

`<sha>` main-in commit SHA-sıdır: `docker-publish` workflow-u hər main push-unda altı image-i
`ghcr.io/qonaqet/qonaqet-<app>:<sha>` kimi SBOM və provenance attestation ilə buraxır.

## Mühitlər

| | Staging | Production |
|---|---|---|
| Compose layihəsi | `qonaqet-staging` | `qonaqet-production` |
| Konfiqurasiya | `/etc/qonaqet/staging/` | `/etc/qonaqet/production/` |
| `ASPNETCORE_ENVIRONMENT` | `Staging` | `Production` |
| Domenlər | `staging.qonaqet.az`, `biznes.staging…`, `admin.staging…`, `partner.staging…` | `qonaqet.az`, `biznes.`, `admin.`, `partner.` |
| Payriff | test açarı | canlı açar |
| Mobil flavor (App Links) | `az.qonaqet.app.staging` | `az.qonaqet.app` |
| Deploy-dan əvvəl backup | yox | bəli (`backup.env`) |

İkisi də **eyni** `deploy/docker-compose.prod.yml` faylından, eyni image-lərlə qalxır; fərq yalnız env fayllarındadır.
Staging ayrıca host-da olmalıdır (prod ilə resurs bölüşmür). Bir host-da olsalar, birinə `QONAQET_SUBNET` (məs. `10.232.0.0/24`) və fərqli veb portları verilir. Dev compose (`deploy/docker-compose.yml`) yalnız lokal işdir.

Stack: Mongo (replica set + auth + keyFile), Postgres, Valkey (parollu), RabbitMQ, RustFS (+ bucket init), `migrate`
(birdəfəlik), api, integration-api, worker, landing, business-portal, admin. İnfrastruktur portları host-a açılmır;
veb portları və partner API yalnız `127.0.0.1`-dədir və host-dakı nginx-dən keçir.

## Server hazırlığı (bir dəfə)

1. Ubuntu LTS, Docker Engine + compose plugin (rəsmi Docker apt repo), nginx, certbot. Disk: Docker data və backup üçün
   ayrı disklər tövsiyə olunur (monitorinq ikisini də ölçür).
2. Repo: `sudo git clone https://github.com/qonaqet/qonaqet /opt/qonaqet` (yalnız `deploy/` lazımdır; kod image-lərdədir).
3. GHCR girişi (paketlər private-dirsə): `read:packages` hüquqlu token ilə `docker login ghcr.io`.
4. Qovluqlar: `sudo install -d -m 0700 /etc/qonaqet/production /var/lib/qonaqet/production /srv/qonaqet-backups/production`.
5. Sirrlər (aşağıda), ingress (aşağıda), backup timer (`restore.md` → "Gündəlik backup").

## Sirrlər

Sirrlər **yalnız** env fayllarındadır, fayllar secret store-dan (komandanın parol meneceri / bulud secret manager) yazılır,
repo-da və compose faylında heç bir sirr yoxdur (`deploy/tests/test_compose_prod.py` yoxlayır).

| Fayl | Kim oxuyur | Nümunə |
|---|---|---|
| `infra.env` | yalnız Mongo, Postgres, Valkey, RabbitMQ, RustFS | `deploy/prod/infra.env.example` |
| `app.env` | yalnız api, integration-api, worker, migrate | `deploy/prod/app.env.example` |
| `web.env` | landing (App Links; sirr deyil) | `deploy/prod/web.env.example` |
| `mongo-keyfile` | Mongo replica set daxili auth | `openssl rand -base64 756` |
| `backup.env` | backup.sh / restore.sh / deploy.sh | `deploy/backup/backup.env.example` |

```bash
cd /etc/qonaqet/production
sudo install -m 0600 /opt/qonaqet/deploy/prod/infra.env.example infra.env   # sonra secret store-dakı dəyərlərlə doldur
sudo install -m 0600 /opt/qonaqet/deploy/prod/app.env.example   app.env
sudo install -m 0600 /opt/qonaqet/deploy/prod/web.env.example   web.env
openssl rand -base64 756 | sudo tee mongo-keyfile >/dev/null && sudo chown 999:999 mongo-keyfile && sudo chmod 0400 mongo-keyfile
```

- Hər parol/sirr ayrıca yaradılır (`openssl rand -base64 48 | tr -d '/+=' | cut -c1-40`), staging ilə prod heç vaxt bölüşmür.
- `app.env`-dəki connection string-lərdə parollar `infra.env`-dəkilərlə eynidir (`<…>` yer tutucuları).
- Host qalxarkən `ProductionSecretsGuard` yoxlayır: `Jwt__SigningKey`, `Security__*` ≥ 32 simvol, fərqli və `dev-only` deyil;
  infrastruktur sirrləri dev dəyəri deyil. Uyğun deyilsə host (və `migrate`) başlamır, deploy dayanır.
- `deploy.sh` `app.env` faylının icazəsi 600/400 deyilsə işləmir.
- Rotasiya: yeni dəyəri secret store-a və fayla yaz, `deploy.sh <mühit> <indiki versiya>` (eyni versiya ilə təkrar deploy
  konteynerləri yeni env ilə yenidən yaradır). `Jwt__SigningKey` dəyişəndə bütün access token-lər etibarsızlaşır (15 dəq);
  `Security__TokenHashSecret` / `QrSigningSecret` / `GiftLinkSealSecret` / `FinHashSecret` dəyişdirilmir: mövcud hash və QR-lar
  onlara bağlıdır (dəyişmək lazım olsa ayrıca task + miqrasiya).

## Ingress, TLS və HSTS

Nümunə: `deploy/prod/nginx.conf.example` (`/etc/nginx/conf.d/qonaqet.conf`).

- 80 → 443 yönləndirmə; sertifikat certbot ilə (`certbot certonly --webroot -w /var/www/certbot -d qonaqet.az -d …`).
- **HSTS** ingress-dədir: `Strict-Transport-Security: max-age=31536000; includeSubDomains`. Bütün subdomenlər HTTPS-dədirsə,
  bir neçə həftə problemsiz işləyəndən sonra `preload` əlavə edilə bilər (geri qaytarmaq aylar çəkir).
- `X-Forwarded-For $remote_addr` ilə **əvəz** olunur: klientin saxta başlığı rate limit-i və audit IP-sini dəyişə bilməz.
  API yalnız compose şəbəkəsindən (`10.231.0.0/24`) gələn hop-lara inanır (E20-T01).
- Admin domeni ofis/VPN IP-ləri ilə məhdudlaşdırılır. Partner host-da `/health*` xaricə bağlıdır.
- Tətbiqin öz təhlükəsizlik başlıqları (CSP, X-Frame-Options, nosniff, Referrer-Policy) konteynerlərdən gəlir.

## İlk deploy

1. Yuxarıdakı hazırlıq, sirrlər və ingress.
2. `deploy/release/deploy.sh production <sha>`. İlk deploy-da backup addımı keçilir (əvvəlki versiya yoxdur).
   `migrate` boş bazada bütün sxemi, partial indeksləri, 4 kateqoriyanı və onların hovuzlarını, 4 kampaniya şablonunu yaradır.
   Demo data heç vaxt seed olunmur.
3. **İlk admin.** Admin yaratmaq üçün API yoxdur (bilərəkdən). Admin olacaq şəxs əvvəl saytda email + OTP ilə bir dəfə
   daxil olur (hesab yaranır), sonra server-də:

   ```bash
   docker exec qonaqet-production-mongo-1 sh -c 'mongosh --quiet -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" \
     --authenticationDatabase admin qonaqet --eval "db.users.updateOne(
       { email: \"admin@qonaqet.az\", isDeleted: false },
       { \$addToSet: { roles: \"Admin\" }, \$set: { updatedAt: new Date() } })"'
   ```

   `matchedCount: 1` olmalıdır. Şəxs çıxıb yenidən daxil olur (rollar token-dədir). Bu birbaşa yazı audit log-a düşmür:
   kim, nə vaxt, kimi admin etdiyini buraxılış qeydinə yaz. Sonrakı adminləri ilk admin portaldan təyin edir
   (admin → İstifadəçilər → Rollar; audit olunur).
4. Mobil **App Links**: `web.env`-də `APP_LINKS_ANDROID_SHA256` (Play Console → App integrity → App signing key certificate;
   upload açarının SHA-256-sı da vergüllə əlavə oluna bilər) və `APP_LINKS_APPLE_TEAM_ID` (Apple Developer → Membership)
   doldurulur, landing yenidən yaradılır (`deploy.sh production <indiki sha>`). Yoxlama:
   `curl https://qonaqet.az/.well-known/assetlinks.json` və `…/apple-app-site-association` boş massiv qaytarmamalıdır;
   Google-un "Statement List Tester"-i ilə təsdiqlə. Ətraflı: `mobile/deep-links/README.md`.
5. Backup timer və monitorinq email-i (`Monitoring__AlertEmails__0`) aktivdir; admin → Monitorinq yaşıl olmalıdır
   (ilk backup-a qədər `backup_stale` gözlənilir).

## Deploy necə işləyir

`deploy/release/deploy.sh <mühit> <sha>`:

1. Konfiqurasiya faylları və icazələr yoxlanılır.
2. Image-lər çəkilir (`pull`): uğursuzluqda heç nə dəyişmir.
3. **Production:** deploy-dan əvvəl tam backup (`backup.sh`, `backup.env` ilə).
4. İnfrastruktur qalxır/yenilənir (`up --wait`), bucket init.
5. **Miqrasiya:** `migrate` konteyneri (`worker --migrate`, yeni versiyanın image-i) app-lardan **əvvəl**, bir dəfə işləyir:
   sirr yoxlaması → Mongo (backfill, partial indekslər, reference seed) → Postgres EF (advisory lock ilə). Uğursuzluqda
   deploy dayanır, köhnə app-lar işləməyə davam edir. App-lar özləri miqrasiya etmir (`*__ApplyMigrationsOnStartup=false`).
6. App-lar yeni versiya ilə yaradılır; healthcheck-lər (`up --wait`, 240 s) və smoke yoxlanılır: landing `/healthz` və
   `/api/v1/public/stats` (landing → API → Mongo/Postgres), portalların `/healthz`-i, partner API `/health/ready`.
7. Uğurlu versiya `/var/lib/qonaqet/<mühit>/deployed-versions`-a yazılır.
8. App-lar sağlam qalxmasa: əvvəlki uğurlu versiya avtomatik geri qaytarılır, skript 1 ilə çıxır.

Kəsinti: app konteynerləri yenidən yaradılarkən ~10–20 saniyə (tək node). Mobil app və portallar şəbəkə xətasında təkrar
cəhd edir; ödəniş callback-ləri itmir (payment re-check job 5 dəqiqədən bir Payriff-dən təsdiqləyir).

## Miqrasiya qaydaları (rollback-ın şərti)

Miqrasiyalar geri alınmır, ona görə hər buraxılış **əvvəlki versiya ilə eyni sxemdə işləyə bilməlidir** (expand → contract):

- Yalnız əlavə et: yeni cədvəl/sütun (nullable və ya default-lu), yeni indeks (partial), yeni kolleksiya sahəsi.
- Ad dəyişmə və ya tip dəyişmə iki buraxılışdır: (1) yeni sahə + hər ikisinə yazma + backfill, (2) köhnəni oxumağı dayandır.
  Köhnə sahə/sütun silinmir (CLAUDE.md: "No hard deletes"; sxem tərəfində də yalnız istifadədən çıxarılır).
- Mongo miqrasiyaları idempotentdir (`MongoMigrator`); Postgres miqrasiyaları EF tranzaksiyasındadır.
- Uzun sürən backfill miqrasiyada deyil, fon işində edilir (lock tutmasın).
- `MigrationRunnerTests` boş bazada tam miqrasiyanı və təkrar işləmənin heç nə dəyişmədiyini yoxlayır.

## Rollback

| Vəziyyət | Nə etmək |
|---|---|
| Yeni versiya sağlam qalxmadı | Avtomatikdir (deploy.sh). Səbəbi `docker compose -p qonaqet-production logs <app>`-dan tap. |
| Qalxdı, amma səhv işləyir | `deploy/release/deploy.sh production --rollback` — əvvəlki versiyanın app-ları, miqrasiyasız (~1 dəq). |
| Miqrasiya datanı korladı | App-ları dayandırmadan əvvəl `restore.md` → "Bərpa": deploy-dan əvvəlki backup boş hədəfə bərpa olunur, yoxlanılır, sonra keçid. RPO = deploy anı. |
| Konfiqurasiya səhvi | Env faylını düzəlt, `deploy.sh production <indiki sha>`. |

Rollback-dan sonra: monitorinq yaşıl, admin → Fon işləri uğursuz iş yoxdur, buraxılış qeydinə yaz.

## Staging sınağı (2026-12-07)

Lokal maşında prod compose ilə staging (`deploy.sh staging`), yerli qurulmuş image-lərlə (`QONAQET_SKIP_PULL=1`;
image-lər Dockerfile-larla eyni base image, istifadəçi, healthcheck və entrypoint ilə):

| Addım | Nəticə |
|---|---|
| Boş mühitə ilk deploy (`local1`) | 36 s: infrastruktur sağlam, `migrate` 13 Postgres miqrasiyası + Mongo indeksləri + seed, 6 app sağlam, smoke keçdi |
| Yoxlamalar | landing 200, `/api/v1/public/stats` 200, partner `/partner/v1/status` 200, admin portalında CSP/X-Frame-Options; tətbiq Mongo istifadəçisi `admin` bazasını oxuya bilmir |
| Qırıq versiya (`local2`, api başlamır) | miqrasiya keçdi, app-lar sağlam qalxmadı → avtomatik `local1`-ə qayıdış (12 s), çıxış kodu 1 |
| Yeni versiya (`local3`) və `--rollback` | `local3` qalxdı, `--rollback` miqrasiyasız `local1`-ə qaytardı |
| CI: `deploy/tests/smoke-prod.sh` | hər `deploy/` dəyişikliyində prod infrastrukturu təsadüfi sirrlərlə qalxır: Mongo auth + keyFile, tətbiq istifadəçisi `admin`-i oxuya bilmir, Valkey parolsuz rədd edir, port açılmır |
| Backup auth ilə (`backup.sh`) | Mongo root, Postgres, RustFS; status faylı → Worker `backup_stale həll olundu` |

Real staging host-u hazır olanda eyni cədvəl GHCR image-ləri ilə təkrarlanır və bura əlavə olunur.
