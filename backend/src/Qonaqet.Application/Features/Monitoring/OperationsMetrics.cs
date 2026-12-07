using System.Diagnostics.Metrics;

namespace Qonaqet.Application.Features.Monitoring;

/// <summary>
/// <c>Qonaqet</c> meter-i: son snapshot-dan observable gauge-lər (OTel → OTLP). Dashboard-lar (Aspire Dashboard dev-də,
/// istənilən OTLP backend prod-da) və xarici alert qaydaları bu adlara bağlanır: <c>docs/runbooks/monitoring.md</c>.
/// </summary>
public sealed class OperationsMetrics : IDisposable
{
    public const string MeterName = "Qonaqet";

    private readonly Meter meter = new(MeterName);
    private readonly Counter<long> alertsRaised;
    private volatile OperationalSnapshot? snapshot;
    private volatile IReadOnlyList<Alert> alerts = [];

    public OperationsMetrics()
    {
        alertsRaised = meter.CreateCounter<long>("qonaqet.alerts.raised", description: "Göndərilmiş xəbərdarlıqlar (qayda üzrə)");
        meter.CreateObservableGauge("qonaqet.alerts.firing", () => alerts.Select(a => new Measurement<int>(1, new KeyValuePair<string, object?>("rule", a.Rule))),
            description: "Aktiv xəbərdarlıqlar");
        meter.CreateObservableGauge("qonaqet.outbox.pending", () => From(s => new[]
        {
            new Measurement<int>(s.PostgresOutboxPending, Tag("store", "postgres")),
            new Measurement<int>(s.MongoOutboxPending, Tag("store", "mongo")),
        }), description: "Emal olunmamış outbox mesajları");
        meter.CreateObservableGauge("qonaqet.outbox.oldest_age", () => From(s => new[]
        {
            new Measurement<double>(s.PostgresOutboxOldestSeconds ?? 0, Tag("store", "postgres")),
            new Measurement<double>(s.MongoOutboxOldestSeconds ?? 0, Tag("store", "mongo")),
        }), unit: "s", description: "Ən köhnə emal olunmamış outbox mesajının yaşı");
        meter.CreateObservableGauge("qonaqet.payments.last_hour", () => From(s => new[]
        {
            new Measurement<int>(s.PaymentsPaidLastHour, Tag("status", "paid")),
            new Measurement<int>(s.PaymentsFailedLastHour, Tag("status", "failed")),
        }), description: "Son 1 saatda ödənişlər");
        meter.CreateObservableGauge("qonaqet.payments.failure_ratio", () => From(s => new[] { new Measurement<double>(s.PaymentFailureRatio) }));
        meter.CreateObservableGauge("qonaqet.webhooks.failed_last_hour", () => From(s => new[] { new Measurement<int>(s.WebhookDeliveriesFailedLastHour) }));
        meter.CreateObservableGauge("qonaqet.ledger.mismatches", () => From(s => new[] { new Measurement<int>(s.LastReconciliationMismatches ?? 0) }));
        meter.CreateObservableGauge("qonaqet.jobs.failed_last_hour", () => From(s => new[] { new Measurement<int>(s.FailedJobsLastHour.Count) }));
        meter.CreateObservableGauge("qonaqet.backup.age", () => From(s => s.BackupLastSuccessAt is { } at
            ? new[] { new Measurement<double>((s.At - at).TotalSeconds) }
            : []), unit: "s", description: "Son uğurlu backup-ın yaşı");
        meter.CreateObservableGauge("qonaqet.disk.free_ratio", () => From(s => s.Disks.Select(d => new Measurement<double>(d.FreeRatio, Tag("path", d.Path)))));
    }

    public void Update(OperationalSnapshot value, IReadOnlyList<Alert> active)
    {
        snapshot = value;
        alerts = active;
    }

    public void AlertRaised(string rule) => alertsRaised.Add(1, Tag("rule", rule));

    public void Dispose() => meter.Dispose();

    private IEnumerable<Measurement<T>> From<T>(Func<OperationalSnapshot, IEnumerable<Measurement<T>>> select)
        where T : struct => snapshot is { } s ? select(s) : [];

    private static KeyValuePair<string, object?> Tag(string key, string value) => new(key, value);
}
