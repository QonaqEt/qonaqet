using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Application.Common;
using Qonaqet.Infrastructure.Persistence.Postgres.Records;

namespace Qonaqet.Infrastructure.Persistence.Postgres.Repositories;

/// <summary><c>audit_logs</c> və <c>job_runs</c> üzrə yalnız oxuma sorğuları (admin).</summary>
public sealed class AdminLogReader(QonaqetDbContext context) : IAdminLogReader
{
    public async Task<PagedResult<AuditLogDto>> ListAuditAsync(AuditLogFilter filter, PageRequest page, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(filter);
        var query = context.AuditLogs.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(filter.EntityType))
        {
            query = query.Where(a => a.EntityType == filter.EntityType);
        }

        if (filter.EntityId is { } entityId)
        {
            query = query.Where(a => a.EntityId == entityId);
        }

        if (filter.ActorId is { } actorId)
        {
            query = query.Where(a => a.ActorId == actorId);
        }

        if (!string.IsNullOrWhiteSpace(filter.Action))
        {
            query = query.Where(a => a.Action == filter.Action);
        }

        if (filter.From is { } from)
        {
            query = query.Where(a => a.CreatedAt >= from);
        }

        if (filter.To is { } to)
        {
            query = query.Where(a => a.CreatedAt <= to);
        }

        var total = await query.LongCountAsync(cancellationToken).ConfigureAwait(false);
        var rows = await query.OrderByDescending(a => a.CreatedAt).ThenByDescending(a => a.Id).Skip(page.Skip).Take(page.PageSize)
            .ToListAsync(cancellationToken).ConfigureAwait(false);
        return new PagedResult<AuditLogDto>([.. rows.Select(ToDto)], total);
    }

    public async Task<IReadOnlyList<JobSummaryDto>> JobSummariesAsync(DateTimeOffset now, CancellationToken cancellationToken)
    {
        var since = now.AddHours(-24);
        var latestIds = await context.JobRuns.AsNoTracking()
            .GroupBy(r => r.JobName)
            .Select(g => g.OrderByDescending(r => r.StartedAt).Select(r => r.Id).First())
            .ToListAsync(cancellationToken).ConfigureAwait(false);
        var latest = await context.JobRuns.AsNoTracking().Where(r => latestIds.Contains(r.Id)).ToListAsync(cancellationToken).ConfigureAwait(false);
        var recent = await context.JobRuns.AsNoTracking()
            .Where(r => r.StartedAt >= since)
            .GroupBy(r => r.JobName)
            .Select(g => new { JobName = g.Key, Runs = g.Count(), Failures = g.Count(r => r.Status == "Failed") })
            .ToListAsync(cancellationToken).ConfigureAwait(false);
        var lastFailures = await context.JobRuns.AsNoTracking()
            .Where(r => r.Status == "Failed")
            .GroupBy(r => r.JobName)
            .Select(g => new { JobName = g.Key, At = g.Max(r => r.StartedAt) })
            .ToListAsync(cancellationToken).ConfigureAwait(false);

        return [.. latest
            .OrderBy(r => r.JobName, StringComparer.Ordinal)
            .Select(r =>
            {
                var counts = recent.Find(c => c.JobName == r.JobName);
                return new JobSummaryDto(
                    r.JobName, r.Status, r.StartedAt, r.FinishedAt, r.ItemsProcessed, r.Error, counts?.Runs ?? 0, counts?.Failures ?? 0,
                    lastFailures.Find(f => f.JobName == r.JobName)?.At);
            })];
    }

    public async Task<PagedResult<JobRunDto>> ListJobRunsAsync(string? jobName, string? status, PageRequest page, CancellationToken cancellationToken)
    {
        var query = context.JobRuns.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(jobName))
        {
            query = query.Where(r => r.JobName == jobName);
        }

        if (!string.IsNullOrWhiteSpace(status))
        {
            query = query.Where(r => r.Status == status);
        }

        var total = await query.LongCountAsync(cancellationToken).ConfigureAwait(false);
        var rows = await query.OrderByDescending(r => r.StartedAt).ThenByDescending(r => r.Id).Skip(page.Skip).Take(page.PageSize)
            .ToListAsync(cancellationToken).ConfigureAwait(false);
        return new PagedResult<JobRunDto>(
            [.. rows.Select(r => new JobRunDto(r.Id, r.JobName, r.Instance, r.Status, r.StartedAt, r.FinishedAt, r.ItemsProcessed, r.Error))], total);
    }

    private static AuditLogDto ToDto(AuditLogRecord row)
    {
        IReadOnlyDictionary<string, string?> data;
        try
        {
            data = ReadData(row.Data);
        }
        catch (JsonException)
        {
            data = new Dictionary<string, string?>();
        }

        return new AuditLogDto(row.Id, row.ActorId, row.ActorType, row.Action, row.EntityType, row.EntityId, data, row.Ip, row.CreatedAt);
    }

    /// <summary>jsonb obyektini mətn lüğətinə çevirir (iç-içə dəyərlər JSON mətni kimi).</summary>
    private static Dictionary<string, string?> ReadData(string json)
    {
        using var document = JsonDocument.Parse(json);
        var result = new Dictionary<string, string?>(StringComparer.Ordinal);
        if (document.RootElement.ValueKind != JsonValueKind.Object)
        {
            return result;
        }

        foreach (var property in document.RootElement.EnumerateObject())
        {
            result[property.Name] = property.Value.ValueKind switch
            {
                JsonValueKind.Null => null,
                JsonValueKind.String => property.Value.GetString(),
                _ => property.Value.GetRawText(),
            };
        }

        return result;
    }
}
