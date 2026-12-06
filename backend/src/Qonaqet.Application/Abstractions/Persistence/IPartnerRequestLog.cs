using Qonaqet.Application.Common;

namespace Qonaqet.Application.Abstractions.Persistence;

/// <summary>
/// Partner API çağırışlarının jurnalı (<c>audit_logs</c>, client id ilə; E13). Yalnız metod, marşrut şablonu, status və korrelyasiya id-si:
/// body, token və şəxsi məlumat yazılmır.
/// </summary>
public interface IPartnerRequestLog
{
    /// <summary>Client-in çağırışları, ən yenilər əvvəl.</summary>
    Task<PagedResult<PartnerRequestLogItem>> ListAsync(Guid clientId, PageRequest page, CancellationToken cancellationToken);
}

public sealed record PartnerRequestLogItem(Guid Id, DateTimeOffset At, string Method, string Route, int Status, string? CorrelationId);
