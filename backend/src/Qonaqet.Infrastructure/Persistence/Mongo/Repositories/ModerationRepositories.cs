using Microsoft.Extensions.DependencyInjection;
using MongoDB.Driver;
using Qonaqet.Application.Abstractions.Persistence;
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
        return services;
    }
}
