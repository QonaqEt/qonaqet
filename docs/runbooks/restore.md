# Runbook: backup və bərpa

- **Task:** E20-T03
- **Skriptlər:** `deploy/backup/backup.sh`, `restore.sh`, `drill.sh`; systemd: `qonaqet-backup.service`, `qonaqet-backup.timer`
- **Alətlər:** yalnız rəsmi, pinli image-lər: `mongo:8.0.38-noble` (mongodump/mongorestore), `postgres:18.6-alpine`
  (pg_dump/pg_restore), `amazon/aws-cli:2.40.3` (S3). Host-a heç nə quraşdırılmır, yalnız Docker lazımdır.

## Nə saxlanılır

| Store | Necə | Fayl |
|---|---|---|
| MongoDB (replica set) | `mongodump --oplog --archive --gzip`: bütün bazalar, dump boyunca yazılanlar oplog ilə bir ana gətirilir | `mongo.archive.gz` |
| PostgreSQL | `pg_dump -Fc --no-owner` (bir tranzaksiyada ardıcıl snapshot) | `postgres.dump` |
| RustFS (S3) | `aws s3 sync` bucket-in bütün obyektləri | `objects/` |
| Hamısı | SHA-256 manifesti və ölçülər | `SHA256SUMS`, `backup.json` |

Valkey backup olunmur: onda yalnız Postgres/Mongo-dan yenidən qurulan məlumat var (CLAUDE.md, "Data stores").
RabbitMQ backup olunmur: outbox mesajları hələ göndərilməyibsə store-larda qalır, relay onları yenidən göndərir; consumer-lər
inbox ilə idempotentdir.

## RPO və RTO

| | Hədəf | Əsas |
|---|---|---|
| **RPO** (itirilə bilən ən uzun dövr) | **24 saat** | Gündəlik backup 03:30 (Bakı). Ödənişlər Payriff-də də qeyd olunur: bərpadan sonra son 24 saatın ödənişləri provayderdən uzlaşdırılır (bax "Bərpadan sonra"). Obyekt açarları dəyişməz və versioning açıqdır: fayllar üzərinə yazılıb itə bilməz. |
| **RTO** (bərpa vaxtı) | **2 saat** | Ölçülən bərpa (məşq): 6 s / 12 MB. Vaxtın böyük hissəsi yeni host-un qurulması və DNS-dir; məlumat ölçüsü böyüdükcə məşq rübdə bir staging-də prod ölçülü məlumatla təkrarlanır. |

RPO-nu azaltmaq lazım olsa: timer-i 6 saatda bir işlətmək kifayətdir (skript dəyişmir); daha aşağısı üçün Mongo oplog-un
davamlı arxivi və Postgres WAL arxivi (PITR) ayrıca task-dır.

## Gündəlik backup (quraşdırma)

```bash
sudo install -d -m 0700 /etc/qonaqet/production /srv/qonaqet-backups/production
sudo install -m 0600 deploy/backup/backup.env.example /etc/qonaqet/production/backup.env   # sirləri secret store-dan doldurun
sudo cp deploy/backup/qonaqet-backup.{service,timer} /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now qonaqet-backup.timer
systemctl list-timers qonaqet-backup.timer        # növbəti işə salınma
sudo systemctl start qonaqet-backup.service       # indi bir dəfə (yoxlama)
```

- **Off-site:** `OFFSITE_S3_URI` verilibsə hər backup başqa provayderin bucket-inə də yazılır. O bucket-də versioning və
  object lock (governance, 35 gün) açıq olmalıdır: serverə giriş əldə edən biri backup-ları poza bilməsin.
- **RustFS ikinci nüsxə:** CLAUDE.md "bucket replication to a second disk/host, or a nightly sync to off-site S3" tələb edir;
  bizim seçim gecəlik off-site sinxrondur (yuxarıdakı addım, `objects/` daxil).
