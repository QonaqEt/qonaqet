namespace Qonaqet.Application.Features.Monitoring;

/// <summary>
/// Bir anda götürülmüş əməliyyat göstəriciləri (Worker-in <see cref="Jobs.MonitorOperationsJob"/>-u hər dəqiqə oxuyur).
/// Şəxsi məlumat yoxdur: yalnız saylar, yaşlar, iş adları və disk yolları.
/// </summary>
public sealed record OperationalSnapshot(
    DateTimeOffset At,
    int PaymentsPaidLastHour,
    int PaymentsFailedLastHour,
    int PostgresOutboxPending,
    double? PostgresOutboxOldestSeconds,
    int MongoOutboxPending,
    double? MongoOutboxOldestSeconds,
    int WebhookDeliveriesFailedLastHour,
    DateTimeOffset? LastReconciliationAt,
    int? LastReconciliationMismatches,
    IReadOnlyList<string> FailedJobsLastHour,
    bool BackupMonitored,
    DateTimeOffset? BackupLastSuccessAt,
    DateTimeOffset? BackupLastFailureAt,
    IReadOnlyList<DiskUsage> Disks)
{
    /// <summary>Son hesabda ödənişlərin uğursuz payı (Failed / (Paid + Failed)); ödəniş yoxdursa 0.</summary>
    public double PaymentFailureRatio =>
        PaymentsPaidLastHour + PaymentsFailedLastHour == 0 ? 0 : (double)PaymentsFailedLastHour / (PaymentsPaidLastHour + PaymentsFailedLastHour);
}

/// <summary>Yoxlanan diskin boş yeri (0–1).</summary>
public sealed record DiskUsage(string Path, double FreeRatio, long FreeBytes);

/// <summary>Xəbərdarlıq səviyyəsi: <c>Critical</c> dərhal baxılmalıdır, <c>Warning</c> iş saatında.</summary>
public enum AlertSeverity
{
    Warning,
    Critical,
}

/// <summary>Aktiv xəbərdarlıq. <see cref="Rule"/> sabit koddur (<c>outbox_lag</c>, <c>backup_stale</c> …).</summary>
public sealed record Alert(string Rule, AlertSeverity Severity, string Message);

/// <summary>Admin "Monitorinq" səhifəsi: son göstəricilər və aktiv xəbərdarlıqlar. <c>null</c> snapshot = Worker son 15 dəqiqədə ölçməyib.</summary>
public sealed record MonitoringStatusDto(DateTimeOffset? MeasuredAt, OperationalSnapshot? Snapshot, IReadOnlyList<Alert> Alerts);

/// <summary>Göstəriciləri store-lardan (Postgres, Mongo) və host-dan (backup status faylı, disklər) oxuyur.</summary>
public interface IOperationalSnapshotReader
{
    Task<OperationalSnapshot> ReadAsync(DateTimeOffset now, CancellationToken cancellationToken);
}

/// <summary><c>Monitoring</c> konfiqurasiya bölməsi: həddlər və xəbərdarlığın kimə gedəcəyi.</summary>
public sealed class MonitoringOptions
{
    public const string SectionName = "Monitoring";

    /// <summary>Xəbərdarlıq email-ləri (növbətçi). Boşdursa yalnız log + metrik.</summary>
    public IList<string> AlertEmails { get; set; } = [];

    /// <summary>Eyni xəbərdarlıq aktiv qaldıqca neçə vaxtdan bir təkrar göndərilir.</summary>
    public TimeSpan RepeatInterval { get; set; } = TimeSpan.FromHours(1);

    /// <summary>Son 1 saatda uğursuz ödəniş payı bu həddən çoxdursa (və nümunə kifayətdirsə) xəbərdarlıq.</summary>
    public double PaymentFailureRatio { get; set; } = 0.2;

    public int PaymentMinSample { get; set; } = 10;

    /// <summary>Ən köhnə emal olunmamış outbox mesajı bundan yaşlıdırsa xəbərdarlıq.</summary>
    public TimeSpan OutboxMaxAge { get; set; } = TimeSpan.FromMinutes(5);

    /// <summary>Son 1 saatda bu qədər və ya çox webhook çatdırılması son cəhddən sonra <c>Failed</c> olubsa.</summary>
    public int WebhookFailuresPerHour { get; set; } = 1;

    /// <summary>Gecəlik uzlaşdırma bundan köhnədirsə (iş işləmir) xəbərdarlıq.</summary>
    public TimeSpan ReconciliationMaxAge { get; set; } = TimeSpan.FromHours(26);

    /// <summary>Backup status qovluğu (<c>backup.sh</c>-ın yazdığı <c>latest.json</c> / <c>last-failure.json</c>). Boşdursa backup yoxlanmır.</summary>
    public string? BackupStatusPath { get; set; }

    public TimeSpan BackupMaxAge { get; set; } = TimeSpan.FromHours(26);

    /// <summary>Boş yeri yoxlanan yollar (data volume-ları, backup diski).</summary>
    public IList<string> DiskPaths { get; set; } = [];

    public double DiskMinFreeRatio { get; set; } = 0.15;
}
