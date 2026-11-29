using Qonaqet.Domain.Moderation;

namespace Qonaqet.Application.Abstractions.Persistence;

/// <summary><c>reports</c>.</summary>
public interface IReportRepository : IRepository<Report, ReportId>
{
    /// <summary>İstifadəçinin <paramref name="since"/>-dən bəri göndərdiyi şikayətlərin sayı (sui-istifadə limiti).</summary>
    Task<long> CountByReporterSinceAsync(Guid reporterUserId, DateTimeOffset since, CancellationToken cancellationToken);
}
