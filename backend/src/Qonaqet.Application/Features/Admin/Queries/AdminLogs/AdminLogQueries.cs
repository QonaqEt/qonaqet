using Qonaqet.Application.Abstractions.Messaging;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Application.Common;
using Qonaqet.Domain.Users;
using Qonaqet.SharedKernel;
using Qonaqet.SharedKernel.Messaging;

namespace Qonaqet.Application.Features.Admin.Queries.AdminLogs;

/// <summary><c>GET admin/audit-logs</c>: süzgəclərlə (obyekt, icraçı, əməliyyat, tarix aralığı), ən yenilər əvvəl.</summary>
[RequiresRole(RoleNames.Admin)]
public sealed record ListAuditLogQuery(AuditLogFilter Filter, int? Page, int? PageSize) : IQuery<PagedResult<AuditLogDto>>;

/// <summary><c>GET admin/jobs</c>: hər fon işinin son icrası və son 24 saatın sayları.</summary>
[RequiresRole(RoleNames.Admin)]
public sealed record GetJobSummariesQuery : IQuery<IReadOnlyList<JobSummaryDto>>;

/// <summary><c>GET admin/jobs/runs?jobName=&amp;status=</c>.</summary>
[RequiresRole(RoleNames.Admin)]
public sealed record ListJobRunsQuery(string? JobName, string? Status, int? Page, int? PageSize) : IQuery<PagedResult<JobRunDto>>;

public sealed class ListAuditLogHandler(IAdminLogReader reader) : IQueryHandler<ListAuditLogQuery, PagedResult<AuditLogDto>>
{
    public async Task<Result<PagedResult<AuditLogDto>>> Handle(ListAuditLogQuery request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        return await reader.ListAuditAsync(request.Filter, PageRequest.Of(request.Page, request.PageSize), cancellationToken).ConfigureAwait(false);
    }
}

public sealed class GetJobSummariesHandler(IAdminLogReader reader, IClock clock) : IQueryHandler<GetJobSummariesQuery, IReadOnlyList<JobSummaryDto>>
{
    public async Task<Result<IReadOnlyList<JobSummaryDto>>> Handle(GetJobSummariesQuery request, CancellationToken cancellationToken) =>
        Result<IReadOnlyList<JobSummaryDto>>.Success(await reader.JobSummariesAsync(clock.UtcNow, cancellationToken).ConfigureAwait(false));
}

public sealed class ListJobRunsHandler(IAdminLogReader reader) : IQueryHandler<ListJobRunsQuery, PagedResult<JobRunDto>>
{
    public async Task<Result<PagedResult<JobRunDto>>> Handle(ListJobRunsQuery request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        return await reader.ListJobRunsAsync(request.JobName, request.Status, PageRequest.Of(request.Page, request.PageSize), cancellationToken)
            .ConfigureAwait(false);
    }
}
