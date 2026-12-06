using Qonaqet.Application.Common;

namespace Qonaqet.Application.Abstractions.Persistence;

/// <summary>Audit log qeydi (admin görünüşü). <see cref="Data"/> şəxsi məlumat, token və FIN saxlamır (yazılanda belə qurulur).</summary>
public sealed record AuditLogDto(
    Guid Id, Guid? ActorId, string ActorType, string Action, string EntityType, Guid? EntityId, IReadOnlyDictionary<string, string?> Data, string? Ip,
    DateTimeOffset CreatedAt);

public sealed record AuditLogFilter(string? EntityType, Guid? EntityId, Guid? ActorId, string? Action, DateTimeOffset? From, DateTimeOffset? To);

/// <summary>Fon işinin son vəziyyəti (<c>job_runs</c>-dan).</summary>
public sealed record JobSummaryDto(
    string JobName, string LastStatus, DateTimeOffset LastStartedAt, DateTimeOffset? LastFinishedAt, int LastItemsProcessed, string? LastError,
    int RunsLast24h, int FailuresLast24h, DateTimeOffset? LastFailureAt);

public sealed record JobRunDto(Guid Id, string JobName, string Instance, string Status, DateTimeOffset StartedAt, DateTimeOffset? FinishedAt, int ItemsProcessed, string? Error);

/// <summary>Admin üçün append-only Postgres jurnallarının oxunuşu: <c>audit_logs</c> və <c>job_runs</c> (E18-T05).</summary>
public interface IAdminLogReader
{
    /// <summary>Audit log, ən yenilər əvvəl.</summary>
    Task<PagedResult<AuditLogDto>> ListAuditAsync(AuditLogFilter filter, PageRequest page, CancellationToken cancellationToken);

    /// <summary>Hər işin son icrası və son 24 saatın sayları, adına görə.</summary>
    Task<IReadOnlyList<JobSummaryDto>> JobSummariesAsync(DateTimeOffset now, CancellationToken cancellationToken);

    /// <summary>İcralar, ən yenilər əvvəl; <paramref name="jobName"/> və ya <paramref name="status"/> ilə süzgəc.</summary>
    Task<PagedResult<JobRunDto>> ListJobRunsAsync(string? jobName, string? status, PageRequest page, CancellationToken cancellationToken);
}
