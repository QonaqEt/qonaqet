using System.Globalization;

namespace Qonaqet.Application.Features.Monitoring;

/// <summary>
/// Xəbərdarlıq qaydaları: snapshot + həddlər → aktiv xəbərdarlıqlar. Saf funksiyadır (I/O yoxdur), ona görə hər qayda
/// vahid testlə süni nasazlıqla yoxlanılır. Mesajlar növbətçi üçündür; şəxsi məlumat yoxdur.
/// </summary>
public static class AlertRules
{
    public const string PaymentFailureRate = "payment_failure_rate";
    public const string OutboxLag = "outbox_lag";
    public const string WebhookFailures = "webhook_failures";
    public const string LedgerMismatch = "ledger_mismatch";
    public const string ReconciliationMissing = "reconciliation_missing";
    public const string JobFailures = "job_failures";
    public const string BackupFailed = "backup_failed";
    public const string BackupStale = "backup_stale";
    public const string DiskLow = "disk_low";

    private static readonly CultureInfo Az = CultureInfo.InvariantCulture;

    public static IReadOnlyList<Alert> Evaluate(OperationalSnapshot snapshot, MonitoringOptions options)
    {
        ArgumentNullException.ThrowIfNull(snapshot);
        ArgumentNullException.ThrowIfNull(options);
        var alerts = new List<Alert>();

        var paymentSample = snapshot.PaymentsPaidLastHour + snapshot.PaymentsFailedLastHour;
        if (paymentSample >= options.PaymentMinSample && snapshot.PaymentFailureRatio > options.PaymentFailureRatio)
        {
            alerts.Add(new(PaymentFailureRate, AlertSeverity.Critical, string.Format(Az,
                "Son 1 saatda ödənişlərin {0:P0}-i uğursuzdur ({1}/{2}); hədd {3:P0}.",
                snapshot.PaymentFailureRatio, snapshot.PaymentsFailedLastHour, paymentSample, options.PaymentFailureRatio)));
        }

        var maxAge = options.OutboxMaxAge.TotalSeconds;
        foreach (var (store, pending, oldest) in new[]
                 {
                     ("Postgres", snapshot.PostgresOutboxPending, snapshot.PostgresOutboxOldestSeconds),
                     ("Mongo", snapshot.MongoOutboxPending, snapshot.MongoOutboxOldestSeconds),
                 })
        {
            if (oldest is { } age && age > maxAge)
            {
                alerts.Add(new(OutboxLag, AlertSeverity.Critical, string.Format(Az,
                    "{0} outbox geridədir: {1} mesaj gözləyir, ən köhnəsi {2:0} dəqiqədir; hədd {3:0} dəqiqə.",
                    store, pending, age / 60, maxAge / 60)));
            }
        }

        if (snapshot.WebhookDeliveriesFailedLastHour >= options.WebhookFailuresPerHour)
        {
            alerts.Add(new(WebhookFailures, AlertSeverity.Warning, string.Format(Az,
                "Son 1 saatda {0} webhook çatdırılması bütün cəhdlərdən sonra uğursuz oldu.", snapshot.WebhookDeliveriesFailedLastHour)));
        }

        if (snapshot.LastReconciliationMismatches is > 0)
        {
            alerts.Add(new(LedgerMismatch, AlertSeverity.Critical, string.Format(Az,
                "Son uzlaşdırmada {0} hesabda Mongo balansı ledger-lə uyğun gəlmir (admin → Hovuzlar → Uzlaşdırma).",
                snapshot.LastReconciliationMismatches)));
        }

        if (snapshot.LastReconciliationAt is not { } reconciledAt)
        {
            alerts.Add(new(ReconciliationMissing, AlertSeverity.Warning, "Ledger uzlaşdırması heç işləməyib."));
        }
        else if (snapshot.At - reconciledAt > options.ReconciliationMaxAge)
        {
            alerts.Add(new(ReconciliationMissing, AlertSeverity.Warning, string.Format(Az,
                "Son ledger uzlaşdırması {0:0} saat əvvəldir; hədd {1:0} saat.", (snapshot.At - reconciledAt).TotalHours, options.ReconciliationMaxAge.TotalHours)));
        }

        if (snapshot.FailedJobsLastHour.Count > 0)
        {
            alerts.Add(new(JobFailures, AlertSeverity.Warning,
                "Son 1 saatda uğursuz fon işləri: " + string.Join(", ", snapshot.FailedJobsLastHour) + " (admin → Fon işləri)."));
        }

        if (snapshot.BackupMonitored)
        {
            if (snapshot.BackupLastFailureAt is { } failedAt && (snapshot.BackupLastSuccessAt is not { } ok || failedAt > ok))
            {
                alerts.Add(new(BackupFailed, AlertSeverity.Critical, string.Format(Az,
                    "Son backup uğursuz oldu ({0:yyyy-MM-dd HH:mm} UTC). journalctl -u qonaqet-backup.", failedAt)));
            }

            if (snapshot.BackupLastSuccessAt is not { } success || snapshot.At - success > options.BackupMaxAge)
            {
                alerts.Add(new(BackupStale, AlertSeverity.Critical, snapshot.BackupLastSuccessAt is { } last
                    ? string.Format(Az, "Son uğurlu backup {0:0} saat əvvəldir; hədd {1:0} saat.", (snapshot.At - last).TotalHours, options.BackupMaxAge.TotalHours)
                    : "Uğurlu backup qeydi tapılmadı."));
            }
        }

        foreach (var disk in snapshot.Disks.Where(d => d.FreeRatio < options.DiskMinFreeRatio))
        {
            alerts.Add(new(DiskLow, AlertSeverity.Critical, string.Format(Az,
                "{0}: boş yer {1:P0} ({2:0.0} GB); hədd {3:P0}.", disk.Path, disk.FreeRatio, disk.FreeBytes / 1e9, options.DiskMinFreeRatio)));
        }

        return alerts;
    }
}
