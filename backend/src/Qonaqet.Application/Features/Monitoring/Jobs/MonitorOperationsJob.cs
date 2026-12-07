using System.Globalization;
using System.Net;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Qonaqet.Application.Abstractions.Jobs;
using Qonaqet.Application.Abstractions.Services;
using Qonaqet.SharedKernel;

namespace Qonaqet.Application.Features.Monitoring.Jobs;

/// <summary>
/// Hər dəqiqə (Worker, tək icraçı): göstəriciləri oxuyur, metrikləri yeniləyir, qaydaları yoxlayır. Yeni xəbərdarlıq →
/// <c>Critical</c>/<c>Error</c> log + növbətçiyə email; aktiv qaldıqca <see cref="MonitoringOptions.RepeatInterval"/>-dən bir təkrar;
/// keçəndə "həll olundu" email-i. Təkrar-bastırma və son vəziyyət Valkey-dədir (keçici; itərsə ən pis halda email təkrarlanır).
/// </summary>
public sealed partial class MonitorOperationsJob(
    IOperationalSnapshotReader reader,
    OperationsMetrics metrics,
    ICache cache,
    IEmailQueue email,
    IClock clock,
    IOptions<MonitoringOptions> options,
    ILogger<MonitorOperationsJob> logger) : IScheduledJob
{
    public const string Name = "operations-monitor";

    public const string StatusKey = "monitoring:status";

    public static readonly TimeSpan Interval = TimeSpan.FromMinutes(1);

    /// <summary>Status bu qədər yaşayır: Worker dayanıbsa admin səhifəsi "ölçü yoxdur" göstərir.</summary>
    public static readonly TimeSpan StatusTtl = TimeSpan.FromMinutes(15);

    public async Task<int> RunAsync(CancellationToken cancellationToken)
    {
        var settings = options.Value;
        var snapshot = await reader.ReadAsync(clock.UtcNow, cancellationToken).ConfigureAwait(false);
        var alerts = AlertRules.Evaluate(snapshot, settings);
        metrics.Update(snapshot, alerts);

        var previous = await cache.GetAsync<MonitoringStatusDto>(StatusKey, cancellationToken).ConfigureAwait(false);
        await cache.SetAsync(StatusKey, new MonitoringStatusDto(snapshot.At, snapshot, alerts), StatusTtl, cancellationToken).ConfigureAwait(false);

        var raised = 0;
        foreach (var alert in alerts)
        {
            var key = MuteKey(alert.Rule);
            if (await cache.GetAsync<string>(key, cancellationToken).ConfigureAwait(false) is not null)
            {
                continue;
            }

            await cache.SetAsync(key, snapshot.At.ToString("O", CultureInfo.InvariantCulture), settings.RepeatInterval, cancellationToken).ConfigureAwait(false);
            if (alert.Severity == AlertSeverity.Critical)
            {
                LogCritical(alert.Rule, alert.Message);
            }
            else
            {
                LogWarning(alert.Rule, alert.Message);
            }

            metrics.AlertRaised(alert.Rule);
            await NotifyAsync(settings, $"[QONAQET {alert.Severity}] {alert.Rule}", alert.Message, cancellationToken).ConfigureAwait(false);
            raised++;
        }

        var active = alerts.Select(a => a.Rule).ToHashSet(StringComparer.Ordinal);
        foreach (var resolved in (previous?.Alerts ?? []).Select(a => a.Rule).Distinct(StringComparer.Ordinal).Where(r => !active.Contains(r)))
        {
            await cache.InvalidateAsync(MuteKey(resolved), cancellationToken).ConfigureAwait(false);
            LogResolved(resolved);
            await NotifyAsync(settings, $"[QONAQET həll olundu] {resolved}", "Xəbərdarlıq artıq aktiv deyil.", cancellationToken).ConfigureAwait(false);
        }

        return raised;
    }

    private static string MuteKey(string rule) => "monitoring:alert:" + rule;

    private async Task NotifyAsync(MonitoringOptions settings, string subject, string message, CancellationToken cancellationToken)
    {
        var encoded = WebUtility.HtmlEncode(message);
        foreach (var to in settings.AlertEmails.Where(a => !string.IsNullOrWhiteSpace(a)))
        {
            await email.EnqueueAsync(new EmailMessage(to, subject, $"<p>{encoded}</p>", message), "ops-alert", cancellationToken).ConfigureAwait(false);
        }
    }

    [LoggerMessage(Level = LogLevel.Critical, Message = "ALERT {Rule}: {Detail}")]
    private partial void LogCritical(string rule, string detail);

    [LoggerMessage(Level = LogLevel.Warning, Message = "ALERT {Rule}: {Detail}")]
    private partial void LogWarning(string rule, string detail);

    [LoggerMessage(Level = LogLevel.Information, Message = "ALERT {Rule} həll olundu")]
    private partial void LogResolved(string rule);
}
