using System.Globalization;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using MongoDB.Driver;
using Npgsql;
using Qonaqet.Application.Features.Monitoring;
using Qonaqet.Infrastructure.Messaging.Outbox;
using Qonaqet.Infrastructure.Persistence.Mongo;
using Qonaqet.Infrastructure.Persistence.Postgres;

namespace Qonaqet.Infrastructure.Monitoring;

/// <summary>
/// Göstəricilər: Postgres (ödənişlər, outbox, webhook çatdırılmaları, uzlaşdırma, job_runs) bir bağlantıda aqreqat SQL ilə,
/// Mongo outbox-u, backup status faylları (<c>backup.sh</c> yazır) və disklər. Yalnız oxuyur, yalnız saylar qaytarır.
/// </summary>
public sealed class OperationalSnapshotReader(QonaqetDbContext context, MongoContext mongo, IOptions<MonitoringOptions> options) : IOperationalSnapshotReader
{
    private const string Sql = """
        SELECT
          (SELECT count(*) FROM qonaqet.payments WHERE is_deleted = false AND status = 'Paid' AND paid_at >= @hour),
          (SELECT count(*) FROM qonaqet.payments WHERE is_deleted = false AND status = 'Failed' AND updated_at >= @hour),
          (SELECT count(*) FROM qonaqet.outbox_messages WHERE processed_at IS NULL),
          (SELECT min(occurred_at) FROM qonaqet.outbox_messages WHERE processed_at IS NULL),
          (SELECT count(*) FROM qonaqet.webhook_deliveries WHERE status = 'Failed' AND created_at >= @hour),
          (SELECT created_at FROM qonaqet.reconciliation_runs ORDER BY created_at DESC LIMIT 1),
          (SELECT mismatches FROM qonaqet.reconciliation_runs ORDER BY created_at DESC LIMIT 1),
          (SELECT coalesce(string_agg(DISTINCT job_name, ',' ORDER BY job_name), '') FROM qonaqet.job_runs WHERE status = 'Failed' AND started_at >= @hour)
        """;

    public async Task<OperationalSnapshot> ReadAsync(DateTimeOffset now, CancellationToken cancellationToken)
    {
        var settings = options.Value;
        var hour = now.AddHours(-1);

        await using var connection = new NpgsqlConnection(context.Database.GetConnectionString());
        await connection.OpenAsync(cancellationToken).ConfigureAwait(false);
        await using var command = new NpgsqlCommand(Sql, connection);
        command.Parameters.AddWithValue("hour", hour);
        await using var row = await command.ExecuteReaderAsync(cancellationToken).ConfigureAwait(false);
        await row.ReadAsync(cancellationToken).ConfigureAwait(false);
        var paid = (int)row.GetInt64(0);
        var failed = (int)row.GetInt64(1);
        var pgPending = (int)row.GetInt64(2);
        DateTimeOffset? pgOldest = row.IsDBNull(3) ? null : row.GetFieldValue<DateTimeOffset>(3);
        var webhooksFailed = (int)row.GetInt64(4);
        DateTimeOffset? reconciledAt = row.IsDBNull(5) ? null : row.GetFieldValue<DateTimeOffset>(5);
        int? mismatches = row.IsDBNull(6) ? null : row.GetInt32(6);
        var failedJobs = row.GetString(7).Split(',', StringSplitOptions.RemoveEmptyEntries);
        await row.DisposeAsync().ConfigureAwait(false);

        var outbox = mongo.Collection<OutboxMessage>(MongoOutbox.CollectionName);
        var pendingFilter = Builders<OutboxMessage>.Filter.Eq(m => m.ProcessedAt, null);
        var mongoPending = (int)await outbox.CountDocumentsAsync(pendingFilter, cancellationToken: cancellationToken).ConfigureAwait(false);
        var mongoOldest = mongoPending == 0
            ? (DateTimeOffset?)null
            : await outbox.Find(pendingFilter).SortBy(m => m.OccurredAt).Limit(1).Project(m => m.OccurredAt)
                .FirstOrDefaultAsync(cancellationToken).ConfigureAwait(false);

        var backupDir = settings.BackupStatusPath;
        var monitored = !string.IsNullOrWhiteSpace(backupDir);
        var lastSuccess = monitored ? await ReadStatusAsync(Path.Combine(backupDir!, "last-success.json"), cancellationToken).ConfigureAwait(false) : null;
        var lastFailure = monitored ? await ReadStatusAsync(Path.Combine(backupDir!, "last-failure.json"), cancellationToken).ConfigureAwait(false) : null;

        return new OperationalSnapshot(
            now,
            paid,
            failed,
            pgPending,
            pgOldest is { } p ? Math.Max(0, (now - p).TotalSeconds) : null,
            mongoPending,
            mongoOldest is { } m ? Math.Max(0, (now - m).TotalSeconds) : null,
            webhooksFailed,
            reconciledAt,
            mismatches,
            failedJobs,
            monitored,
            lastSuccess,
            lastFailure,
            settings.DiskPaths.Select(Disk).OfType<DiskUsage>().ToArray());
    }

    /// <summary><c>{"at":"2026-12-07T03:15:02Z", ...}</c>; fayl yoxdursa və ya oxunmursa <c>null</c>.</summary>
    internal static async Task<DateTimeOffset?> ReadStatusAsync(string path, CancellationToken cancellationToken)
    {
        if (!File.Exists(path))
        {
            return null;
        }

        try
        {
            await using var stream = File.OpenRead(path);
            using var json = await JsonDocument.ParseAsync(stream, cancellationToken: cancellationToken).ConfigureAwait(false);
            return json.RootElement.TryGetProperty("at", out var at)
                && DateTimeOffset.TryParse(at.GetString(), CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var value)
                    ? value.ToUniversalTime()
                    : null;
        }
        catch (Exception ex) when (ex is IOException or JsonException or UnauthorizedAccessException)
        {
            return null;
        }
    }

    private static DiskUsage? Disk(string path)
    {
        try
        {
            var drive = new DriveInfo(path);
            return drive.TotalSize == 0 ? null : new DiskUsage(path, (double)drive.AvailableFreeSpace / drive.TotalSize, drive.AvailableFreeSpace);
        }
        catch (Exception ex) when (ex is IOException or ArgumentException or UnauthorizedAccessException)
        {
            // Yol yoxdursa ölçü yoxdur; bu özü də xəbərdarlıq deyil (konfiqurasiya səhvi deploy yoxlamasında tutulur).
            return null;
        }
    }
}

public static class MonitoringRegistration
{
    public static IServiceCollection AddMonitoring(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddOptions<MonitoringOptions>().Bind(configuration.GetSection(MonitoringOptions.SectionName));
        services.AddSingleton<OperationsMetrics>();
        services.AddScoped<IOperationalSnapshotReader, OperationalSnapshotReader>();
        return services;
    }
}
