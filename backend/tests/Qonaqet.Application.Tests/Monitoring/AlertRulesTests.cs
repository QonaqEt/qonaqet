using Qonaqet.Application.Features.Monitoring;

namespace Qonaqet.Application.Tests.Monitoring;

/// <summary>Hər xəbərdarlıq qaydası süni nasazlıqla: sağlam snapshot heç nə vermir, bir göstərici pozulanda yalnız həmin qayda işləyir.</summary>
public sealed class AlertRulesTests
{
    internal static readonly DateTimeOffset Now = new(2026, 12, 7, 12, 0, 0, TimeSpan.Zero);

    internal static OperationalSnapshot Healthy() => new(
        Now,
        PaymentsPaidLastHour: 40,
        PaymentsFailedLastHour: 1,
        PostgresOutboxPending: 2,
        PostgresOutboxOldestSeconds: 3,
        MongoOutboxPending: 0,
        MongoOutboxOldestSeconds: null,
        WebhookDeliveriesFailedLastHour: 0,
        LastReconciliationAt: Now.AddHours(-3),
        LastReconciliationMismatches: 0,
        FailedJobsLastHour: [],
        BackupMonitored: true,
        BackupLastSuccessAt: Now.AddHours(-9),
        BackupLastFailureAt: Now.AddDays(-3),
        Disks: [new DiskUsage("/data", 0.6, 60_000_000_000)]);

    private static readonly MonitoringOptions Options = new();

    private static string[] Rules(OperationalSnapshot snapshot) => AlertRules.Evaluate(snapshot, Options).Select(a => a.Rule).ToArray();

    [Fact]
    public void Healthy_snapshot_raises_nothing() => Assert.Empty(Rules(Healthy()));

    [Fact]
    public void Payment_failure_rate_above_threshold_is_critical()
    {
        var alerts = AlertRules.Evaluate(Healthy() with { PaymentsPaidLastHour = 10, PaymentsFailedLastHour = 5 }, Options);
        var alert = Assert.Single(alerts);
        Assert.Equal(AlertRules.PaymentFailureRate, alert.Rule);
        Assert.Equal(AlertSeverity.Critical, alert.Severity);
        Assert.Contains("5/15", alert.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void Payment_failures_below_minimum_sample_are_ignored() =>
        Assert.Empty(Rules(Healthy() with { PaymentsPaidLastHour = 2, PaymentsFailedLastHour = 3 }));

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public void Outbox_older_than_max_age_raises_lag(bool postgres)
    {
        var snapshot = postgres
            ? Healthy() with { PostgresOutboxPending = 120, PostgresOutboxOldestSeconds = 600 }
            : Healthy() with { MongoOutboxPending = 50, MongoOutboxOldestSeconds = 900 };
        var alert = Assert.Single(AlertRules.Evaluate(snapshot, Options));
        Assert.Equal(AlertRules.OutboxLag, alert.Rule);
        Assert.StartsWith(postgres ? "Postgres" : "Mongo", alert.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void Failed_webhook_deliveries_raise_warning()
    {
        var alert = Assert.Single(AlertRules.Evaluate(Healthy() with { WebhookDeliveriesFailedLastHour = 3 }, Options));
        Assert.Equal((AlertRules.WebhookFailures, AlertSeverity.Warning), (alert.Rule, alert.Severity));
    }

    [Fact]
    public void Ledger_mismatch_is_critical() =>
        Assert.Equal([AlertRules.LedgerMismatch], Rules(Healthy() with { LastReconciliationMismatches = 2 }));

    [Fact]
    public void Missing_or_old_reconciliation_raises_warning()
    {
        Assert.Equal([AlertRules.ReconciliationMissing], Rules(Healthy() with { LastReconciliationAt = null, LastReconciliationMismatches = null }));
        Assert.Equal([AlertRules.ReconciliationMissing], Rules(Healthy() with { LastReconciliationAt = Now.AddHours(-30) }));
    }

    [Fact]
    public void Failed_jobs_are_named()
    {
        var alert = Assert.Single(AlertRules.Evaluate(Healthy() with { FailedJobsLastHour = ["gift-delivery", "payment-recheck"] }, Options));
        Assert.Equal(AlertRules.JobFailures, alert.Rule);
        Assert.Contains("gift-delivery, payment-recheck", alert.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void Failed_backup_after_last_success_is_critical() =>
        Assert.Equal([AlertRules.BackupFailed], Rules(Healthy() with { BackupLastFailureAt = Now.AddHours(-1) }));

    [Fact]
    public void Stale_or_missing_backup_is_critical()
    {
        Assert.Equal([AlertRules.BackupStale], Rules(Healthy() with { BackupLastSuccessAt = Now.AddHours(-27) }));
        Assert.Equal([AlertRules.BackupFailed, AlertRules.BackupStale], Rules(Healthy() with { BackupLastSuccessAt = null }));
    }

    [Fact]
    public void Backup_rules_are_off_when_not_monitored() =>
        Assert.Empty(Rules(Healthy() with { BackupMonitored = false, BackupLastSuccessAt = null, BackupLastFailureAt = null }));

    [Fact]
    public void Low_disk_names_the_path()
    {
        var alert = Assert.Single(AlertRules.Evaluate(Healthy() with { Disks = [new DiskUsage("/data", 0.6, 1), new DiskUsage("/backups", 0.05, 5_000_000_000)] }, Options));
        Assert.Equal(AlertRules.DiskLow, alert.Rule);
        Assert.StartsWith("/backups", alert.Message, StringComparison.Ordinal);
    }
}
