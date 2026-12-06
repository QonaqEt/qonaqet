using Qonaqet.Application.Common;
using Qonaqet.Domain.Moderation;

namespace Qonaqet.Application.Abstractions.Persistence;

/// <summary><c>reports</c>.</summary>
public interface IReportRepository : IRepository<Report, ReportId>
{
    /// <summary>İstifadəçinin <paramref name="since"/>-dən bəri göndərdiyi şikayətlərin sayı (sui-istifadə limiti).</summary>
    Task<long> CountByReporterSinceAsync(Guid reporterUserId, DateTimeOffset since, CancellationToken cancellationToken);

    /// <summary>Admin moderasiya növbəsi: statusa görə, köhnələr əvvəl (açıq şikayətlər gözləmə sırası ilə).</summary>
    Task<PagedResult<Report>> ListForAdminAsync(ReportStatus? status, PageRequest page, CancellationToken cancellationToken);

    /// <summary>Şikayəti yalnız hələ <c>Open</c>-dirsə yazır (paralel qərarlara qarşı).</summary>
    Task<bool> TryReplaceOpenAsync(Report report, CancellationToken cancellationToken);
}
