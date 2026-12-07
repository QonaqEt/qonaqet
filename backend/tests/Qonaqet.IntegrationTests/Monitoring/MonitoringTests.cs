using System.Collections.Concurrent;
using System.Net;
using System.Text.Json;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Qonaqet.Application.Abstractions.Services;
using Qonaqet.Application.Features.Monitoring;
using Qonaqet.Application.Features.Monitoring.Jobs;
using Qonaqet.Domain.Ledger;
using Qonaqet.Infrastructure.Persistence.Postgres;
using Qonaqet.Infrastructure.Persistence.Postgres.Records;
using Qonaqet.IntegrationTests.Identity;
using Qonaqet.IntegrationTests.Payments;
using static Qonaqet.IntegrationTests.Payments.PaymentTestData;

namespace Qonaqet.IntegrationTests.Monitoring;

/// <summary>
/// Monitorinq (E20-T05) real Postgres + Mongo ilə, süni nasazlıqlarla: ilişmiş outbox mesajı, uğursuz fon işi, uzlaşdırma fərqi,
/// köhnə backup. İş göstəriciləri oxuyur, xəbərdarlıqlar admin səhifəsinə və növbətçinin email-inə çatır.
/// </summary>
[Collection(PaymentsCollection.Name)]
public sealed class MonitoringTests(PaymentsFixture fixture)
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Simulated_faults_raise_alerts_visible_to_admin()
    {
        fixture.SkipIfUnavailable();
        var backups = Directory.CreateTempSubdirectory("qonaqet-backup-status");
        var cache = new MemoryCache();
        await using var host = await fixture.HostAsync(configure: s =>
        {
            s.RemoveAll<ICache>();
            s.AddSingleton<ICache>(cache);
            s.Configure<MonitoringOptions>(o =>
            {
                o.AlertEmails.Add("oncall@example.test");
                o.DiskPaths.Add(Path.GetTempPath());
                o.BackupStatusPath = backups.FullName;
            });
        });
        var admin = Access(await RolesTests.LoginAsAdminAsync(host, "monitor-root@example.az"));
        var now = host.Clock.UtcNow;

        // Nasazlıqlar: 20 dəqiqəlik emal olunmamış outbox mesajı, uğursuz iş, uzlaşdırma fərqi, 2 günlük backup.
        await using (var scope = host.Services.CreateAsyncScope())
        {
            var context = scope.ServiceProvider.GetRequiredService<QonaqetDbContext>();
            context.OutboxMessages.Add(new PostgresOutboxMessage { Id = Guid.CreateVersion7(), Type = "Test.Stuck", OccurredAt = now.AddMinutes(-20) });
            context.JobRuns.Add(new JobRunRecord { Id = Guid.CreateVersion7(), JobName = "gift-delivery", Instance = "w1", Status = "Failed", StartedAt = now.AddMinutes(-5), FinishedAt = now.AddMinutes(-5), Error = "TimeoutException: x" });
            context.Set<ReconciliationRun>().Add(ReconciliationRun.Record(Guid.CreateVersion7(), 4, 1, now.AddHours(-1)));
            await context.SaveChangesAsync(Ct);
        }

        await File.WriteAllTextAsync(Path.Combine(backups.FullName, "last-success.json"), $$"""{"at":"{{now.AddDays(-2):O}}"}""", Ct);

        int raised;
        await using (var scope = host.Services.CreateAsyncScope())
        {
            raised = await ActivatorUtilities.CreateInstance<MonitorOperationsJob>(scope.ServiceProvider).RunAsync(Ct);
        }

        using var response = await host.GetAsync("/api/v1/admin/monitoring", admin);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await host.JsonAsync(response);
        var rules = body.GetProperty("alerts").EnumerateArray().Select(a => a.GetProperty("rule").GetString()).ToHashSet();
        Assert.Equal(
            new HashSet<string?> { AlertRules.OutboxLag, AlertRules.JobFailures, AlertRules.LedgerMismatch, AlertRules.BackupStale },
            rules);
        Assert.Equal(rules.Count, raised);

        var snapshot = body.GetProperty("snapshot");
        Assert.True(snapshot.GetProperty("postgresOutboxOldestSeconds").GetDouble() >= 1200);
        Assert.Equal("gift-delivery", Assert.Single(snapshot.GetProperty("failedJobsLastHour").EnumerateArray()).GetString());
        Assert.Equal(1, snapshot.GetProperty("lastReconciliationMismatches").GetInt32());
        Assert.NotEmpty(snapshot.GetProperty("disks").EnumerateArray());

        // Admin olmayan görmür.
        var user = Access(await host.LoginAsync("monitor-user@example.az"));
        using var forbidden = await host.GetAsync("/api/v1/admin/monitoring", user);
        Assert.Equal(HttpStatusCode.Forbidden, forbidden.StatusCode);
    }

    private sealed class MemoryCache : ICache
    {
        private readonly ConcurrentDictionary<string, string> values = new(StringComparer.Ordinal);

        public Task<T?> GetAsync<T>(string key, CancellationToken cancellationToken) =>
            Task.FromResult(values.TryGetValue(key, out var json) ? JsonSerializer.Deserialize<T>(json, JsonSerializerOptions.Web) : default);

        public Task SetAsync<T>(string key, T value, TimeSpan timeToLive, CancellationToken cancellationToken)
        {
            values[key] = JsonSerializer.Serialize(value, JsonSerializerOptions.Web);
            return Task.CompletedTask;
        }

        public Task InvalidateAsync(string key, CancellationToken cancellationToken)
        {
            values.TryRemove(key, out _);
            return Task.CompletedTask;
        }
    }
}
