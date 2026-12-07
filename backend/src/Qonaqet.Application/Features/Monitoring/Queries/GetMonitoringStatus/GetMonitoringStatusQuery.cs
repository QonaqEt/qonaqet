using Qonaqet.Application.Abstractions.Messaging;
using Qonaqet.Application.Abstractions.Services;
using Qonaqet.Application.Features.Monitoring.Jobs;
using Qonaqet.Domain.Users;
using Qonaqet.SharedKernel;
using Qonaqet.SharedKernel.Messaging;

namespace Qonaqet.Application.Features.Monitoring.Queries.GetMonitoringStatus;

/// <summary><c>GET admin/monitoring</c>: Worker-in son ölçüsü və aktiv xəbərdarlıqlar.</summary>
[RequiresRole(RoleNames.Admin)]
public sealed record GetMonitoringStatusQuery : IQuery<MonitoringStatusDto>;

public sealed class GetMonitoringStatusHandler(ICache cache) : IQueryHandler<GetMonitoringStatusQuery, MonitoringStatusDto>
{
    public async Task<Result<MonitoringStatusDto>> Handle(GetMonitoringStatusQuery request, CancellationToken cancellationToken)
    {
        var status = await cache.GetAsync<MonitoringStatusDto>(MonitorOperationsJob.StatusKey, cancellationToken).ConfigureAwait(false);
        return Result<MonitoringStatusDto>.Success(status ?? new MonitoringStatusDto(null, null, []));
    }
}
