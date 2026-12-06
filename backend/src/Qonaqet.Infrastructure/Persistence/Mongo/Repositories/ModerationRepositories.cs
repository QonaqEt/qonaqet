using Microsoft.Extensions.DependencyInjection;
using MongoDB.Driver;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Application.Common;
using Qonaqet.Domain.Moderation;
using Qonaqet.SharedKernel;

namespace Qonaqet.Infrastructure.Persistence.Mongo.Repositories;

public sealed class ReportRepository(MongoContext context, IAggregateTracker tracker, IOutbox outbox, IClock clock)
    : SoftDeleteRepository<Report, ReportId>(context, tracker, outbox, clock, ModerationCollectionNames.Reports), IReportRepository
{
    public Task<long> CountByReporterSinceAsync(Guid reporterUserId, DateTimeOffset since, CancellationToken cancellationToken) =>
        Collection.CountDocumentsAsync(
            Active(Filter.And(Filter.Eq(x => x.ReporterUserId, reporterUserId), Filter.Gte(x => x.CreatedAt, since))),
            cancellationToken: cancellationToken);

    public async Task<PagedResult<Report>> ListForAdminAsync(ReportStatus? status, PageRequest page, CancellationToken cancellationToken)
    {
        var filter = status is { } s ? Active(Filter.Eq(x => x.Status, s)) : Active();
        var find = Collection.Find(filter);
        var total = await find.CountDocumentsAsync(cancellationToken).ConfigureAwait(false);
        var items = await find.SortBy(x => x.CreatedAt).Skip(page.Skip).Limit(page.PageSize).ToListAsync(cancellationToken).ConfigureAwait(false);
        return new PagedResult<Report>(items, total);
    }

    public Task<bool> TryReplaceOpenAsync(Report report, CancellationToken cancellationToken) =>
        TryReplaceAsync(report, Filter.Eq(x => x.Status, ReportStatus.Open), cancellationToken);
}

public static class ModerationCollectionNames
{
    public const string Reports = "reports";
}

/// <summary>Moderasiya (şikayətlər) sahəsinin DI qeydiyyatı.</summary>
public static class ModerationRegistration
{
    public static IServiceCollection AddModeration(this IServiceCollection services)
    {
        ArgumentNullException.ThrowIfNull(services);
        services.AddScoped<IReportRepository, ReportRepository>();
        services.AddScoped<Application.Features.Admin.Queries.ListReports.AdminReportViews>();
        return services;
    }
}
