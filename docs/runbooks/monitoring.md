# Monitorinq və xəbərdarlıqlar (E20-T05)

Kim oxuyur: növbətçi və deploy edən. Nə vaxt: xəbərdarlıq email-i gələndə, deploy-dan sonra yoxlamada, həddləri dəyişəndə.

## Necə işləyir

```
Postgres ─┐                     ┌─► OTel metrikləri (Meter "Qonaqet") ─► OTLP ─► dashboard / xarici alert
Mongo ────┼─► operations-monitor ┼─► Valkey "monitoring:status" ─► admin → Monitorinq
backup ───┤   (Worker, 1 dəq,    └─► yeni xəbərdarlıq: Critical/Warning log + növbətçiyə email
disklər ──┘    tək icraçı)            düzələndə: "həll olundu" email-i
```

- İş: `MonitorOperationsJob` (`Application/Features/Monitoring`), qaydalar: `AlertRules` (saf funksiya, hər qaydanın vahid testi var).
- Göstəricilər: `OperationalSnapshotReader` (Infrastructure). Yalnız saylar və yaşlar oxunur; şəxsi məlumat yoxdur.
- Eyni xəbərdarlıq aktiv qaldıqca `Monitoring:RepeatInterval`-dan (1 saat) bir təkrar göndərilir. Bastırma Valkey-dədir;
  Valkey əlçatmazdırsa email hər dəqiqə təkrarlana bilər (bu da problemin özü haqqında siqnaldır).
- Worker dayanıbsa (və ya Valkey yoxdursa) admin → Monitorinq "Son 15 dəqiqədə ölçü yoxdur" göstərir. Worker-in özü
  üçün xarici yoxlama: konteyner health-check-i (`--health` heartbeat) və `docker ps`.

## Xəbərdarlıqlar

| Qayda | Səviyyə | Nə vaxt (default) | İlk baxış |
|---|---|---|---|
| `payment_failure_rate` | Critical | son 1 saatda `Failed / (Paid + Failed)` > 20%, ən azı 10 ödəniş | Payriff status səhifəsi; admin → Ödənişlər (`Failed`); API logları `payment` |
| `outbox_lag` | Critical | Postgres və ya Mongo outbox-da ən köhnə emal olunmamış mesaj > 5 dəq | RabbitMQ işləyir? `docker compose ps rabbitmq`; Worker logunda `OutboxRelay`; mesajın `last_error`-u |
| `webhook_failures` | Warning | son 1 saatda ≥ 1 webhook çatdırılması bütün cəhdlərdən sonra `Failed` | admin → Partnyorlar → çatdırılma logu; partnyora xəbər ver, sonra redeliver |
| `ledger_mismatch` | Critical | son gecəlik uzlaşdırmada ≥ 1 hovuz fərqi | admin → Hovuzlar → Uzlaşdırma; heç nəyi əl ilə "düzəltmə", əvvəl səbəbi tap |
| `reconciliation_missing` | Warning | uzlaşdırma 26 saatdır işləməyib | admin → Fon işləri → `ledger-reconciliation` |
| `job_failures` | Warning | son 1 saatda uğursuz fon işi (adları mesajdadır) | admin → Fon işləri → xəta mətni |
| `backup_failed` | Critical | `last-failure.json` son uğurlu backup-dan yenidir | `journalctl -u qonaqet-backup`; `docs/runbooks/restore.md` |
| `backup_stale` | Critical | son uğurlu backup > 26 saat | timer işləyir? `systemctl list-timers qonaqet-backup.timer` |
| `disk_low` | Critical | yoxlanan diskdə boş yer < 15% | `df -h`; Docker data diski (`/tmp` ölçüsü) və backup diski |

Həddlər `Monitoring__*` env dəyərləridir (`MonitoringOptions`): `PaymentFailureRatio`, `PaymentMinSample`, `OutboxMaxAge`,
`WebhookFailuresPerHour`, `ReconciliationMaxAge`, `BackupMaxAge`, `DiskMinFreeRatio`, `RepeatInterval`.

## Konfiqurasiya (Worker)

| Env | Prod dəyəri | Qeyd |
|---|---|---|
| `Monitoring__AlertEmails__0` | növbətçi qutusu (`MONITORING_ALERT_EMAIL`) | boşdursa yalnız log + metrik |
| `Monitoring__BackupStatusPath` | `/var/lib/qonaqet/backup-status` | compose `${BACKUP_ROOT}/status`-u read-only mount edir; boşdursa backup yoxlanmır (dev) |
| `Monitoring__DiskPaths__0` | `/tmp` | konteynerin yazıla bilən qatı = Docker data diski (named volume-lar da oradadır) |
| `Monitoring__DiskPaths__1` | `/var/lib/qonaqet/backup-status` | backup diski |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | OTLP qəbuledicisi | boşdursa metrik/trace göndərilmir |

