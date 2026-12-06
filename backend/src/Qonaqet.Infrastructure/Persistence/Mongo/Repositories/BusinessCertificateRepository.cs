using Microsoft.Extensions.DependencyInjection;
using MongoDB.Driver;
using Qonaqet.Application.Abstractions.Persistence;
using Qonaqet.Domain.Leaderboard;
using Qonaqet.SharedKernel;

namespace Qonaqet.Infrastructure.Persistence.Mongo.Repositories;

public sealed class BusinessCertificateRepository(MongoContext context, IAggregateTracker tracker, IOutbox outbox, IClock clock)
    : SoftDeleteRepository<BusinessCertificate, BusinessCertificateId>(context, tracker, outbox, clock, BusinessCertificateCollection.Name),
        IBusinessCertificateRepository
{
    public async Task<IReadOnlyList<BusinessCertificate>> ListForBusinessAsync(Guid businessId, int limit, CancellationToken cancellationToken) =>
        await Collection.Find(Active(Filter.Eq(x => x.BusinessId, businessId))).SortByDescending(x => x.CreatedAt).Limit(limit)
            .ToListAsync(cancellationToken).ConfigureAwait(false);
}

public static class BusinessCertificateCollection
{
    public const string Name = "businessCertificates";
}

/// <summary>Reytinq sertifikatlarının DI qeydiyyatı.</summary>
public static class BusinessCertificateRegistration
{
    public static IServiceCollection AddBusinessCertificates(this IServiceCollection services)
    {
        ArgumentNullException.ThrowIfNull(services);
        services.AddScoped<IBusinessCertificateRepository, BusinessCertificateRepository>();
        return services;
    }
}
