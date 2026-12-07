using System.Collections.Concurrent;
using System.Text.Json;
using Microsoft.Extensions.Logging.Abstractions;
using Qonaqet.Application.Abstractions.Services;
using Qonaqet.Application.Features.Monitoring;
using Qonaqet.Application.Features.Monitoring.Jobs;
using Qonaqet.SharedKernel;

namespace Qonaqet.Application.Tests.Monitoring;

/// <summary>Nasazlıq → bir email; aktiv qaldıqca təkrar yoxdur; düzələndə "həll olundu"; status admin üçün keşdədir.</summary>
public sealed class MonitorOperationsJobTests
{
    [Fact]
    public async Task Fault_notifies_once_then_resolves()
    {
        var reader = new Reader(AlertRulesTests.Healthy() with { PostgresOutboxPending = 300, PostgresOutboxOldestSeconds = 1200 });
        var cache = new MemoryCache();
        var email = new Emails();
        using var metrics = new OperationsMetrics();
        var options = Microsoft.Extensions.Options.Options.Create(new MonitoringOptions { AlertEmails = ["oncall@example.test"] });
        MonitorOperationsJob Job() => new(reader, metrics, cache, email, new Clock(), options, NullLogger<MonitorOperationsJob>.Instance);

        Assert.Equal(1, await Job().RunAsync(CancellationToken.None));
        var sent = Assert.Single(email.Sent);
        Assert.Equal("oncall@example.test", sent.To);
        Assert.Contains(AlertRules.OutboxLag, sent.Subject, StringComparison.Ordinal);

        var status = await cache.GetAsync<MonitoringStatusDto>(MonitorOperationsJob.StatusKey, CancellationToken.None);
        Assert.Equal(AlertRules.OutboxLag, Assert.Single(status!.Alerts).Rule);

        // Hələ də aktivdir: RepeatInterval keçməyib, təkrar email yoxdur.
        Assert.Equal(0, await Job().RunAsync(CancellationToken.None));
        Assert.Single(email.Sent);

        reader.Snapshot = AlertRulesTests.Healthy();
        Assert.Equal(0, await Job().RunAsync(CancellationToken.None));
        Assert.Equal(2, email.Sent.Count);
        Assert.Contains("həll olundu", email.Sent[1].Subject, StringComparison.Ordinal);
        Assert.Empty((await cache.GetAsync<MonitoringStatusDto>(MonitorOperationsJob.StatusKey, CancellationToken.None))!.Alerts);
    }

    private sealed class Reader(OperationalSnapshot snapshot) : IOperationalSnapshotReader
    {
        public OperationalSnapshot Snapshot { get; set; } = snapshot;

        public Task<OperationalSnapshot> ReadAsync(DateTimeOffset now, CancellationToken cancellationToken) => Task.FromResult(Snapshot);
    }

    /// <summary>Valkey kimi JSON ilə saxlayır (seriyalaşdırma da yoxlanılır).</summary>
    private sealed class MemoryCache : ICache
    {
        private readonly ConcurrentDictionary<string, string> values = new(StringComparer.Ordinal);

        public Task<T?> GetAsync<T>(string key, CancellationToken cancellationToken) =>
            Task.FromResult(values.TryGetValue(key, out var json) ? JsonSerializer.Deserialize<T>(json) : default);

        public Task SetAsync<T>(string key, T value, TimeSpan timeToLive, CancellationToken cancellationToken)
        {
            values[key] = JsonSerializer.Serialize(value);
            return Task.CompletedTask;
        }

        public Task InvalidateAsync(string key, CancellationToken cancellationToken)
        {
            values.TryRemove(key, out _);
            return Task.CompletedTask;
        }
    }

    private sealed class Emails : IEmailQueue
    {
        public List<EmailMessage> Sent { get; } = [];

        public ValueTask EnqueueAsync(EmailMessage message, string kind, CancellationToken cancellationToken)
        {
            Sent.Add(message);
            return ValueTask.CompletedTask;
        }
    }

    private sealed class Clock : IClock
    {
        public DateTimeOffset UtcNow => AlertRulesTests.Now;
    }
}