`backup.sh` hər uğurlu işdən sonra `status/last-success.json`, xətada (`trap ERR`) `status/last-failure.json` yazır.

## Metriklər (Meter `Qonaqet`)

| Ad | Vahid / tag | Mənası |
|---|---|---|
| `qonaqet.alerts.firing` | `rule` | aktiv xəbərdarlıq (1) |
| `qonaqet.alerts.raised` | counter, `rule` | göndərilmiş xəbərdarlıqlar |
| `qonaqet.outbox.pending` | `store` = postgres/mongo | emal olunmamış mesajlar |
| `qonaqet.outbox.oldest_age` | s, `store` | ən köhnə mesajın yaşı |
| `qonaqet.payments.last_hour` | `status` = paid/failed | son 1 saat |
| `qonaqet.payments.failure_ratio` | 0–1 | son 1 saat |
| `qonaqet.webhooks.failed_last_hour` | | |
| `qonaqet.ledger.mismatches` | | son uzlaşdırma |
| `qonaqet.jobs.failed_last_hour` | | |
| `qonaqet.backup.age` | s | son uğurlu backup |
| `qonaqet.disk.free_ratio` | `path` | 0–1 |

Bunlardan başqa ASP.NET Core, Kestrel, rate limiter, HttpClient, runtime və Npgsql meter-ləri də toplanır
(`ObservabilityExtensions`): sorğu müddəti (`http.server.request.duration`), 429-lar, GC, DB bağlantıları.

## Dashboard-lar

1. **Admin → Monitorinq** (məhsulun özündə): aktiv xəbərdarlıqlar və hər göstərici üçün kafel; pozulan kafel qırmızı çərçivəlidir.
   Admin → Fon işləri və Hovuzlar → Uzlaşdırma ətraflı mənzərədir.
2. **Aspire Dashboard** (dev, `http://localhost:18888` → Metrics → `qonaqet-worker` / `qonaqet-api`): yuxarıdakı metriklər
   və trace-lər canlı.
3. **Prod OTLP backend**: istənilən OTLP qəbuledicisi (məs. OpenTelemetry Collector → Prometheus, hər ikisi CNCF). Tövsiyə
   olunan panellər: (a) xəbərdarlıqlar — `qonaqet_alerts_firing` cəmi `rule` üzrə; (b) outbox — `pending` və `oldest_age`
   `store` üzrə; (c) ödənişlər — `payments_last_hour` və `failure_ratio`; (d) API — `http_server_request_duration` p95
   (redeem və ödəniş route-ları; SLA `docs/load-tests/README.md`-dədir) və 429/5xx sayı; (e) disk və backup yaşı.
   Kod yalnız OTLP bilir: backend seçimi konfiqurasiya dəyişikliyidir.

## Sınaq (süni nasazlıqla)

Avtomatik (CI):
- `AlertRulesTests` (13 test): hər qayda üçün sağlam snapshot → heç nə; bir göstərici pozulur → yalnız həmin qayda.
- `MonitorOperationsJobTests`: nasazlıq → bir email; aktiv qaldıqca təkrar yoxdur; düzələndə "həll olundu".
- `MonitoringTests` (integration, real Postgres + Mongo): ilişmiş outbox mesajı, uğursuz iş, uzlaşdırma fərqi və 2 günlük
  backup yazılır → `outbox_lag`, `job_failures`, `ledger_mismatch`, `backup_stale` admin endpoint-ində görünür, admin olmayan 403 alır.
- Playwright `admin.spec.ts` → "monitorinq": xəbərdarlıq və qırmızı kafel görünür.

Canlı drill (2026-12-07, lokal compose stack, Worker `OutboxMaxAge=1m`, Mailpit-ə email):

| Vaxt (UTC) | Addım | Nəticə |
|---|---|---|
| 06:59:37 | Worker 2 günlük `last-success.json` ilə başladı | `[QONAQET Critical] backup_stale` email-i |
| 07:00:36 | təzə `last-success.json` yazıldı | `[QONAQET həll olundu] backup_stale` |
| ~07:00:40 | `docker compose stop rabbitmq` + Postgres outbox-a mesaj | relay publish edə bilmir (`attempts` artır) |
| 07:01:36 | mesaj 1 dəqiqədən köhnə oldu | `[QONAQET Critical] outbox_lag` |
| 07:02–07:04 | `docker compose start rabbitmq` | relay növbəti cəhddə (backoff) mesajı göndərdi, 07:04:23 |
| 07:04:36 | növbəti ölçü | `[QONAQET həll olundu] outbox_lag` |

Drill-i təkrarlamaq (staging, hər buraxılışdan əvvəl tövsiyə olunur): `Monitoring__OutboxMaxAge=00:01:00` ilə Worker,
RabbitMQ-nu 3 dəqiqəlik dayandır, email-i və admin → Monitorinq-i yoxla, RabbitMQ-nu başlat, "həll olundu"-nu gözlə.