- **Saxlanma:** skript heç nə silmir. Lokal `/srv/qonaqet-backups/production` 7 gündən köhnə qovluqlar üçün disk monitorinqi
  xəbərdarlığı (E20-T05) var; off-site bucket-də lifecycle qaydası 35 gündən köhnə backup-ları arxiv sinfinə keçirir və
  1 ildən sonra bitirir. Backup faylları biznes qeydi deyil, nüsxədir; mənbə qeydlər store-larda heç vaxt silinmir.
- Uğursuz backup `systemd` vahidini `failed` edir; E20-T05 xəbərdarlığı (`qonaqet-backup.service` failed və ya 26 saatdan
  köhnə son backup) növbətçiyə gedir.

## Bərpa (fəlakət halı)

1. **Qərar və elan.** Hansı backup? Adətən sonuncu; məlumat pozulubsa pozulmadan əvvəlki. API, Integration API və Worker-i
   dayandırın (`docker compose stop api integration-api worker`): bərpa zamanı yazı olmasın.
2. **Boş hədəf.** Yeni (boş) Mongo replica set, Postgres və RustFS qaldırın — mövcud həcmlərin üzərinə bərpa edilmir.
   `restore.sh` hədəf boş deyilsə dayanır; `--drop`/`--clean` işlətmir.
3. **Backup-ı gətirin** (off-site-dan lazım olsa): `aws s3 sync s3://…/daily/<vaxt> /srv/restore/<vaxt>`.
4. **Bərpa:** `NETWORK=… MONGO_URI=… PGHOST=… S3_ENDPOINT=… deploy/backup/restore.sh /srv/restore/<vaxt>` — əvvəlcə
   `SHA256SUMS` yoxlanır, sonra Mongo (oplog replay), Postgres, obyektlər; bucket versioning yenidən açılır.
5. **Yoxlama:** host-ları yalnız Worker-siz qaldırın, `/health/ready` yaşıl olsun; admin-də son ödənişlər, ledger balansı
   (`GET admin/ledger`), bir hədiyyə səhifəsi.
6. **Bərpadan sonra:**
   - Backup-dan sonrakı Payriff ödənişləri: provayder panelindən həmin dövrün sifarişləri çıxarılır; bizdə olmayanlar üçün
     admin geri ödəniş edir (məlumat itdiyi üçün hədiyyə yenidən yaradılmır), istifadəçilər email ilə məlumatlandırılır.
   - Worker-i qaldırın: outbox relay göndərilməmiş hadisələri göndərir, gecəlik uzlaşdırma job-u Mongo hovuz balanslarını
     ledger ilə müqayisə edir.
   - Valkey boş başlayır: keş və reytinq ZSET-ləri Postgres-dən özü qurulur.
7. **Qeyd:** hadisəni və vaxtları bu sənədin "Məşqlər" cədvəlinə əlavə edin.

## Məşq

`deploy/backup/drill.sh` işləyən stack-in backup-ını alır, ayrıca şəbəkədə təmiz Mongo/Postgres/RustFS qaldırır,
`restore.sh` ilə bərpa edir və mənbə ilə müqayisə edir: hər Mongo kolleksiyasının sənəd sayı, hər Postgres cədvəlinin
sətir sayı, hər ledger hesabının balansı (`SUM(amount)`), obyekt açarları/ölçüləri və məzmunun SHA-256-ı. Hər rübdə və hər
böyük versiya yenilənməsindən sonra (Mongo, Postgres, RustFS) təkrarlanır.

| Tarix | Mühit | Məlumat | Backup | Bərpa | Nəticə |
|---|---|---|---|---|---|
| 2026-12-07 | Lokal dev stack (yük testindən sonra: 40 hədiyyə, 1 820 təhvil, ödənişlər, ledger) | Mongo 28 kolleksiya / 10 267 sənəd, Postgres 19 cədvəl / 40 839 sətir, 4 ledger hesabı, 15 obyekt; backup 12 MB | 2 s | 6 s | ✅ bütün 5 yoxlama bərabər — [hesabat](./restore-drill-2026-12-07.json) |
